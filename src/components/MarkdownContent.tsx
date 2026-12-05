import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Loader2,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { verifyCodeOnServer } from '../engine/aiClient';
import type { CodeVerificationResult } from '../types';

interface MarkdownContentProps {
  text: string;
  onOpenInCodeLab?: (code: string, lang: string) => void;
}

const LANG_EXT: Record<string, string> = {
  python: 'py',
  py: 'py',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  java: 'java',
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  kotlin: 'kt',
  html: 'html',
  css: 'css',
  sql: 'sql',
  matlab: 'm',
  arduino: 'ino',
  verilog: 'v',
  systemverilog: 'sv',
  vhdl: 'vhd',
  json: 'json',
  bash: 'sh',
  sh: 'sh',
};

const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'switch', 'case',
  'break', 'continue', 'class', 'extends', 'implements', 'interface', 'type', 'enum', 'import',
  'export', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'new',
  'def', 'elif', 'pass', 'lambda', 'with', 'as', 'yield', 'True', 'False', 'None', 'and', 'or', 'not',
  'public', 'private', 'protected', 'static', 'void', 'int', 'float', 'double', 'char', 'bool', 'boolean',
  'struct', 'typedef', 'include', 'define', 'namespace', 'using', 'std', 'fun', 'val', 'object',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'DELETE', 'CREATE', 'TABLE', 'JOIN',
  'module', 'endmodule', 'input', 'output', 'wire', 'reg', 'logic', 'always', 'always_ff', 'always_comb',
  'begin', 'end', 'assign', 'posedge', 'negedge', 'parameter', 'entity', 'architecture', 'signal', 'process',
]);

