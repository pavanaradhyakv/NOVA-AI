export type EdgeRuntimeKind = 'transformers' | 'mediapipe';

export interface EdgeModelSpec {
  id: string;
  name: string;
  family: string;
  repoOrFormat: string;
  runtime: EdgeRuntimeKind;
  sizeLabel: string;
  params: string;
  dtype: 'q4' | 'q4f16' | 'fp32' | 'int4';
  contextWindow: string;
  bestFor: string;
  recommendedMobile?: boolean;
  requiresLocalFile?: boolean;
}

export interface EdgeSamplingConfig {
  maxNewTokens: number;
  temperature: number;
  topK: number;
}

export interface DeviceCapabilities {
  hasWebGPU: boolean;
  gpuVendor: string;
  gpuArchitecture: string;
  deviceMemoryGb: number | null;
  cpuCores: number;
  hasCacheApi: boolean;
  isAndroid: boolean;
}

export const EDGE_GALLERY_MODELS: EdgeModelSpec[] = [
  {
    id: 'gemma-3-270m',
    name: 'Gemma 3 270M IT',
    family: 'Google Gemma 3 (AI Edge)',
    repoOrFormat: 'onnx-community/gemma-3-270m-it-ONNX',
    runtime: 'transformers',
    sizeLabel: '~210 MB',
    params: '270M',
    dtype: 'q4f16',
    contextWindow: '32K',
    bestFor: 'Fastest Google Gemma on-device responses, Android mobile, instant offline Q&A',
    recommendedMobile: true,
  },
  {
    id: 'qwen-2.5-0.5b',
    name: 'Qwen 2.5 0.5B Instruct',
    family: 'Qwen 2.5 (AI Edge Gallery)',
    repoOrFormat: 'onnx-community/Qwen2.5-0.5B-Instruct',
    runtime: 'transformers',
    sizeLabel: '~360 MB',
    params: '0.5B',
    dtype: 'q4',
    contextWindow: '32K',
    bestFor: 'Strong coding, math, structured instructions, and multi-turn offline chat',
    recommendedMobile: true,
  },
  {
    id: 'smollm2-360m',
    name: 'SmolLM2 360M Instruct',
    family: 'HuggingFace SmolLM2',
    repoOrFormat: 'HuggingFaceTB/SmolLM2-360M-Instruct',
    runtime: 'transformers',
    sizeLabel: '~240 MB',
    params: '360M',
    dtype: 'q4',
    contextWindow: '8K',
    bestFor: 'Ultra-lightweight CPU/WASM fallback and rapid summarization on any device',
    recommendedMobile: true,
  },
  {
    id: 'mediapipe-litert',
    name: 'LiteRT / MediaPipe (.task / .litertlm)',
    family: 'NOVA AI Edge Local Format',
    repoOrFormat: 'Local Gemma 3n E2B / Gemma 3 1B / Gemma 2 2B .task bundle',
    runtime: 'mediapipe',
    sizeLabel: 'Local File',
    params: '1B – 4B',
    dtype: 'int4',
    contextWindow: '4K – 32K',
    bestFor: 'Load any local .task or .litertlm on-device model directly from your Android phone or laptop',
    requiresLocalFile: true,
  },
];

export async function detectDeviceCapabilities(): Promise<DeviceCapabilities> {
  let hasWebGPU = false;
  let gpuVendor = 'CPU / WebAssembly';
  let gpuArchitecture = 'Software Fallback';

  try {
    const nav = navigator as unknown as {
      gpu?: {
        requestAdapter: () => Promise<{
          info?: { vendor?: string; architecture?: string; description?: string };
        } | null>;
      };
      deviceMemory?: number;
    };
    if (nav.gpu) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        hasWebGPU = true;
        gpuVendor = adapter.info?.vendor || adapter.info?.description || 'WebGPU Accelerated';
        gpuArchitecture = adapter.info?.architecture || 'GPU Compute';
      }
    }
  } catch {
    hasWebGPU = false;
  }

  const navMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';

  return {
    hasWebGPU,
    gpuVendor,
    gpuArchitecture,
    deviceMemoryGb: navMem,
    cpuCores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4,
    hasCacheApi: typeof window !== 'undefined' && 'caches' in window,
    isAndroid: /android/.test(ua),
  };
}
