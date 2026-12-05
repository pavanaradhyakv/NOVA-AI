import vm from 'node:vm';

export interface CodeIssue {
  severity: 'error' | 'warning' | 'info';
  line?: number;
  message: string;
}

export interface VerificationResult {
  language: string;
  status: 'executed_passed' | 'executed_failed' | 'static_passed' | 'static_warnings';
  executed: boolean;
  runtimeLabel: string;
  executionMs: number;
  stdout: string[];
  stderr: string[];
  returnValue?: string;
  imports: string[];
  symbols: string[];
  issues: CodeIssue[];
  summary: string;
}

function normalizeLang(raw: string): string {
  const l = raw.toLowerCase().trim();
  if (l === 'js' || l === 'node' || l === 'nodejs' || l === 'node.js') return 'javascript';
  if (l === 'ts' || l === 'tsx') return 'typescript';
  if (l === 'jsx') return 'react';
  if (l === 'py' || l === 'python3' || l === 'fusion360') return 'python';
  if (l === 'c++' || l === 'cc' || l === 'cxx') return 'cpp';
  if (l === 'ino') return 'arduino';
  if (l === 'sv') return 'systemverilog';
  if (l === 'v') return 'verilog';
  if (l === 'vhd') return 'vhdl';
  if (l === 'kt') return 'kotlin';
  if (l === 'm') return 'matlab';
  return l || 'plaintext';
}

function checkBalancedDelimiters(code: string, lang: string): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const stack: Array<{ ch: string; line: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers = new Set([')', ']', '}']);

  let line = 1;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  const usesHashComment = lang === 'python' || lang === 'bash' || lang === 'sh';
  const usesDashComment = lang === 'sql' || lang === 'vhdl';
  const usesPercentComment = lang === 'matlab';

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1] || '';

    if (ch === '\n') {
      line++;
      inLineComment = false;
      continue;
    }

    if (inLineComment) continue;

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (inSingle) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '`') inTemplate = false;
      continue;
    }

    // Comment starts
    if (ch === '/' && next === '/' && !usesHashComment) {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (usesHashComment && ch === '#') {
      inLineComment = true;
      continue;
    }
    if (usesDashComment && ch === '-' && next === '-') {
      inLineComment = true;
      i++;
      continue;
    }
    if (usesPercentComment && ch === '%') {
      inLineComment = true;
      continue;
    }

    // Quote starts (skip Verilog sized literals like 4'b1010 and VHDL char attributes)
    if (ch === "'" && lang !== 'verilog' && lang !== 'systemverilog' && lang !== 'vhdl' && lang !== 'matlab') {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '`' && (lang === 'javascript' || lang === 'typescript' || lang === 'react')) {
      inTemplate = true;
      continue;
    }

    if (pairs[ch]) {
      stack.push({ ch, line });
    } else if (closers.has(ch)) {
      const top = stack.pop();
      if (!top) {
        issues.push({ severity: 'error', line, message: `Unexpected closing '${ch}' with no matching opening delimiter.` });
      } else if (pairs[top.ch] !== ch) {
        issues.push({
          severity: 'error',
          line,
          message: `Mismatched delimiter: expected '${pairs[top.ch]}' (opened on line ${top.line}) but found '${ch}'.`,
        });
      }
    }
  }

  if (inBlockComment) {
    issues.push({ severity: 'error', line, message: 'Unterminated multi-line /* ... */ comment.' });
  }
  if (inDouble || inSingle || inTemplate) {
    issues.push({ severity: 'error', line, message: 'Unterminated string literal.' });
  }
  for (const unclosed of stack.slice(-3)) {
    issues.push({
      severity: 'error',
      line: unclosed.line,
      message: `Unclosed '${unclosed.ch}' opened on line ${unclosed.line}.`,
    });
  }

  return issues;
}

