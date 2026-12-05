import fs from 'node:fs';
import path from 'node:path';

export type KnowledgeCategory = 'personal' | 'notes' | 'document' | 'code' | 'fact' | 'general';
export type KnowledgeSource = 'chat' | 'voice' | 'vault' | 'upload';

export interface KnowledgeRecord {
  id: string;
  title: string;
  content: string;
  category: KnowledgeCategory;
  tags: string[];
  source: KnowledgeSource;
  createdAt: number;
  updatedAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VAULT_PATH = path.resolve(DATA_DIR, 'knowledge-vault.json');

// Strict path confinement check
if (!VAULT_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid knowledge vault path boundary.');
}

const VALID_CATEGORIES = new Set<KnowledgeCategory>([
  'personal',
  'notes',
  'document',
  'code',
  'fact',
  'general',
]);

const VALID_SOURCES = new Set<KnowledgeSource>(['chat', 'voice', 'vault', 'upload']);

const MAX_RECORDS = 500;
const MAX_CONTENT_LEN = 40000;

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am',
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'we', 'our', 'they', 'their',
  'it', 'its', 'this', 'that', 'these', 'those', 'what', 'which', 'who', 'whom',
  'where', 'when', 'why', 'how', 'do', 'does', 'did', 'can', 'could', 'would',
  'should', 'will', 'shall', 'have', 'has', 'had', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'about', 'from', 'by', 'as', 'into', 'tell', 'give', 'show',
  'please', 'nova', 'back', 'stored', 'saved', 'data', 'info', 'information',
  'remember', 'recall', 'earlier', 'before',
]);

function ensureVault(): KnowledgeRecord[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(VAULT_PATH)) {
      fs.writeFileSync(VAULT_PATH, '[]', 'utf8');
      return [];
    }
    const raw = fs.readFileSync(VAULT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KnowledgeRecord[]) : [];
  } catch {
    return [];
  }
}

