import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  parseDocumentOnServer,
  streamAIResponse,
  type ServerParsedFile,
} from '../engine/aiClient';
import type { LearningLevel, ProjectItem } from '../types';
import { MarkdownContent } from './MarkdownContent';

interface SampleDoc {
  id: string;
  title: string;
  format: string;
  content: string;
}

const SAMPLE_DOCS: SampleDoc[] = [
  {
    id: 'climate',
    title: 'The Urgency of Addressing the Climate Crisis Through Sustainable Practices',
    format: 'TXT',
    content: `The Urgency of Addressing the Climate Crisis Through Sustainable Practices

Introduction
The climate crisis poses one of the most severe existential threats to our planet and its inhabitants. With global temperatures rising at alarming rates, the consequences are becoming increasingly evident in the form of extreme weather events, rising sea levels, and devastating loss of biodiversity. To mitigate these effects and secure a livable future, it is imperative to focus on sustainable practices that can reduce carbon footprints and promote ecological balance.

The Impact of Climate Change
Climate change, driven primarily by the release of greenhouse gases such as carbon dioxide and methane, is not a distant threat but a current reality. Each year, we witness more frequent and intense heatwaves, hurricanes, wildfires, and droughts, all of which carry heavy economic and human costs. Moreover, the melting polar ice caps and glaciers contribute to rising sea levels, threatening coastal communities with unprecedented flooding.

The Role of Sustainability
Sustainability offers a framework for making decisions that consider the long-term health of the environment. It encompasses everything from reducing energy consumption and embracing renewable energy sources to promoting sustainable agriculture and conserving water resources. Transitioning grids to solar, wind, and battery storage alongside smarter public transit directly lowers emissions while creating resilient local jobs.`,
  },
  {
    id: 'vlsi-spec',
    title: 'FPGA UART Controller Architecture Specification',
    format: 'MD',
    content: `FPGA UART Controller Architecture Specification

Overview
Design a synthesizable full-duplex UART transceiver in SystemVerilog targeting a 50 MHz system clock with configurable baud rates (9600, 115200, 921600 bps), 8 data bits, no parity, and 1 stop bit (8N1).

Submodules
1. Baud Rate Generator: Oversamples RX line at 16x baud rate to align mid-bit sampling accurately even under +/-2% clock drift.
2. UART TX FSM: IDLE -> START -> DATA (LSB first) -> STOP with a busy handshake flag and single-cycle tx_start pulse.
3. UART RX FSM: Two-stage flip-flop synchronizer on rx_in to eliminate metastability, start-bit glitch filter, and framing error flag.`,
  },
];

interface DocsViewProps {
  level?: LearningLevel;
  activeProject?: ProjectItem;
  onDiscussInChat: (prompt: string) => void;
  onOpenInCodeLab?: (code: string, lang: string) => void;
}