function highlightCodeLine(line: string, lineIdx: number): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex =
    /(\/\/.*$|#.*$|--.*$|"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|`[^`\\]*(?:\\.[^`\\]*)*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      parts.push(line.slice(last, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('//') || tok.startsWith('#') || tok.startsWith('--')) {
      parts.push(
        <span key={`${lineIdx}-${k++}`} className="text-[#6b7b9e] italic">
          {tok}
        </span>
      );
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      parts.push(
        <span key={`${lineIdx}-${k++}`} className="text-[#86efac]">
          {tok}
        </span>
      );
    } else if (/^\d/.test(tok)) {
      parts.push(
        <span key={`${lineIdx}-${k++}`} className="text-[#fbbf24]">
          {tok}
        </span>
      );
    } else if (KEYWORDS.has(tok) || KEYWORDS.has(tok.toUpperCase())) {
      parts.push(
        <span key={`${lineIdx}-${k++}`} className="text-[#93c5fd] font-medium">
          {tok}
        </span>
      );
    } else {
      parts.push(tok);
    }
    last = match.index + tok.length;
  }

  if (last < line.length) {
    parts.push(line.slice(last));
  }
  return parts;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*\n]+\*\*|`[^`\n]+`|_[^_\n]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-slate-950 dark:text-white">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded px-1.5 py-0.5 font-mono text-[0.86em] tabular-nums bg-slate-200/80 text-slate-900 dark:bg-[#1e2740] dark:text-[#7dd3fc]"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith('_') && raw.endsWith('_')) {
      tokens.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic text-slate-600 dark:text-[#94a0be]">
          {raw.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + raw.length;
  }
  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }
  return tokens;
}

const CodeBlock: React.FC<{
  lang: string;
  code: string;
  onOpenInCodeLab?: (code: string, lang: string) => void;
}> = ({ lang, code, onOpenInCodeLab }) => {
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<CodeVerificationResult | null>(null);

  const normalizedLang = (lang || 'plaintext').toLowerCase().trim();

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleDownload = () => {
    const ext = LANG_EXT[normalizedLang] || 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-solution.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await verifyCodeOnServer(code, normalizedLang || 'javascript');
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        language: normalizedLang,
        status: 'static_warnings',
        executed: false,
        runtimeLabel: 'Verification Request Error',
        executionMs: 0,
        stdout: [],
        stderr: [err instanceof Error ? err.message : 'Verification failed'],
        imports: [],
        symbols: [],
        issues: [{ severity: 'error', message: 'Could not reach verification server.' }],
        summary: 'Verification server unreachable.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const codeLines = code.split('\n');

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 bg-[#0a0f1c] dark:border-[#243052]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c2540] px-3 py-2 text-xs text-[#94a0be]">
        <span className="font-mono font-semibold text-sky-300">{normalizedLang || 'code'}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="inline-flex items-center gap-1 rounded-md bg-[#16213d] px-2.5 py-1 text-xs font-medium text-sky-300 transition-colors hover:bg-[#1e2d52] hover:text-white disabled:opacity-50 whitespace-nowrap"
          >
            {verifying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : normalizedLang === 'js' || normalizedLang === 'javascript' ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            {normalizedLang === 'js' || normalizedLang === 'javascript' ? 'Run & Verify' : 'Verify'}
          </button>
          {onOpenInCodeLab && (
            <button
              type="button"
              onClick={() => onOpenInCodeLab(code, normalizedLang)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#cbd5e1] transition-colors hover:bg-[#1c243c] hover:text-white whitespace-nowrap"
              title="Open in Code Studio"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Editor</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#cbd5e1] transition-colors hover:bg-[#1c243c] hover:text-white whitespace-nowrap"
            title="Download file"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#cbd5e1] transition-colors hover:bg-[#1c243c] hover:text-white whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-[#e6edf7]">
        <code>
          {codeLines.map((ln, idx) => (
            <div key={idx} className="table-row">
              <span className="table-cell select-none pr-4 text-right text-[11px] tabular-nums text-[#4f5d7e]">
                {idx + 1}
              </span>
              <span className="table-cell whitespace-pre">{highlightCodeLine(ln, idx)}</span>
            </div>
          ))}
        </code>
      </pre>

      {verifyResult && (
        <div className="border-t border-[#1c2540] bg-[#0d1424] px-3.5 py-2.5 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                verifyResult.status === 'executed_passed'
                  ? 'text-emerald-400'
                  : verifyResult.status === 'static_passed'
                    ? 'text-sky-300'
                    : 'text-amber-300'
              }`}
            >
              {verifyResult.status === 'executed_passed' || verifyResult.status === 'static_passed' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {verifyResult.executed
                ? verifyResult.status === 'executed_passed'
                  ? 'Executed & Verified'
                  : 'Executed with Errors'
                : 'Statically Verified (Not Executed)'}
            </span>
            <span className="font-mono text-[11px] text-[#8c98b8] tabular-nums">
              {verifyResult.runtimeLabel} · {verifyResult.executionMs}ms
            </span>
          </div>
          <p className="text-[#cbd5e1]">{verifyResult.summary}</p>
          {verifyResult.stdout.length > 0 && (
            <pre className="rounded-lg bg-black/40 p-2 font-mono text-[11px] text-emerald-300 overflow-x-auto">
              {verifyResult.stdout.join('\n')}
            </pre>
          )}
          {verifyResult.stderr.length > 0 && (
            <pre className="rounded-lg bg-rose-950/50 p-2 font-mono text-[11px] text-rose-300 overflow-x-auto">
              {verifyResult.stderr.join('\n')}
            </pre>
          )}
          {verifyResult.issues.length > 0 && (
            <ul className="space-y-0.5 text-[11px] text-amber-200">
              {verifyResult.issues.map((iss, i) => (
                <li key={i}>
                  {iss.line ? `Line ${iss.line}: ` : ''}
                  {iss.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export const MarkdownContent: React.FC<MarkdownContentProps> = ({ text, onOpenInCodeLab }) => {
  const segments = text.split('```');

  return (
    <div className="space-y-2 text-[15px] leading-relaxed">
      {segments.map((seg, segIdx) => {
        if (segIdx % 2 === 1) {
          const nl = seg.indexOf('\n');
          const lang = nl >= 0 ? seg.slice(0, nl).trim() : '';
          const code = (nl >= 0 ? seg.slice(nl + 1) : seg).replace(/\n$/, '');
          return (
            <CodeBlock
              key={`code-${segIdx}`}
              lang={lang}
              code={code}
              onOpenInCodeLab={onOpenInCodeLab}
            />
          );
        }

        const lines = seg.split('\n');
        const blocks: React.ReactNode[] = [];
        let listItems: React.ReactNode[] = [];

        const flushList = (key: string) => {
          if (listItems.length > 0) {
            blocks.push(
              <ul key={key} className="my-1.5 list-disc space-y-1 pl-5">
                {listItems}
              </ul>
            );
            listItems = [];
          }
        };

        lines.forEach((rawLine, lineIdx) => {
          const trimmed = rawLine.trim();
          const k = `${segIdx}-${lineIdx}`;

          if (!trimmed) {
            flushList(`ul-${k}`);
            return;
          }

          const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
          if (headingMatch) {
            flushList(`ul-${k}`);
            blocks.push(
              <h4 key={`h-${k}`} className="pt-1.5 text-base font-semibold text-slate-950 dark:text-white">
                {renderInline(headingMatch[1], k)}
              </h4>
            );
            return;
          }

          const bulletMatch = trimmed.match(/^(?:-|\*)\s+(.+)$/);
          if (bulletMatch) {
            listItems.push(<li key={`li-${k}`}>{renderInline(bulletMatch[1], k)}</li>);
            return;
          }

          const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
          if (numMatch) {
            listItems.push(
              <li key={`li-${k}`}>
                <span className="font-mono text-xs text-slate-500 dark:text-[#94a0be] mr-1.5">{numMatch[1]}.</span>
                {renderInline(numMatch[2], k)}
              </li>
            );
            return;
          }

          flushList(`ul-${k}`);
          blocks.push(
            <p key={`p-${k}`} className="break-words">
              {renderInline(trimmed, k)}
            </p>
          );
        });

        flushList(`ul-end-${segIdx}`);
        return <React.Fragment key={`seg-${segIdx}`}>{blocks}</React.Fragment>;
      })}
    </div>
  );
};