function extractImportsAndSymbols(code: string, lang: string): { imports: string[]; symbols: string[] } {
  const imports = new Set<string>();
  const symbols = new Set<string>();

  const lines = code.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    // Imports across languages
    let m: RegExpMatchArray | null = null;
    if ((m = line.match(/^import\s+.*?from\s+['"]([^'"]+)['"]/))) imports.add(m[1]);
    else if ((m = line.match(/^import\s+([a-zA-Z0-9_.*]+)/))) imports.add(m[1]);
    else if ((m = line.match(/^from\s+([a-zA-Z0-9_.]+)\s+import/))) imports.add(m[1]);
    else if ((m = line.match(/^#include\s+[<"]([^>"]+)[>"]/))) imports.add(m[1]);
    else if ((m = line.match(/^use\s+([a-zA-Z0-9_.]+);/i))) imports.add(m[1]);
    else if ((m = line.match(/require\(['"]([^'"]+)['"]\)/))) imports.add(m[1]);

    // Symbols (functions, classes, modules, entities)
    if ((m = line.match(/^(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/))) symbols.add(`fn ${m[1]}()`);
    else if ((m = line.match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/))) symbols.add(`def ${m[1]}()`);
    else if ((m = line.match(/^(?:export\s+)?(?:public\s+|private\s+)?class\s+([a-zA-Z_][a-zA-Z0-9_]*)/))) symbols.add(`class ${m[1]}`);
    else if ((m = line.match(/^module\s+([a-zA-Z_][a-zA-Z0-9_]*)/))) symbols.add(`module ${m[1]}`);
    else if ((m = line.match(/^entity\s+([a-zA-Z_][a-zA-Z0-9_]*)/i))) symbols.add(`entity ${m[1]}`);
    else if ((m = line.match(/^fun\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/))) symbols.add(`fun ${m[1]}()`);
    else if (
      (lang === 'c' || lang === 'cpp' || lang === 'arduino' || lang === 'java') &&
      (m = line.match(/^(?:void|int|float|double|bool|String|char|public\s+static\s+void)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/))
    ) {
      symbols.add(`${m[1]}()`);
    }
  }

  return {
    imports: Array.from(imports).slice(0, 14),
    symbols: Array.from(symbols).slice(0, 14),
  };
}

function runLanguageSpecificChecks(code: string, lang: string): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const lines = code.split('\n');

  // Detect unexplained placeholders
  lines.forEach((line, idx) => {
    if (/\bTODO\b|\bFIXME\b|\.\.\.\s*\/\/\s*(?:rest|implement|add)/i.test(line)) {
      issues.push({
        severity: 'warning',
        line: idx + 1,
        message: 'Placeholder or TODO marker detected — verify implementation is complete.',
      });
    }
  });

  if (lang === 'verilog' || lang === 'systemverilog') {
    const mods = (code.match(/\bmodule\b/g) || []).length;
    const endmods = (code.match(/\bendmodule\b/g) || []).length;
    if (mods !== endmods) {
      issues.push({
        severity: 'error',
        message: `Unbalanced Verilog modules: found ${mods} 'module' vs ${endmods} 'endmodule'.`,
      });
    }
  }

  if (lang === 'vhdl') {
    const ents = (code.match(/\bentity\s+\w+\s+is\b/gi) || []).length;
    const archs = (code.match(/\barchitecture\s+\w+\s+of\b/gi) || []).length;
    if (ents > 0 && archs === 0) {
      issues.push({
        severity: 'warning',
        message: 'VHDL entity declared without a matching architecture block.',
      });
    }
  }

  if (lang === 'arduino') {
    if (!/\bvoid\s+setup\s*\(/.test(code)) {
      issues.push({ severity: 'warning', message: 'Arduino sketch is missing `void setup()`.' });
    }
    if (!/\bvoid\s+loop\s*\(/.test(code)) {
      issues.push({ severity: 'warning', message: 'Arduino sketch is missing `void loop()`.' });
    }
  }

  if (lang === 'python') {
    lines.forEach((raw, idx) => {
      if (/^\s*(def|class|if|elif|else|for|while|try|except|finally|with)\b[^#]*[^:\s\\]\s*$/.test(raw)) {
        // Skip single-line ternary / comprehensions where keyword is inside an expression
        if (/^\s*(def|class)\s+\w+/.test(raw) && !raw.includes(':') && (!raw.includes('(') || raw.includes(')'))) {
          issues.push({
            severity: 'error',
            line: idx + 1,
            message: 'Python definition appears to be missing a trailing colon `:`.',
          });
        }
      }
    });
  }

  if (lang === 'html') {
    if (/<html\b/i.test(code) && !/<\/html>/i.test(code)) {
      issues.push({ severity: 'warning', message: 'Missing closing `</html>` tag.' });
    }
  }

  return issues;
}

function executeJavaScriptInSandbox(code: string): {
  ok: boolean;
  stdout: string[];
  stderr: string[];
  returnValue?: string;
  executionMs: number;
} {
  const start = Date.now();
  const stdout: string[] = [];
  const stderr: string[] = [];
  let charBudget = 8192;

  const pushLog = (target: string[], args: unknown[]) => {
    const line = args
      .map((a) => {
        if (typeof a === 'string') return a;
        try {
          return JSON.stringify(a);
        } catch {
          return String(a);
        }
      })
      .join(' ');
    if (charBudget > 0) {
      const clipped = line.slice(0, charBudget);
      charBudget -= clipped.length;
      target.push(clipped);
    }
  };

  // Strip simple ES export keywords so snippet functions can run directly in sandbox
  const runnable = code
    .replace(/^\s*export\s+default\s+/gm, '')
    .replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');

  const sandbox = Object.create(null);
  sandbox.console = Object.freeze({
    log: (...args: unknown[]) => pushLog(stdout, args),
    info: (...args: unknown[]) => pushLog(stdout, args),
    warn: (...args: unknown[]) => pushLog(stderr, args),
    error: (...args: unknown[]) => pushLog(stderr, args),
  });
  sandbox.Math = Math;
  sandbox.JSON = JSON;
  sandbox.Date = Date;
  sandbox.Number = Number;
  sandbox.String = String;
  sandbox.Boolean = Boolean;
  sandbox.Array = Array;
  sandbox.Object = Object;
  sandbox.Map = Map;
  sandbox.Set = Set;
  sandbox.RegExp = RegExp;
  sandbox.parseInt = parseInt;
  sandbox.parseFloat = parseFloat;
  sandbox.isNaN = isNaN;
  sandbox.isFinite = isFinite;

  try {
    const context = vm.createContext(sandbox, {
      codeGeneration: { strings: false, wasm: false },
    });
    const script = new vm.Script(runnable, { filename: 'nova-sandbox.js' });
    const result = script.runInContext(context, { timeout: 1500 });
    const executionMs = Date.now() - start;
    const returnValue =
      result !== undefined
        ? typeof result === 'string'
          ? result
          : (() => {
              try {
                return JSON.stringify(result);
              } catch {
                return String(result);
              }
            })()
        : undefined;
    return { ok: true, stdout, stderr, returnValue, executionMs };
  } catch (err) {
    const executionMs = Date.now() - start;
    stderr.push(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return { ok: false, stdout, stderr, executionMs };
  }
}

export function verifyCode(code: string, rawLanguage: string): VerificationResult {
  const start = Date.now();
  const language = normalizeLang(rawLanguage);
  const trimmed = code.trim();

  if (!trimmed) {
    return {
      language,
      status: 'static_warnings',
      executed: false,
      runtimeLabel: 'Static Analyzer',
      executionMs: 0,
      stdout: [],
      stderr: ['No source code provided to verify.'],
      imports: [],
      symbols: [],
      issues: [{ severity: 'error', message: 'Empty code block.' }],
      summary: 'No code supplied for verification.',
    };
  }

  const issues: CodeIssue[] = [
    ...checkBalancedDelimiters(trimmed, language),
    ...runLanguageSpecificChecks(trimmed, language),
  ];
  const { imports, symbols } = extractImportsAndSymbols(trimmed, language);

  // Only execute pure self-contained JavaScript (no external imports/DOM/browser APIs)
  const canExecuteJs =
    language === 'javascript' &&
    !/\b(import\s+|require\(|document\.|window\.|fetch\(|process\.|fs\.)/.test(trimmed);

  if (canExecuteJs) {
    const run = executeJavaScriptInSandbox(trimmed);
    const hasErrors = !run.ok || issues.some((i) => i.severity === 'error');
    return {
      language,
      status: hasErrors ? 'executed_failed' : 'executed_passed',
      executed: true,
      runtimeLabel: 'Isolated Node VM Sandbox (1.5s limit)',
      executionMs: run.executionMs,
      stdout: run.stdout,
      stderr: run.stderr,
      returnValue: run.returnValue,
      imports,
      symbols,
      issues,
      summary: hasErrors
        ? `Executed in isolated JavaScript sandbox with runtime/syntax errors (${run.executionMs} ms).`
        : `Executed & verified cleanly in isolated JavaScript sandbox (${run.executionMs} ms).`,
    };
  }

  const executionMs = Date.now() - start;
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    language,
    status: errorCount > 0 || warnCount > 0 ? 'static_warnings' : 'static_passed',
    executed: false,
    runtimeLabel: `Static Verifier (${language.toUpperCase()} — not executed in browser/server runtime)`,
    executionMs,
    stdout: [],
    stderr: [],
    imports,
    symbols,
    issues,
    summary:
      errorCount > 0
        ? `Static check found ${errorCount} syntax issue(s) and ${warnCount} warning(s). Code was NOT executed.`
        : warnCount > 0
          ? `Static check passed syntax with ${warnCount} warning(s). Code was NOT executed.`
          : `Static syntax, delimiter, and structure checks passed (${symbols.length} symbols, ${imports.length} imports). Note: Not executed at runtime.`,
  };
}
