import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  Gauge,
  HardDrive,
  Loader2,
  MessageSquare,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { edgeEngine, type EdgeEngineState } from '../engine/edgeEngine';
import {
  detectDeviceCapabilities,
  EDGE_GALLERY_MODELS,
  type DeviceCapabilities,
  type EdgeModelSpec,
  type EdgeSamplingConfig,
} from '../engine/edgeModels';
import type { EdgeMetrics } from '../types';
import { MarkdownContent } from './MarkdownContent';

const PROMPT_LAB_TEMPLATES = [
  {
    id: 'freeform',
    label: 'Freeform',
    prompt: 'Explain how a microcontroller uses PWM to control motor speed in 4 concise bullet points.',
  },
  {
    id: 'summarize',
    label: 'Summarize',
    prompt:
      'Summarize into 3 crisp bullet points:\nLiteRT (formerly TensorFlow Lite) and MediaPipe GenAI allow quantized Gemma 3 models to execute directly on mobile GPUs and NPUs with zero cloud latency, preserving complete user privacy and enabling reliable offline AI assistants on Android devices.',
  },
  {
    id: 'code',
    label: 'Code Gen',
    prompt: 'Write a clean Python function to compute the determinant of a 2x2 or 3x3 matrix and print an example.',
  },
  {
    id: 'rewrite',
    label: 'Rewrite Tone',
    prompt:
      'Rewrite this message in a confident, polite professional email tone:\n"hey can we move the lab demo to friday i still need to finish testing the verilog counter"',
  },
];

interface EdgeGalleryViewProps {
  sampling: EdgeSamplingConfig;
  onSamplingChange: (next: EdgeSamplingConfig) => void;
  onUseEdgeInChat: () => void;
  onOpenInCodeLab?: (code: string, lang: string) => void;
}

