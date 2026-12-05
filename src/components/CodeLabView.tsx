import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { streamAIResponse, verifyCodeOnServer } from '../engine/aiClient';
import type { CodeVerificationResult, LearningLevel, ProjectItem } from '../types';
import { MarkdownContent } from './MarkdownContent';

const SUPPORTED_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript (Live Sandbox)', ext: 'js' },
  { id: 'python', label: 'Python', ext: 'py' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'cpp', label: 'C++', ext: 'cpp' },
  { id: 'c', label: 'C', ext: 'c' },
  { id: 'java', label: 'Java', ext: 'java' },
  { id: 'kotlin', label: 'Kotlin / Android Studio', ext: 'kt' },
  { id: 'react', label: 'React (TSX)', ext: 'tsx' },
  { id: 'nodejs', label: 'Node.js', ext: 'js' },
  { id: 'arduino', label: 'Arduino (C/C++)', ext: 'ino' },
  { id: 'verilog', label: 'Verilog', ext: 'v' },
  { id: 'systemverilog', label: 'SystemVerilog', ext: 'sv' },
  { id: 'vhdl', label: 'VHDL', ext: 'vhd' },
  { id: 'matlab', label: 'MATLAB', ext: 'm' },
  { id: 'fusion360', label: 'Fusion 360 Python API', ext: 'py' },
  { id: 'sql', label: 'SQL', ext: 'sql' },
  { id: 'html', label: 'HTML', ext: 'html' },
  { id: 'css', label: 'CSS', ext: 'css' },
];

const STARTER_SNIPPET = `// Example: 2x2 Matrix Determinant & Eigenvalues (Run directly in Isolated Sandbox!)
function solve2x2Eigenvalues(a, b, c, d) {
  const trace = a + d;
  const det = a * d - b * c;
  const disc = trace * trace - 4 * det;
  if (disc < 0) {
    const real = trace / 2;
    const imag = Math.sqrt(-disc) / 2;
    return { det, eigenvalues: [\`\${real.toFixed(3)} + \${imag.toFixed(3)}i\`, \`\${real.toFixed(3)} - \${imag.toFixed(3)}i\`] };
  }
  const l1 = (trace + Math.sqrt(disc)) / 2;
  const l2 = (trace - Math.sqrt(disc)) / 2;
  return { det, eigenvalues: [Number(l1.toFixed(4)), Number(l2.toFixed(4))] };
}

const result = solve2x2Eigenvalues(4, 1, 2, 3);
console.log("Determinant:", result.det);
console.log("Eigenvalues:", result.eigenvalues.join(", "));
`;

interface CodeLabViewProps {
  initialCode?: string;
  initialLang?: string;
  level: LearningLevel;
  activeProject?: ProjectItem;
  onLogFixedError?: (note: string) => void;
}

