import type {
  AssistantDomain,
  CodeVerificationResult,
  KnowledgeCategory,
  KnowledgeRecord,
  KnowledgeSource,
  LearningLevel,
  ProjectItem,
  SpeedMode,
} from '../types';

export interface StreamAIParams {
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  domain: AssistantDomain;
  level: LearningLevel;
  speed: SpeedMode;
  isVoice?: boolean;
  projectMemory?: {
    name?: string;
    language?: string;
    framework?: string;
    architecture?: string;
    fixedErrors?: string[];
    notes?: string[];
  };
  attachments?: Array<{
    name: string;
    mimeType: string;
    base64Data?: string;
    extractedText?: string;
  }>;
}

export interface StreamAIResult {
  fullText: string;
  latencyMs: number;
  model: string;
  savedKnowledge?: KnowledgeRecord[];
}

export async function streamAIResponse(
  params: StreamAIParams,
  onDelta: (delta: string, accumulated: string) => void,
  signal?: AbortSignal
): Promise<StreamAIResult> {
  const response = await fetch('/api/ai/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });

  if (!response.ok) {
    let message = `Server returned HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: string; message?: string };
      message = errJson.error || errJson.message || message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let latencyMs = 0;
  let model = 'gemini-4-hydrogen';
  let savedKnowledge: KnowledgeRecord[] = [];

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return;
    const jsonStr = line.slice(5).trim();
    if (!jsonStr) return;

    let parsed: {
      type?: string;
      text?: string;
      message?: string;
      latencyMs?: number;
      model?: string;
      savedKnowledge?: KnowledgeRecord[];
    };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return;
    }

    if (parsed.type === 'delta' && parsed.text) {
      fullText += parsed.text;
      onDelta(parsed.text, fullText);
    } else if (parsed.type === 'done') {
      latencyMs = parsed.latencyMs || 0;
      model = parsed.model || model;
      if (Array.isArray(parsed.savedKnowledge)) {
        savedKnowledge = parsed.savedKnowledge;
      }
    } else if (parsed.type === 'error') {
      throw new Error(parsed.message || 'AI generation failed.');
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const rawLine of lines) {
        processLine(rawLine);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const rawLine of buffer.split('\n')) {
        processLine(rawLine);
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  if (!fullText.trim()) {
    throw new Error('No response text was received. Please try again.');
  }

  return { fullText, latencyMs, model, savedKnowledge };
}

export async function askQuickVoiceAI(
  params: StreamAIParams
): Promise<{ text: string; latencyMs: number; model: string; savedKnowledge?: KnowledgeRecord[] }> {
  const res = await fetch('/api/ai/quick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...params, isVoice: true, speed: 'turbo' }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    text?: string;
    error?: string;
    latencyMs?: number;
    model?: string;
    savedKnowledge?: KnowledgeRecord[];
  };
  if (!res.ok) {
    throw new Error(data.error || `Voice API error (${res.status})`);
  }
  return {
    text: data.text || '',
    latencyMs: data.latencyMs || 0,
    model: data.model || 'gemini-4-hydrogen',
    savedKnowledge: Array.isArray(data.savedKnowledge) ? data.savedKnowledge : [],
  };
}

export async function verifyCodeOnServer(
  code: string,
  language: string
): Promise<CodeVerificationResult> {
  const res = await fetch('/api/ai/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, language }),
  });
  if (!res.ok) {
    throw new Error(`Code verification request failed (${res.status})`);
  }
  return (await res.json()) as CodeVerificationResult;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export interface ServerParsedFile {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'document' | 'code';
  extractedText?: string;
  base64Data?: string;
  summaryNote: string;
}

export async function parseDocumentOnServer(file: File): Promise<ServerParsedFile> {
  const base64Data = await fileToBase64(file);
  const res = await fetch('/api/parse-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      base64Data,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as ServerParsedFile & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Could not parse ${file.name}`);
  }
  return data;
}