export const EdgeGalleryView: React.FC<EdgeGalleryViewProps> = ({
  sampling,
  onSamplingChange,
  onUseEdgeInChat,
  onOpenInCodeLab,
}) => {
  const [engineState, setEngineState] = useState<EdgeEngineState>(() => edgeEngine.getState());
  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  const [labPrompt, setLabPrompt] = useState(PROMPT_LAB_TEMPLATES[0].prompt);
  const [labOutput, setLabOutput] = useState('');
  const [labMetrics, setLabMetrics] = useState<EdgeMetrics | null>(null);
  const [labRunning, setLabRunning] = useState(false);
  const [labError, setLabError] = useState('');
  const [preferWebGPU, setPreferWebGPU] = useState(true);

  const localModelInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = edgeEngine.subscribe(setEngineState);
    detectDeviceCapabilities().then(setCaps);
    return unsub;
  }, []);

  const handleLoadModel = async (spec: EdgeModelSpec) => {
    setLabError('');
    if (spec.requiresLocalFile) {
      localModelInputRef.current?.click();
      return;
    }
    try {
      await edgeEngine.loadTransformersModel(spec, preferWebGPU);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : 'Failed to download/load model.');
    }
  };

  const handleLocalFilePicked = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setLabError('');
    try {
      await edgeEngine.loadLocalMediaPipeFile(file, sampling);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : 'Failed to load local LiteRT model.');
    }
  };

  const handleRunPromptLab = async () => {
    if (!labPrompt.trim()) return;
    setLabRunning(true);
    setLabError('');
    setLabOutput('');
    setLabMetrics(null);
    try {
      const res = await edgeEngine.generateStream(
        [
          {
            role: 'system',
            content:
              'You are Nova running locally via NOVA AI Edge on-device inference. Your creator is Pavan aradhya K V also known as Pavan. Give one clear, accurate, concise answer.',
          },
          { role: 'user', content: labPrompt.trim() },
        ],
        sampling,
        (_delta, acc) => setLabOutput(acc)
      );
      setLabOutput(res.fullText);
      setLabMetrics(res.metrics);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : 'On-device generation failed.');
    } finally {
      setLabRunning(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header + Active Edge Status */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              NOVA AI Edge
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Run on-device Gemma 3, Qwen 2.5, SmolLM2, or local LiteRT / MediaPipe <code className="font-mono text-xs">.task</code> &amp; <code className="font-mono text-xs">.litertlm</code> bundles right on your Android mobile or laptop GPU/CPU — 100% private and offline once cached.
            </p>
          </div>

          {engineState.status === 'ready' && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onUseEdgeInChat}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0] whitespace-nowrap"
              >
                <MessageSquare className="h-4 w-4" /> Use in Main Chat &amp; Live
              </button>
              <button
                type="button"
                onClick={() => edgeEngine.unload()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-rose-500 hover:text-rose-500 dark:border-[#243052] dark:bg-[#0f1526] dark:text-[#cbd5e1]"
                title="Unload model to free RAM/GPU"
              >
                <Trash2 className="h-4 w-4" /> Unload
              </button>
            </div>
          )}
        </div>

        {/* Hardware Capability Bar */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8c98b8]">
              <Cpu className="h-3.5 w-3.5 text-sky-500" /> Compute Backend
            </div>
            <div className="mt-1 truncate text-sm font-bold text-slate-950 dark:text-white">
              {caps ? (caps.hasWebGPU ? 'WebGPU Ready' : 'WASM CPU') : 'Checking…'}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-[#7c88a8]">
              {caps?.gpuVendor || 'Detecting GPU'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8c98b8]">
              <HardDrive className="h-3.5 w-3.5 text-emerald-500" /> Device Resources
            </div>
            <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
              {caps?.cpuCores || '—'} Cores{caps?.deviceMemoryGb ? ` · ${caps.deviceMemoryGb} GB` : ''}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#7c88a8]">
              {caps?.isAndroid ? 'Android Mobile' : 'Laptop / Desktop'} ·{' '}
              {caps?.hasCacheApi ? 'Offline Cache Ready' : 'Session Memory'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8c98b8]">
              <Zap className="h-3.5 w-3.5 text-[#6c7bff]" /> Active Edge Model
            </div>
            <div className="mt-1 truncate text-sm font-bold text-slate-950 dark:text-white">
              {engineState.status === 'ready'
                ? engineState.activeModelName
                : engineState.status === 'loading'
                  ? 'Loading…'
                  : 'Not Loaded'}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-[#7c88a8]">
              {engineState.backendLabel || 'Select a model below'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8c98b8]">
              <Gauge className="h-3.5 w-3.5 text-amber-500" /> Last Benchmark
            </div>
            <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
              {labMetrics ? `${labMetrics.tokensPerSec} tok/s` : '—'}
            </div>
            <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#7c88a8]">
              {labMetrics ? `TTFT ${labMetrics.ttftMs} ms` : 'Run Prompt Lab to measure'}
            </div>
          </div>
        </div>

        {/* Live Download / Initialization Progress Bar */}
        {engineState.status === 'loading' && (
          <div className="rounded-2xl border border-[#5b6bff]/40 bg-[#5b6bff]/10 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Loader2 className="h-4 w-4 animate-spin text-[#5b6bff] shrink-0" />
                {engineState.statusMessage}
              </span>
              <span className="font-mono tabular-nums shrink-0">{engineState.progressPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1a233d]">
              <div
                className="h-full rounded-full bg-[#5b6bff] transition-all duration-300"
                style={{ width: `${Math.max(4, Math.min(100, engineState.progressPercent))}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-600 dark:text-[#9aa6c4]">
              Weights are saved in your browser Cache Storage — after the first download, this model loads offline in seconds.
            </p>
          </div>
        )}

        {(engineState.errorMessage || labError) && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{labError || engineState.errorMessage}</span>
          </div>
        )}

        {/* Model Cards + Prompt Lab */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Model Catalog */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                NOVA AI Edge Models
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-[#9aa6c4]">
                <input
                  type="checkbox"
                  checked={preferWebGPU}
                  onChange={(e) => setPreferWebGPU(e.target.checked)}
                  className="accent-[#5b6bff]"
                />
                Prefer WebGPU Acceleration
              </label>
            </div>

            <div className="space-y-2.5">
              {EDGE_GALLERY_MODELS.map((m) => {
                const isLoaded = engineState.status === 'ready' && engineState.activeModelId === m.id;
                const isLoadingThis = engineState.status === 'loading' && engineState.activeModelId === m.id;
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isLoaded
                        ? 'border-emerald-500/50 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                        : 'border-slate-200 bg-white dark:border-[#1e2740] dark:bg-[#0f1526]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-950 dark:text-white">
                            {m.name}
                          </span>
                          {isLoaded && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Loaded
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8c98b8]">
                          {m.family} · <span className="font-mono tabular-nums">{m.params}</span> ·{' '}
                          <span className="font-mono tabular-nums">{m.sizeLabel}</span> · Context {m.contextWindow}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#cbd5e1]">
                          {m.bestFor}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={engineState.status === 'loading'}
                        onClick={() => handleLoadModel(m)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          isLoaded
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[#5b6bff] text-white hover:bg-[#4e5df0]'
                        }`}
                      >
                        {isLoadingThis ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
                          </>
                        ) : m.requiresLocalFile ? (
                          <>
                            <Upload className="h-3.5 w-3.5" /> Pick .task / .litertlm
                          </>
                        ) : isLoaded ? (
                          'Reload'
                        ) : (
                          <>
                            <Download className="h-3.5 w-3.5" /> Download &amp; Load
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              ref={localModelInputRef}
              type="file"
              hidden
              accept=".task,.litertlm,.bin,.tflite"
              onChange={(e) => {
                handleLocalFilePicked(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Right: NOVA AI Edge Prompt Lab & Benchmark Panel */}
          <div className="lg:col-span-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-[#1c243c]">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950 dark:text-white">
                <Sparkles className="h-4 w-4 text-[#6c7bff]" />
                On-Device Prompt Lab
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#8c98b8]">
                Zero API Calls · Local Inference
              </span>
            </div>

            {/* Prompt Lab Preset Bar */}
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_LAB_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setLabPrompt(tpl.prompt)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#cbd5e1]"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={labPrompt}
              onChange={(e) => setLabPrompt(e.target.value)}
              placeholder="Write a prompt to test your on-device NOVA AI Edge model…"
              className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#0b101d] dark:text-white"
            />

            {/* Sampling Sliders */}
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3 dark:bg-[#111729]">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#8c98b8]">
                  <span className="inline-flex items-center gap-1">
                    <SlidersHorizontal className="h-3 w-3" /> Max Tokens
                  </span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {sampling.maxNewTokens}
                  </span>
                </div>
                <input
                  type="range"
                  min={64}
                  max={768}
                  step={32}
                  value={sampling.maxNewTokens}
                  onChange={(e) =>
                    onSamplingChange({ ...sampling, maxNewTokens: Number(e.target.value) })
                  }
                  className="w-full accent-[#5b6bff]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#8c98b8]">
                  <span>Temp</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {sampling.temperature.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.05}
                  value={sampling.temperature}
                  onChange={(e) =>
                    onSamplingChange({ ...sampling, temperature: Number(e.target.value) })
                  }
                  className="w-full accent-[#5b6bff]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#8c98b8]">
                  <span>Top-K</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {sampling.topK}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  step={5}
                  value={sampling.topK}
                  onChange={(e) =>
                    onSamplingChange({ ...sampling, topK: Number(e.target.value) })
                  }
                  className="w-full accent-[#5b6bff]"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={labRunning || engineState.status !== 'ready'}
              onClick={handleRunPromptLab}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5b6bff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4e5df0] disabled:opacity-45"
            >
              {labRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating On-Device…
                </>
              ) : engineState.status === 'ready' ? (
                <>
                  <Play className="h-4 w-4" /> Run On-Device ({engineState.activeModelName})
                </>
              ) : (
                'Load a Model on the Left to Run Locally'
              )}
            </button>

            {/* Output & Live Telemetry */}
            <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#1c243c] dark:bg-[#0b101d]">
              {labMetrics && (
                <div className="mb-3 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-2 font-mono text-[11px] tabular-nums text-slate-600 dark:border-[#1c243c] dark:text-[#9aa6c4]">
                  <span>TTFT: <strong className="text-sky-500">{labMetrics.ttftMs} ms</strong></span>
                  <span>Speed: <strong className="text-emerald-500">{labMetrics.tokensPerSec} tok/s</strong></span>
                  <span>Tokens: <strong className="text-slate-900 dark:text-white">{labMetrics.totalTokens}</strong></span>
                  <span>Total: <strong className="text-slate-900 dark:text-white">{(labMetrics.latencyMs / 1000).toFixed(2)}s</strong></span>
                </div>
              )}

              {labOutput ? (
                <div className="max-h-[300px] overflow-y-auto">
                  <MarkdownContent text={labOutput} onOpenInCodeLab={onOpenInCodeLab} />
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-[#8c98b8]">
                  Load <strong>Gemma 3 270M IT</strong>, <strong>Qwen 2.5 0.5B</strong>, or your own{' '}
                  <code className="font-mono">.task / .litertlm</code> model and run a local benchmark here.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