export const CodeLabView: React.FC<CodeLabViewProps> = ({
  initialCode,
  initialLang,
  level,
  activeProject,
  onLogFixedError,
}) => {
  const [language, setLanguage] = useState(initialLang || 'javascript');
  const [code, setCode] = useState(initialCode || STARTER_SNIPPET);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<CodeVerificationResult | null>(null);
  const [aiPanelTitle, setAiPanelTitle] = useState('');
  const [aiPanelText, setAiPanelText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
    if (initialLang) setLanguage(initialLang);
  }, [initialCode, initialLang]);

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await verifyCodeOnServer(code, language);
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        language,
        status: 'static_warnings',
        executed: false,
        runtimeLabel: 'Verification Error',
        executionMs: 0,
        stdout: [],
        stderr: [err instanceof Error ? err.message : 'Unable to reach verifier.'],
        imports: [],
        symbols: [],
        issues: [{ severity: 'error', message: 'Verification request failed.' }],
        summary: 'Failed to contact backend verification service.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleExplainCode = async () => {
    if (!code.trim()) return;
    setAiBusy(true);
    setAiError('');
    setAiPanelTitle(`Code Explanation (${level})`);
    setAiPanelText('');
    try {
      await streamAIResponse(
        {
          prompt: `Explain this ${language} code clearly: what it does, why each key function/section is used, how input maps to output, how to modify it, and common pitfalls.\n\n\`\`\`${language}\n${code}\n\`\`\``,
          history: [],
          domain: 'coding',
          level,
          speed: 'turbo',
          projectMemory: activeProject,
        },
        (_delta, acc) => setAiPanelText(acc)
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Explanation request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleDebugCode = async () => {
    if (!code.trim()) return;
    setAiBusy(true);
    setAiError('');
    setAiPanelTitle('Root-Cause Debugging & Corrected Code');
    setAiPanelText('');
    try {
      const prompt = errorMsg.trim()
        ? `Debug this ${language} code.\n\nError message:\n${errorMsg}\n\nSource code:\n\`\`\`${language}\n${code}\n\`\`\`\n\nIdentify the exact root cause, explain why it occurs, and output the complete corrected code.`
        : `Audit and debug this ${language} code for syntax bugs, edge cases, logic flaws, or missing dependencies. Output the exact root cause(s) and the complete corrected code.\n\n\`\`\`${language}\n${code}\n\`\`\``;
      await streamAIResponse(
        {
          prompt,
          history: [],
          domain: 'debugging',
          level,
          speed: 'balanced',
          projectMemory: activeProject,
        },
        (_delta, acc) => setAiPanelText(acc)
      );
      if (errorMsg.trim() && onLogFixedError) {
        onLogFixedError(`Debugged ${language}: ${errorMsg.trim().slice(0, 90)}`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Debugging request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleApplyFirstCodeBlock = () => {
    const match = aiPanelText.match(/```[a-zA-Z0-9_+#.-]*\n([\s\S]*?)```/);
    if (match?.[1]) {
      setCode(match[1].trim());
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleDownload = () => {
    const ext = SUPPORTED_LANGUAGES.find((l) => l.id === language)?.ext || 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-${language}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasExtractedFix = /```[a-zA-Z0-9_+#.-]*\n([\s\S]*?)```/.test(aiPanelText);

  return (
    <div className="h-full overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Code Studio, Verifier & Debugger
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Write, verify, execute JavaScript in an isolated sandbox, explain logic, and debug across 19 programming & HDL languages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Programming language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-[#243052] dark:bg-[#0f1526] dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleVerify}
              disabled={verifying}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0] disabled:opacity-50"
            >
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : language === 'javascript' ? (
                <Play className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {language === 'javascript' ? 'Run & Verify' : 'Verify Code'}
            </button>
          </div>
        </div>

        {/* Main 2-Column Split: Code Editor + Execution/AI Explanation Panels */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Editor + Error Input */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#0a0f1c] dark:border-[#243052]">
              <div className="flex items-center justify-between border-b border-[#1c2540] px-4 py-2.5 text-xs text-[#94a0be]">
                <span className="font-mono font-semibold text-sky-300">
                  {language} · {code.split('\n').length} lines
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs text-[#cbd5e1] hover:bg-[#1c243c] hover:text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs text-[#cbd5e1] hover:bg-[#1c243c] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                </div>
              </div>

              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={16}
                spellCheck={false}
                placeholder="Paste or write your code here…"
                className="w-full resize-y bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[#e6edf7] outline-none"
              />
            </div>

            {/* Debugger Error Input + Action Buttons */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                Compiler / Runtime Error (Optional for Debugging)
              </label>
              <input
                type="text"
                value={errorMsg}
                onChange={(e) => setErrorMsg(e.target.value)}
                placeholder="Paste stack trace, compiler error, or wrong output…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
              />

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExplainCode}
                  disabled={aiBusy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#5b6bff] disabled:opacity-50 dark:border-[#243052] dark:bg-[#141c33] dark:text-white"
                >
                  <BookOpen className="h-4 w-4 text-sky-500" />
                  Explain Code ({level})
                </button>
                <button
                  type="button"
                  onClick={handleDebugCode}
                  disabled={aiBusy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  <Bug className="h-4 w-4" />
                  Debug & Fix Code
                </button>
              </div>
            </div>
          </div>

          {/* Right: Execution & Test Results + AI Explanation Panel */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Execution & Verification Results Panel */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-[#1c243c]">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-[#cbd5e1]">
                  <Terminal className="h-4 w-4 text-[#6c7bff]" />
                  Verification & Execution
                </span>
                {verifyResult && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#8c98b8]">
                    {verifyResult.executionMs}ms
                  </span>
                )}
              </div>

              {verifyResult ? (
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    {verifyResult.status === 'executed_passed' || verifyResult.status === 'static_passed' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {verifyResult.executed
                        ? verifyResult.status === 'executed_passed'
                          ? 'Executed & Passed in Sandbox'
                          : 'Executed with Errors'
                        : 'Statically Verified (Not Executed)'}
                    </span>
                  </div>

                  <p className="text-slate-600 dark:text-[#9aa6c4]">{verifyResult.summary}</p>
                  <div className="text-[11px] text-slate-500 dark:text-[#7c88a8]">
                    Runtime: {verifyResult.runtimeLabel}
                  </div>

                  {verifyResult.stdout.length > 0 && (
                    <div>
                      <div className="mb-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Standard Output
                      </div>
                      <pre className="rounded-xl bg-[#0a0f1c] p-3 font-mono text-xs text-emerald-300 overflow-x-auto">
                        {verifyResult.stdout.join('\n')}
                      </pre>
                    </div>
                  )}

                  {verifyResult.stderr.length > 0 && (
                    <div>
                      <div className="mb-1 text-[11px] font-semibold text-rose-500">
                        Errors / Diagnostics
                      </div>
                      <pre className="rounded-xl bg-rose-950/90 p-3 font-mono text-xs text-rose-200 overflow-x-auto">
                        {verifyResult.stderr.join('\n')}
                      </pre>
                    </div>
                  )}

                  {verifyResult.issues.length > 0 && (
                    <ul className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-200">
                      {verifyResult.issues.map((iss, i) => (
                        <li key={i}>
                          {iss.line ? `Line ${iss.line}: ` : ''}
                          {iss.message}
                        </li>
                      ))}
                    </ul>
                  )}

                  {(verifyResult.imports.length > 0 || verifyResult.symbols.length > 0) && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-[#111729]">
                        <div className="text-[10px] font-semibold uppercase text-slate-500">Imports</div>
                        <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-[#cbd5e1]">
                          {verifyResult.imports.length > 0 ? verifyResult.imports.join(', ') : 'None'}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-[#111729]">
                        <div className="text-[10px] font-semibold uppercase text-slate-500">Definitions</div>
                        <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-[#cbd5e1]">
                          {verifyResult.symbols.length > 0 ? verifyResult.symbols.join(', ') : 'None'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-[#8c98b8]">
                  Tap <strong className="text-slate-800 dark:text-white">Run & Verify</strong> to check syntax, imports, and execute JavaScript in the isolated server sandbox.
                </div>
              )}
            </div>

            {/* AI Code Explanation & Debugging Output Panel */}
            <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-[#1c243c]">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6c7bff]">
                  <Sparkles className="h-4 w-4" />
                  {aiPanelTitle || 'AI Code Explanation & Debugger'}
                </span>
                {hasExtractedFix && !aiBusy && (
                  <button
                    type="button"
                    onClick={handleApplyFirstCodeBlock}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                  >
                    Apply Fix to Editor
                  </button>
                )}
              </div>

              <div className="mt-3 max-h-[420px] overflow-y-auto">
                {aiError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                    {aiError}
                  </div>
                )}
                {aiBusy && !aiPanelText && (
                  <div className="flex items-center gap-2 py-6 text-xs text-slate-500 dark:text-[#94a0be]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#5b6bff]" />
                    Analyzing your {language} code…
                  </div>
                )}
                {aiPanelText ? (
                  <MarkdownContent text={aiPanelText} />
                ) : (
                  !aiBusy &&
                  !aiError && (
                    <div className="py-8 text-center text-xs text-slate-500 dark:text-[#8c98b8]">
                      Click <strong className="text-slate-800 dark:text-white">Explain Code</strong> for a line-by-line walkthrough, or paste an error and click{' '}
                      <strong className="text-slate-800 dark:text-white">Debug & Fix Code</strong>.
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
