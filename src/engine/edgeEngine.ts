import { FilesetResolver, LlmInference } from '@mediapipe/tasks-genai';
import type { EdgeMetrics } from '../types';
import type { EdgeModelSpec, EdgeSamplingConfig } from './edgeModels';

export interface EdgeEngineState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  activeModelId: string | null;
  activeModelName: string;
  runtime: 'transformers' | 'mediapipe' | null;
  backendLabel: string;
  progressPercent: number;
  progressFile: string;
  statusMessage: string;
  errorMessage: string;
}

type StateListener = (state: EdgeEngineState) => void;

const MEDIAPIPE_WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-genai/wasm';

class GoogleAIEdgeEngine {
  private worker: Worker | null = null;
  private mpLlm: LlmInference | null = null;
  private mpObjectUrl: string | null = null;
  private reqCounter = 0;
  private listeners = new Set<StateListener>();

  private state: EdgeEngineState = {
    status: 'idle',
    activeModelId: null,
    activeModelName: '',
    runtime: null,
    backendLabel: '',
    progressPercent: 0,
    progressFile: '',
    statusMessage: 'No on-device Edge model loaded yet.',
    errorMessage: '',
  };

  getState(): EdgeEngineState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private setState(patch: Partial<EdgeEngineState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn(this.state);
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('../workers/edgeLlmWorker.ts', import.meta.url), {
        type: 'module',
      });
    }
    return this.worker;
  }

  async unload(): Promise<void> {
    if (this.mpLlm) {
      try {
        this.mpLlm.close();
      } catch {
        // ignore
      }
      this.mpLlm = null;
    }
    if (this.mpObjectUrl) {
      URL.revokeObjectURL(this.mpObjectUrl);
      this.mpObjectUrl = null;
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'unload' });
    }
    this.setState({
      status: 'idle',
      activeModelId: null,
      activeModelName: '',
      runtime: null,
      backendLabel: '',
      progressPercent: 0,
      progressFile: '',
      statusMessage: 'Model unloaded and memory freed.',
      errorMessage: '',
    });
  }

  /**
   * Loads a one-click downloadable Google AI Edge Gallery ONNX model (Gemma 3 270M, Qwen 2.5 0.5B, SmolLM2)
   * inside a dedicated Web Worker with persistent browser caching.
   */
  async loadTransformersModel(spec: EdgeModelSpec, preferWebGPU = true): Promise<void> {
    await this.unload();
    const worker = this.ensureWorker();

    this.setState({
      status: 'loading',
      activeModelId: spec.id,
      activeModelName: spec.name,
      runtime: 'transformers',
      progressPercent: 2,
      progressFile: spec.repoOrFormat,
      statusMessage: `Downloading & caching ${spec.name} (${spec.sizeLabel})…`,
      errorMessage: '',
    });

    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
      };
      const onErr = (ev: ErrorEvent) => {
        cleanup();
        const msg = ev.message || 'On-device AI worker encountered a runtime error.';
        this.setState({
          status: 'error',
          activeModelId: null,
          runtime: null,
          errorMessage: msg,
          statusMessage: 'Model load failed.',
        });
        reject(new Error(msg));
      };
      const onMsg = (ev: MessageEvent) => {
        const d = ev.data;
        if (d.type === 'progress') {
          this.setState({
            progressPercent: typeof d.progress === 'number' ? d.progress : this.state.progressPercent,
            progressFile: d.file || this.state.progressFile,
            statusMessage:
              d.status === 'done'
                ? `Cached ${d.file || spec.name}…`
                : `Downloading ${d.file || spec.name} (${d.progress ?? 0}%)…`,
          });
        } else if (d.type === 'status') {
          this.setState({ statusMessage: d.message });
        } else if (d.type === 'ready') {
          cleanup();
          const deviceStr = String(d.device || 'wasm').toLowerCase();
          this.setState({
            status: 'ready',
            backendLabel: deviceStr === 'webgpu' ? 'WebGPU GPU' : 'WASM CPU',
            progressPercent: 100,
            statusMessage: `${spec.name} ready on-device (${deviceStr.toUpperCase()})`,
            errorMessage: '',
          });
          resolve();
        } else if (d.type === 'error') {
          cleanup();
          this.setState({
            status: 'error',
            activeModelId: null,
            runtime: null,
            errorMessage: d.message || 'Could not load on-device model.',
            statusMessage: 'Model load failed.',
          });
          reject(new Error(d.message || 'Could not load on-device model.'));
        }
      };

      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      worker.postMessage({
        type: 'load',
        modelId: spec.repoOrFormat,
        dtype: spec.dtype,
        preferWebGPU,
      });
    });
  }

  /**
   * Loads an official Google AI Edge Gallery LiteRT / MediaPipe (.task / .litertlm / .bin)
   * model file directly from the user's Android phone or PC via WebGPU.
   */
  async loadLocalMediaPipeFile(file: File, sampling: EdgeSamplingConfig): Promise<void> {
    await this.unload();

    this.setState({
      status: 'loading',
      activeModelId: 'mediapipe-litert',
      activeModelName: file.name,
      runtime: 'mediapipe',
      progressPercent: 18,
      progressFile: file.name,
      statusMessage: `Loading MediaPipe LiteRT WebAssembly runtime…`,
      errorMessage: '',
    });

    try {
      const genaiFileset = await FilesetResolver.forGenAiTasks(MEDIAPIPE_WASM_CDN);
      this.setState({
        progressPercent: 55,
        statusMessage: `Mounting ${file.name} onto WebGPU (MediaPipe GenAI)…`,
      });

      const objectUrl = URL.createObjectURL(file);
      this.mpObjectUrl = objectUrl;

      const llm = await LlmInference.createFromOptions(genaiFileset, {
        baseOptions: {
          modelAssetPath: objectUrl,
        },
        maxTokens: Math.max(256, Math.min(4096, sampling.maxNewTokens * 2)),
        topK: sampling.topK,
        temperature: sampling.temperature,
        randomSeed: 42,
      });

      this.mpLlm = llm;
      this.setState({
        status: 'ready',
        backendLabel: 'MediaPipe LiteRT WebGPU',
        progressPercent: 100,
        statusMessage: `${file.name} loaded via NOVA AI Edge LiteRT`,
        errorMessage: '',
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to initialize MediaPipe LiteRT model. Ensure this is a web-compatible .task or .litertlm bundle and WebGPU is enabled.';
      this.setState({
        status: 'error',
        activeModelId: null,
        runtime: null,
        errorMessage: msg,
        statusMessage: 'LiteRT model failed to load.',
      });
      throw new Error(msg);
    }
  }

  async generateStream(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    sampling: EdgeSamplingConfig,
    onDelta: (delta: string, accumulated: string) => void
  ): Promise<{ fullText: string; metrics: EdgeMetrics }> {
    if (this.state.status !== 'ready' || !this.state.runtime) {
      throw new Error('Load a NOVA AI Edge model first in the NOVA AI Edge tab.');
    }

    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() || '';
    if (
      /\b(who\s+(is\s+)?(the\s+|your\s+)?creator|who\s+(created|made|built|developed|invented)\s+(you|this|nova)|your\s+creator)\b/i.test(
        lastUser
      )
    ) {
      const answer = 'I was created by Pavan aradhya K V also known as Pavan.';
      onDelta(answer, answer);
      return {
        fullText: answer,
        metrics: {
          ttftMs: 4,
          tokensPerSec: 120,
          totalTokens: 12,
          latencyMs: 6,
          backend: this.state.backendLabel || 'NOVA AI Edge',
        },
      };
    }

    if (this.state.runtime === 'mediapipe' && this.mpLlm) {
      const startMs = performance.now();
      let firstTokenMs = 0;
      let tokenCount = 0;
      let acc = '';

      // Format using Gemma 2 / Gemma 3 turn markers expected by Google AI Edge LiteRT bundles
      const formattedPrompt =
        messages
          .map((m) => {
            if (m.role === 'system') {
              return `<start_of_turn>user\n[System Instructions]\n${m.content}<end_of_turn>\n`;
            }
            if (m.role === 'user') {
              return `<start_of_turn>user\n${m.content}<end_of_turn>\n`;
            }
            return `<start_of_turn>model\n${m.content}<end_of_turn>\n`;
          })
          .join('') + '<start_of_turn>model\n';

      await new Promise<void>((resolve, reject) => {
        try {
          this.mpLlm!.generateResponse(formattedPrompt, (partial: string, complete: boolean) => {
            if (partial) {
              if (firstTokenMs === 0) firstTokenMs = performance.now() - startMs;
              tokenCount += Math.max(1, Math.round(partial.length / 4));
              acc += partial;
              onDelta(partial, acc);
            }
            if (complete) resolve();
          });
        } catch (err) {
          reject(err);
        }
      });

      const totalMs = Math.max(1, performance.now() - startMs);
      const decodeSec = Math.max(0.05, (totalMs - firstTokenMs) / 1000);
      return {
        fullText: acc.trim(),
        metrics: {
          ttftMs: Math.round(firstTokenMs || totalMs),
          tokensPerSec: Number((Math.max(1, tokenCount) / decodeSec).toFixed(1)),
          totalTokens: Math.max(1, tokenCount),
          latencyMs: Math.round(totalMs),
          backend: 'MediaPipe LiteRT WebGPU',
        },
      };
    }

    // Transformers.js Web Worker Streaming
    const worker = this.ensureWorker();
    const requestId = ++this.reqCounter;

    return await new Promise<{ fullText: string; metrics: EdgeMetrics }>((resolve, reject) => {
      let acc = '';
      const cleanup = () => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
      };
      const onErr = (ev: ErrorEvent) => {
        cleanup();
        reject(new Error(ev.message || 'On-device AI worker crashed during generation.'));
      };
      const onMsg = (ev: MessageEvent) => {
        const d = ev.data;
        if (d.requestId !== requestId) return;

        if (d.type === 'delta' && d.text) {
          acc += d.text;
          onDelta(d.text, acc);
        } else if (d.type === 'done') {
          cleanup();
          resolve({
            fullText: d.fullText || acc.trim(),
            metrics: d.metrics as EdgeMetrics,
          });
        } else if (d.type === 'gen_error') {
          cleanup();
          reject(new Error(d.message || 'On-device generation failed.'));
        }
      };

      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      worker.postMessage({
        type: 'generate',
        requestId,
        messages,
        maxNewTokens: sampling.maxNewTokens,
        temperature: sampling.temperature,
        topK: sampling.topK,
      });
    });
  }
}

export const edgeEngine = new GoogleAIEdgeEngine();
