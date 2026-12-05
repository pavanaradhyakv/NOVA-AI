import { env, pipeline, TextStreamer, type TextGenerationPipeline } from '@huggingface/transformers';

// Always fetch public ONNX weights from Hugging Face Hub and cache locally in Browser Cache API
env.allowLocalModels = false;
env.useBrowserCache = true;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = self.crossOriginIsolated
    ? Math.min(4, navigator.hardwareConcurrency || 2)
    : 1;
}

let generator: TextGenerationPipeline | null = null;
let loadedModelId = '';
let activeDevice: 'webgpu' | 'wasm' = 'wasm';
let currentRequestId = 0;

interface LoadMsg {
  type: 'load';
  modelId: string;
  dtype: string;
  preferWebGPU: boolean;
}

interface GenerateMsg {
  type: 'generate';
  requestId: number;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  maxNewTokens: number;
  temperature: number;
  topK: number;
}

interface UnloadMsg {
  type: 'unload';
}

type WorkerInMessage = LoadMsg | GenerateMsg | UnloadMsg;

async function hasWorkingWebGPU(): Promise<boolean> {
  try {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    if (!gpu) return false;
    const adapter = await gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

self.addEventListener('message', async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;

  if (msg.type === 'unload') {
    if (generator) {
      try {
        await (generator as unknown as { dispose?: () => Promise<void> }).dispose?.();
      } catch {
        // ignore dispose errors
      }
      generator = null;
      loadedModelId = '';
    }
    self.postMessage({ type: 'unloaded' });
    return;
  }

  if (msg.type === 'load') {
    try {
      if (generator && loadedModelId === msg.modelId) {
        self.postMessage({
          type: 'ready',
          modelId: loadedModelId,
          device: activeDevice,
        });
        return;
      }

      if (generator) {
        try {
          await (generator as unknown as { dispose?: () => Promise<void> }).dispose?.();
        } catch {
          // ignore
        }
        generator = null;
      }

      const gpuOk = msg.preferWebGPU ? await hasWorkingWebGPU() : false;
      activeDevice = gpuOk ? 'webgpu' : 'wasm';
      const effectiveDtype = activeDevice === 'webgpu' ? msg.dtype : 'q4';

      self.postMessage({
        type: 'status',
        message: `Initializing ${msg.modelId} on ${activeDevice.toUpperCase()}…`,
      });

      const progressCallback = (info: {
        status?: string;
        file?: string;
        progress?: number;
        loaded?: number;
        total?: number;
      }) => {
        self.postMessage({
          type: 'progress',
          status: info.status || 'loading',
          file: info.file || '',
          progress: typeof info.progress === 'number' ? Math.round(info.progress) : undefined,
          loaded: info.loaded,
          total: info.total,
        });
      };

      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        generator = (await (pipeline as any)('text-generation', msg.modelId, {
          device: activeDevice,
          dtype: effectiveDtype,
          progress_callback: progressCallback,
        })) as TextGenerationPipeline;
      } catch (gpuErr) {
        if (activeDevice === 'webgpu') {
          activeDevice = 'wasm';
          self.postMessage({
            type: 'status',
            message: 'WebGPU unavailable for this model — switching automatically to WASM CPU…',
          });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          generator = (await (pipeline as any)('text-generation', msg.modelId, {
            device: 'wasm',
            dtype: 'q4',
            progress_callback: progressCallback,
          })) as TextGenerationPipeline;
        } else {
          throw gpuErr;
        }
      }

      loadedModelId = msg.modelId;
      self.postMessage({
        type: 'ready',
        modelId: loadedModelId,
        device: activeDevice,
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load on-device model.',
      });
    }
    return;
  }

  if (msg.type === 'generate') {
    currentRequestId = msg.requestId;
    if (!generator) {
      self.postMessage({
        type: 'gen_error',
        requestId: msg.requestId,
        message: 'No on-device AI Edge model is loaded yet.',
      });
      return;
    }

    const startMs = performance.now();
    let firstTokenMs = 0;
    let tokenCount = 0;
    let fullText = '';

    try {
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (piece: string) => {
          if (currentRequestId !== msg.requestId) return;
          if (!piece) return;
          if (firstTokenMs === 0) {
            firstTokenMs = performance.now() - startMs;
          }
          tokenCount += Math.max(1, Math.round(piece.length / 4));
          fullText += piece;
          self.postMessage({
            type: 'delta',
            requestId: msg.requestId,
            text: piece,
          });
        },
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const output = await (generator as any)(msg.messages, {
        max_new_tokens: Math.max(32, Math.min(1024, msg.maxNewTokens || 384)),
        temperature: Math.max(0.05, Math.min(1.5, msg.temperature ?? 0.6)),
        top_k: Math.max(1, Math.min(100, msg.topK ?? 40)),
        do_sample: (msg.temperature ?? 0.6) > 0.1,
        streamer,
      });

      const totalMs = Math.max(1, performance.now() - startMs);

      if (!fullText.trim() && Array.isArray(output)) {
        const last = output[0]?.generated_text;
        if (Array.isArray(last)) {
          fullText = String(last[last.length - 1]?.content || '');
        } else if (typeof last === 'string') {
          fullText = last;
        }
      }

      const decodeSec = Math.max(0.05, (totalMs - firstTokenMs) / 1000);
      const tokensPerSec = Number((Math.max(1, tokenCount) / decodeSec).toFixed(1));

      self.postMessage({
        type: 'done',
        requestId: msg.requestId,
        fullText: fullText.trim(),
        metrics: {
          ttftMs: Math.round(firstTokenMs || totalMs),
          tokensPerSec,
          totalTokens: Math.max(1, tokenCount),
          latencyMs: Math.round(totalMs),
          backend: `On-Device ${activeDevice.toUpperCase()}`,
        },
      });
    } catch (err) {
      self.postMessage({
        type: 'gen_error',
        requestId: msg.requestId,
        message: err instanceof Error ? err.message : 'On-device inference failed.',
      });
    }
  }
});