export const DocsView: React.FC<DocsViewProps> = ({
  level = 'intermediate',
  activeProject,
  onDiscussInChat,
  onOpenInCodeLab,
}) => {
  const [docTitle, setDocTitle] = useState(SAMPLE_DOCS[0].title);
  const [docFormat, setDocFormat] = useState(SAMPLE_DOCS[0].format);
  const [docText, setDocText] = useState(SAMPLE_DOCS[0].content);
  const [uploadedBinary, setUploadedBinary] = useState<ServerParsedFile | null>(null);
  const [question, setQuestion] = useState('');
  const [askMode, setAskMode] = useState(false);
  const [outputTitle, setOutputTitle] = useState('');
  const [outputMarkdown, setOutputMarkdown] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const words = docText.trim().split(/\s+/).filter(Boolean);
    return {
      words: words.length,
      readMin: Math.max(1, Math.ceil(words.length / 210)),
    };
  }, [docText]);

  const handleFileUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const parsed = await parseDocumentOnServer(file);
      const ext = file.name.split('.').pop()?.toUpperCase() || 'DOC';
      setDocTitle(parsed.name);
      setDocFormat(ext.slice(0, 4));
      if (parsed.extractedText) {
        setDocText(parsed.extractedText);
        setUploadedBinary(null);
      } else {
        setUploadedBinary(parsed);
        setDocText(
          `[${parsed.summaryNote}]\nThis ${parsed.kind.toUpperCase()} file is loaded in memory and ready for AI reading, summarization, diagram/equation extraction, and Q&A.`
        );
      }
      setOutputMarkdown('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read this file.');
    } finally {
      setUploading(false);
    }
  };

  const runDocAI = async (title: string, instruction: string) => {
    setBusy(true);
    setErrorMsg('');
    setOutputTitle(title);
    setOutputMarkdown('');

    try {
      const attachments = uploadedBinary
        ? [
            {
              name: uploadedBinary.name,
              mimeType: uploadedBinary.mimeType,
              base64Data: uploadedBinary.base64Data,
              extractedText: uploadedBinary.extractedText,
            },
          ]
        : [
            {
              name: docTitle,
              mimeType: 'text/plain',
              extractedText: docText,
            },
          ];

      await streamAIResponse(
        {
          prompt: instruction,
          history: [],
          domain: 'auto',
          level,
          speed: 'turbo',
          projectMemory: activeProject,
          attachments,
        },
        (_delta, acc) => setOutputMarkdown(acc)
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI document analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    runDocAI(
      `Q: ${q}`,
      `Answer this question strictly based on the attached document, citing exact details from it: ${q}`
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Document & Multimodal Workspace
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Upload PDF, DOCX, PPTX, CSV, images, engineering drawings, or source code to summarize, ask questions, and analyze with Nova.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_DOCS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setDocTitle(s.title);
                  setDocFormat(s.format);
                  setDocText(s.content);
                  setUploadedBinary(null);
                  setOutputMarkdown('');
                  setErrorMsg('');
                }}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#cbd5e1] whitespace-nowrap"
              >
                {s.id === 'climate' ? 'Climate Brief' : 'FPGA UART Spec'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4e5df0] disabled:opacity-50 whitespace-nowrap"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Upload PDF / DOCX / File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              accept=".pdf,.docx,.pptx,.txt,.md,.csv,.json,.html,.xml,.js,.ts,.tsx,.py,.java,.c,.cpp,.v,.sv,.vhd,.kt,.m,.ino,.sql,image/*,text/*"
              onChange={(e) => {
                handleFileUpload(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Document Sheet + Action Deck */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#1c243c]">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[#6c7bff] shrink-0" />
                <span className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                  {docTitle}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8c98b8]">
                <span>{docFormat}</span>
                {!uploadedBinary && (
                  <>
                    <span>{stats.words} words</span>
                    <span>~{stats.readMin}m read</span>
                  </>
                )}
              </div>
            </div>

            {uploadedBinary?.kind === 'image' && uploadedBinary.base64Data ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-[#1c243c]">
                <img
                  src={`data:${uploadedBinary.mimeType};base64,${uploadedBinary.base64Data}`}
                  alt={uploadedBinary.name}
                  className="max-h-[340px] max-w-full rounded-lg object-contain"
                />
              </div>
            ) : (
              <textarea
                value={docText}
                onChange={(e) => {
                  setUploadedBinary(null);
                  setDocText(e.target.value);
                }}
                rows={13}
                placeholder="Paste any essay, engineering specification, circuit notes, or code file here…"
                className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-[#5b6bff] dark:border-[#1c243c] dark:bg-[#0b101d] dark:text-[#e6ecfa]"
              />
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Primary Mobile-Friendly Document Actions */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAskMode(false);
                  runDocAI(
                    'Key Points Summary',
                    'Summarize the key points, critical facts, and conclusions from this document in one crisp, structured output.'
                  );
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#5b6bff] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#4e5df0] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                Summarize Key Points
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAskMode(true)}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    askMode
                      ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#0f1526] dark:text-[#dce2f5]'
                  }`}
                >
                  <HelpCircle className="h-4 w-4 text-[#6c7bff]" />
                  Ask Questions
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAskMode(false);
                    runDocAI(
                      `Detailed Explanation (${level})`,
                      'Explain this document in clear detail: break down every major section, identify any equations, components, or technical terms, and end with a concise revision summary.'
                    );
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5b6bff] disabled:opacity-50 dark:border-[#243052] dark:bg-[#0f1526] dark:text-[#dce2f5]"
                >
                  <BookOpen className="h-4 w-4 text-sky-500" />
                  Explain in Detail
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAskMode(false);
                  runDocAI(
                    'Proofread & Polish',
                    'Proofread this document for grammar, clarity, and technical accuracy. List the key improvements and provide the polished final version.'
                  );
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5b6bff] disabled:opacity-50 dark:border-[#243052] dark:bg-[#0f1526] dark:text-[#dce2f5]"
              >
                <Wand2 className="h-4 w-4 text-emerald-500" />
                Proofread & Polish
              </button>
            </div>

            {askMode && (
              <form
                onSubmit={handleAskSubmit}
                className="flex items-center gap-2 rounded-xl border border-[#5b6bff] bg-white p-1.5 dark:bg-[#0f1526]"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask anything inside this document…"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-white dark:placeholder-[#7380a3]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#5b6bff] text-white hover:bg-[#4e5df0] disabled:opacity-50 shrink-0"
                  aria-label="Ask document question"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* AI Analysis Output */}
            <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
              {errorMsg && (
                <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {busy && !outputMarkdown && (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500 dark:text-[#94a0be]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#5b6bff]" />
                  Reading and analyzing document…
                </div>
              )}

              {outputMarkdown ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-[#1c243c]">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#6c7bff]">
                      {outputTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onDiscussInChat(
                          `Continue analyzing "${docTitle}": ${docText.slice(0, 1400)}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#5b6bff] dark:text-[#9aa6c4] dark:hover:text-white"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open in Chat
                    </button>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto">
                    <MarkdownContent text={outputMarkdown} onOpenInCodeLab={onOpenInCodeLab} />
                  </div>
                </div>
              ) : (
                !busy &&
                !errorMsg && (
                  <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-[#8c98b8]">
                    <Sparkles className="mb-2 h-6 w-6 text-[#6c7bff]/70" />
                    Upload a PDF, DOCX, PPTX, image, or source file and tap any action above for a single consolidated AI answer.
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
