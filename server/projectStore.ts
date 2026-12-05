import fs from 'node:fs';
import path from 'node:path';

export interface StoredProject {
  id: string;
  name: string;
  language: string;
  framework: string;
  architecture: string;
  fixedErrors: string[];
  notes: string[];
  updatedAt: number;
  createdAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'projects.json');

// Path confinement assertion
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid project store path boundary.');
}

function ensureStore(): StoredProject[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const starter: StoredProject[] = [
        {
          id: 'proj-default',
          name: 'Cosmos Space Touch',
          language: '',
          framework: 'Multi-Domain',
          architecture: 'Single Final Output intelligent workspace for coding, engineering, math, and space.',
          fixedErrors: [],
          notes: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];
      fs.writeFileSync(STORE_PATH, JSON.stringify(starter, null, 2), 'utf8');
      return starter;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let migrated = false;
    const list = (parsed as StoredProject[]).map((p) => {
      if (p.id === 'proj-default' && p.name === 'General Assistant') {
        migrated = true;
        return {
          ...p,
          name: 'Cosmos Space Touch',
          language: p.language === 'Python' ? '' : p.language,
          framework: p.framework === 'General / Multi-Domain' ? 'Multi-Domain' : p.framework,
          updatedAt: Date.now(),
        };
      }
      return p;
    });
    if (migrated) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(list, null, 2), 'utf8');
    }
    return list;
  } catch {
    return [];
  }
}

function saveAll(projects: StoredProject[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(projects.slice(0, 100), null, 2), 'utf8');
}

export function listProjects(): StoredProject[] {
  return ensureStore().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function createProject(input: Partial<StoredProject>): StoredProject {
  const all = ensureStore();
  const now = Date.now();
  const project: StoredProject = {
    id: `proj-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(input.name || 'Untitled Project').trim().slice(0, 64) || 'Untitled Project',
    language: String(input.language || 'Python').trim().slice(0, 32),
    framework: String(input.framework || 'Standard').trim().slice(0, 48),
    architecture: String(input.architecture || '').trim().slice(0, 500),
    fixedErrors: Array.isArray(input.fixedErrors) ? input.fixedErrors.map(String).slice(0, 20) : [],
    notes: Array.isArray(input.notes) ? input.notes.map(String).slice(0, 25) : [],
    createdAt: now,
    updatedAt: now,
  };
  saveAll([project, ...all]);
  return project;
}

export function updateProject(id: string, patch: Partial<StoredProject>): StoredProject | null {
  const all = ensureStore();
  const idx = all.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const cur = all[idx];
  const updated: StoredProject = {
    ...cur,
    name: patch.name !== undefined ? String(patch.name).trim().slice(0, 64) || cur.name : cur.name,
    language: patch.language !== undefined ? String(patch.language).trim().slice(0, 32) : cur.language,
    framework: patch.framework !== undefined ? String(patch.framework).trim().slice(0, 48) : cur.framework,
    architecture:
      patch.architecture !== undefined ? String(patch.architecture).trim().slice(0, 500) : cur.architecture,
    fixedErrors: Array.isArray(patch.fixedErrors)
      ? patch.fixedErrors.map((e) => String(e).slice(0, 160)).slice(0, 20)
      : cur.fixedErrors,
    notes: Array.isArray(patch.notes)
      ? patch.notes.map((n) => String(n).slice(0, 200)).slice(0, 25)
      : cur.notes,
    updatedAt: Date.now(),
  };
  all[idx] = updated;
  saveAll(all);
  return updated;
}

export function deleteProject(id: string): boolean {
  const all = ensureStore();
  const next = all.filter((p) => p.id !== id);
  if (next.length === all.length) return false;
  saveAll(next);
  return true;
}