export async function fetchProjectsFromServer(): Promise<ProjectItem[]> {
  const res = await fetch('/api/projects');
  if (!res.ok) throw new Error('Could not load projects');
  const data = (await res.json()) as { projects: ProjectItem[] };
  return data.projects || [];
}

export async function createProjectOnServer(
  input: Partial<ProjectItem>
): Promise<ProjectItem> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error('Could not create project');
  const data = (await res.json()) as { project: ProjectItem };
  return data.project;
}

export async function updateProjectOnServer(
  id: string,
  patch: Partial<ProjectItem>
): Promise<ProjectItem> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Could not update project');
  const data = (await res.json()) as { project: ProjectItem };
  return data.project;
}

export async function deleteProjectOnServer(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Could not delete project');
}

export async function fetchKnowledgeFromServer(query = ''): Promise<KnowledgeRecord[]> {
  const url = query.trim()
    ? `/api/knowledge?q=${encodeURIComponent(query.trim())}`
    : '/api/knowledge';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load stored data');
  const data = (await res.json()) as { records?: KnowledgeRecord[] };
  return Array.isArray(data.records) ? data.records : [];
}

export async function saveKnowledgeOnServer(input: {
  title?: string;
  content: string;
  category?: KnowledgeCategory;
  tags?: string[];
  source?: KnowledgeSource;
}): Promise<KnowledgeRecord> {
  const res = await fetch('/api/knowledge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as { record?: KnowledgeRecord; error?: string };
  if (!res.ok || !data.record) {
    throw new Error(data.error || 'Could not save data to vault');
  }
  return data.record;
}

export async function updateKnowledgeOnServer(
  id: string,
  patch: Partial<Pick<KnowledgeRecord, 'title' | 'content' | 'category' | 'tags'>>
): Promise<KnowledgeRecord> {
  const res = await fetch(`/api/knowledge/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as { record?: KnowledgeRecord; error?: string };
  if (!res.ok || !data.record) {
    throw new Error(data.error || 'Could not update stored data');
  }
  return data.record;
}

export async function deleteKnowledgeOnServer(id: string): Promise<void> {
  const res = await fetch(`/api/knowledge/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Could not delete stored data');
}

export async function importKnowledgeOnServer(
  records: Array<{ title?: string; content: string; category?: KnowledgeCategory; tags?: string[] }>
): Promise<KnowledgeRecord[]> {
  const res = await fetch('/api/knowledge/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ records }),
  });
  const data = (await res.json().catch(() => ({}))) as { records?: KnowledgeRecord[]; error?: string };
  if (!res.ok) throw new Error(data.error || 'Could not import data records');
  return Array.isArray(data.records) ? data.records : [];
}

/**
 * Local relevance matcher used by offline NOVA AI Edge mode so stored Data Vault records
 * are returned accurately even without internet connectivity.
 */
export function buildEdgeKnowledgePrompt(query: string, records: KnowledgeRecord[], limit = 6): string {
  if (!records || records.length === 0) return '';
  const qLower = query.toLowerCase();
  const tokens = qLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const ranked = [...records]
    .map((r) => {
      const hay = `${r.title} ${r.tags.join(' ')} ${r.content}`.toLowerCase();
      let score = 0;
      if (qLower.length >= 3 && hay.includes(qLower)) score += 10;
      for (const t of tokens) {
        if (r.title.toLowerCase().includes(t)) score += 4;
        else if (hay.includes(t)) score += 1;
      }
      return { r, score };
    })
    .sort((a, b) => b.score - a.score || b.r.updatedAt - a.r.updatedAt)
    .slice(0, limit)
    .map((x) => x.r);

  if (ranked.length === 0) return '';
  return (
    'STORED USER DATA VAULT (Return these exact stored facts when the user asks):\n' +
    ranked.map((r, i) => `${i + 1}. ${r.title}: ${r.content.slice(0, 600)}`).join('\n')
  );
}