function saveVault(records: KnowledgeRecord[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const bounded = records.slice(0, MAX_RECORDS);
  fs.writeFileSync(VAULT_PATH, JSON.stringify(bounded, null, 2), 'utf8');
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractTokens(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function sanitizeTags(tags: unknown, fallbackTitle: string): string[] {
  if (Array.isArray(tags)) {
    const cleaned = tags
      .map((t) => String(t).trim().toLowerCase().slice(0, 32))
      .filter(Boolean);
    if (cleaned.length > 0) return Array.from(new Set(cleaned)).slice(0, 10);
  }
  return Array.from(new Set(extractTokens(fallbackTitle))).slice(0, 5);
}

export function listKnowledge(query?: string): KnowledgeRecord[] {
  const all = ensureVault().sort((a, b) => b.updatedAt - a.updatedAt);
  const q = (query || '').trim();
  if (!q) return all;
  return retrieveRelevantKnowledge(q, 100, all);
}

export function saveKnowledgeRecord(input: {
  title?: string;
  content: string;
  category?: KnowledgeCategory;
  tags?: string[];
  source?: KnowledgeSource;
}): KnowledgeRecord {
  const content = String(input.content || '').trim().slice(0, MAX_CONTENT_LEN);
  if (!content) {
    throw new Error('Data content cannot be empty.');
  }

  const rawTitle = String(input.title || '').trim();
  const title = (rawTitle || content.split(/\r?\n/)[0].slice(0, 72) || 'Stored Data').slice(0, 120);
  const category: KnowledgeCategory = VALID_CATEGORIES.has(input.category as KnowledgeCategory)
    ? (input.category as KnowledgeCategory)
    : 'general';
  const source: KnowledgeSource = VALID_SOURCES.has(input.source as KnowledgeSource)
    ? (input.source as KnowledgeSource)
    : 'vault';
  const tags = sanitizeTags(input.tags, title);

  const all = ensureVault();
  const now = Date.now();
  const normTitle = normalizeText(title);
  const normContent = normalizeText(content);

  // Upsert if exact same title (for key-value facts) or exact same content already exists
  const existingIdx = all.findIndex(
    (r) =>
      (normTitle.length >= 3 && normalizeText(r.title) === normTitle) ||
      normalizeText(r.content) === normContent
  );

  if (existingIdx !== -1) {
    const prev = all[existingIdx];
    const updated: KnowledgeRecord = {
      ...prev,
      title,
      content,
      category,
      tags: Array.from(new Set([...prev.tags, ...tags])).slice(0, 10),
      source,
      updatedAt: now,
    };
    all.splice(existingIdx, 1);
    saveVault([updated, ...all]);
    return updated;
  }

  const created: KnowledgeRecord = {
    id: `mem-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    content,
    category,
    tags,
    source,
    createdAt: now,
    updatedAt: now,
  };
  saveVault([created, ...all]);
  return created;
}

export function updateKnowledgeRecord(
  id: string,
  patch: Partial<Pick<KnowledgeRecord, 'title' | 'content' | 'category' | 'tags'>>
): KnowledgeRecord | null {
  const all = ensureVault();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const cur = all[idx];
  const nextTitle =
    patch.title !== undefined
      ? String(patch.title).trim().slice(0, 120) || cur.title
      : cur.title;
  const nextContent =
    patch.content !== undefined
      ? String(patch.content).trim().slice(0, MAX_CONTENT_LEN) || cur.content
      : cur.content;
  const nextCategory =
    patch.category && VALID_CATEGORIES.has(patch.category) ? patch.category : cur.category;
  const nextTags =
    patch.tags !== undefined ? sanitizeTags(patch.tags, nextTitle) : cur.tags;

  const updated: KnowledgeRecord = {
    ...cur,
    title: nextTitle,
    content: nextContent,
    category: nextCategory,
    tags: nextTags,
    updatedAt: Date.now(),
  };
  all[idx] = updated;
  saveVault(all);
  return updated;
}

export function deleteKnowledgeRecord(id: string): boolean {
  const all = ensureVault();
  const next = all.filter((r) => r.id !== id);
  if (next.length === all.length) return false;
  saveVault(next);
  return true;
}

export function clearKnowledgeVault(): void {
  saveVault([]);
}

/**
 * Automatically detects when a user provides data to store/remember in natural chat or voice,
 * saves it persistently to the Data Vault, and returns the saved record(s).
 */
export function maybeAutoStoreFromPrompt(
  prompt: string,
  attachments: Array<{ name: string; extractedText?: string }> = [],
  source: KnowledgeSource = 'chat'
): KnowledgeRecord[] {
  const trimmed = prompt.trim();
  const saved: KnowledgeRecord[] = [];

  // Do not accidentally store pure questions unless they explicitly start with a store command
  const explicitStoreRegex =
    /^(?:please\s+)?(?:remember|store|save|keep|record|memorize|log|note|add to (?:memory|vault|data)|save to (?:memory|vault|data))(?:\s+(?:this|that|the following|my\s+data|data|info|information|note|detail|details))?[\s:,-]+(.+)$/is;

  const explicitMatch = trimmed.match(explicitStoreRegex);
  if (explicitMatch && explicitMatch[1]?.trim()) {
    const body = explicitMatch[1].trim();
    // Skip if user is asking "remember what my X is?"
    if (!/^(?:what|when|where|who|why|how|which|can you|do you)\b/i.test(body)) {
      const kvMatch = body.match(/^([^:=\n]{2,64}?)(?:\s+is\s+|\s*[:=]\s*)(.+)$/is);
      const title = kvMatch ? kvMatch[1].trim().replace(/^that\s+/i, '') : body.slice(0, 64);
      saved.push(
        saveKnowledgeRecord({
          title,
          content: body,
          category: /\bmy\b/i.test(body) ? 'personal' : 'fact',
          source,
        })
      );
    }
  } else if (trimmed && !trimmed.endsWith('?') && !/^(?:what|who|where|when|why|how|tell|give|show|explain|write|create|build|generate|fix|debug|solve|calculate|list|find|search|compare)\b/i.test(trimmed)) {
    // Declarative user data statements like "My roll number is 24EC105", "My WiFi password is ...",
    // "Project deadline: Dec 20", "Here is my data: ..."
    const hereIsDataMatch = trimmed.match(
      /^(?:here\s+is|this\s+is|take|use)\s+(?:my\s+|the\s+)?(?:data|info|information|details|notes|schedule|list|record)[\s:,-]+(.+)$/is
    );
    if (hereIsDataMatch && hereIsDataMatch[1]?.trim()) {
      const body = hereIsDataMatch[1].trim();
      saved.push(
        saveKnowledgeRecord({
          title: body.split(/\r?\n/)[0].slice(0, 72) || 'Provided Data',
          content: body,
          category: 'notes',
          source,
        })
      );
    } else {
      const personalFactMatch = trimmed.match(
        /^(my\s+[a-z0-9][a-z0-9\s/_-]{1,42}?)\s+(?:is|are|was|will be)\s+(.{1,400})$/i
      );
      if (personalFactMatch) {
        const subject = personalFactMatch[1].trim();
        const value = personalFactMatch[2].trim();
        // Exclude transient mood/problem statements like "my code is not working"
        if (!/\b(?:not working|broken|failing|crashing|slow|error|bug|issue|feeling|tired|anxious|sad|happy)\b/i.test(value)) {
          saved.push(
            saveKnowledgeRecord({
              title: subject,
              content: `${subject} is ${value}`,
              category: 'personal',
              source,
            })
          );
        }
      }
    }
  }

  // If user attached text documents and asked to store/save/remember them, persist them too
  const wantsFileStored =
    /\b(?:store|save|remember|keep|memorize|archive|vault)\b/i.test(trimmed) ||
    (trimmed === '' && attachments.length > 0);
  if (wantsFileStored && attachments.length > 0) {
    for (const att of attachments.slice(0, 3)) {
      if (att.extractedText && att.extractedText.trim().length > 0) {
        saved.push(
          saveKnowledgeRecord({
            title: att.name,
            content: att.extractedText.trim().slice(0, MAX_CONTENT_LEN),
            category: 'document',
            tags: [att.name.toLowerCase()],
            source: 'upload',
          })
        );
      }
    }
  }

  return saved;
}

/**
 * Retrieves the most relevant stored records for any user query.
 * Also supports broad recall queries ("what did I save?", "show my stored data", etc.).
 */
export function retrieveRelevantKnowledge(
  query: string,
  limit = 12,
  overrideList?: KnowledgeRecord[]
): KnowledgeRecord[] {
  const all = overrideList ? [...overrideList] : ensureVault();
  if (all.length === 0) return [];

  const qNorm = normalizeText(query);
  const qTokens = extractTokens(query);

  // Broad recall queries should return the newest records directly
  const isBroadRecall =
    /\b(?:all\s+(?:my\s+)?(?:data|saved|stored|memory|notes|records|info)|what\s+(?:did\s+i|have\s+i)\s+(?:save|store|give|tell|provide)|show\s+(?:my\s+)?(?:saved|stored|memory|vault|data)|my\s+stored\s+data|my\s+memory|what\s+do\s+you\s+remember)\b/i.test(
      query
    ) || qTokens.length === 0;

  if (isBroadRecall || all.length <= limit) {
    // Still rank matching items first if query has tokens, then append remaining recent items
    const scoredAll = all
      .map((rec) => ({ rec, score: scoreRecord(rec, qNorm, qTokens) }))
      .sort((a, b) => b.score - a.score || b.rec.updatedAt - a.rec.updatedAt);
    return scoredAll.slice(0, limit).map((x) => x.rec);
  }

  const scored = all
    .map((rec) => ({ rec, score: scoreRecord(rec, qNorm, qTokens) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.rec.updatedAt - a.rec.updatedAt);

  if (scored.length >= limit) {
    return scored.slice(0, limit).map((x) => x.rec);
  }

  // Pad with the most recent records so Nova never misses newly added context
  const pickedIds = new Set(scored.map((x) => x.rec.id));
  const recentFill = all
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((r) => !pickedIds.has(r.id))
    .slice(0, Math.min(4, limit - scored.length));

  return [...scored.map((x) => x.rec), ...recentFill];
}

function scoreRecord(rec: KnowledgeRecord, qNorm: string, qTokens: string[]): number {
  const titleNorm = normalizeText(rec.title);
  const contentNorm = normalizeText(rec.content);
  const tagsNorm = rec.tags.map(normalizeText);

  let score = 0;
  if (qNorm.length >= 3) {
    if (titleNorm.includes(qNorm) || qNorm.includes(titleNorm)) score += 20;
    if (contentNorm.includes(qNorm)) score += 12;
  }

  for (const tok of qTokens) {
    if (titleNorm.includes(tok)) score += 6;
    if (tagsNorm.some((t) => t.includes(tok) || tok.includes(t))) score += 5;
    if (contentNorm.includes(tok)) score += 2;
  }

  return score;
}
