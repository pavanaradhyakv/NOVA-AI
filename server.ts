import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {
  formatGeminiError,
  PRIMARY_MODEL,
  streamGeminiResponse,
  type AssistantDomain,
  type LearningLevel,
  type ProjectMemoryPayload,
  type SpeedMode,
  type UploadedPartPayload,
} from './server/aiEngine.ts';
import { verifyCode } from './server/codeVerifier.ts';
import { parseUploadedFile } from './server/documentParser.ts';
import {
  createProject,
  deleteProject,
  listProjects,
  updateProject,
} from './server/projectStore.ts';
import {
  deleteKnowledgeRecord,
  listKnowledge,
  maybeAutoStoreFromPrompt,
  retrieveRelevantKnowledge,
  saveKnowledgeRecord,
  updateKnowledgeRecord,
  type KnowledgeCategory,
  type KnowledgeSource,
} from './server/knowledgeStore.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Lightweight sliding-window rate limiter per IP
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (buckets.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a few seconds before trying again.',
        code: 'RATE_LIMITED',
      });
      return;
    }
    recent.push(now);
    buckets.set(ip, recent);
    if (buckets.size > 500) {
      for (const [k, v] of buckets.entries()) {
        if (v.every((ts) => now - ts >= windowMs)) buckets.delete(k);
      }
    }
    next();
  };
}

const VALID_DOMAINS = new Set<AssistantDomain>([
  'auto',
  'coding',
  'debugging',
  'engineering',
  'math',
  'project',
  'space',
]);
const VALID_LEVELS = new Set<LearningLevel>(['beginner', 'intermediate', 'advanced']);
const VALID_SPEEDS = new Set<SpeedMode>(['turbo', 'balanced', 'deep']);

function sanitizeAIRequest(body: Record<string, unknown>) {
  const prompt = typeof body.prompt === 'string' ? body.prompt.slice(0, 32000) : '';
  const domain = VALID_DOMAINS.has(body.domain as AssistantDomain)
    ? (body.domain as AssistantDomain)
    : 'auto';
  const level = VALID_LEVELS.has(body.level as LearningLevel)
    ? (body.level as LearningLevel)
    : 'intermediate';
  const speed = VALID_SPEEDS.has(body.speed as SpeedMode)
    ? (body.speed as SpeedMode)
    : 'turbo';
  const isVoice = Boolean(body.isVoice);

  const history: Array<{ role: 'user' | 'assistant'; text: string }> = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is { role: 'user' | 'assistant'; text: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as { role?: unknown }).role === 'user' ||
              (item as { role?: unknown }).role === 'assistant') &&
            typeof (item as { text?: unknown }).text === 'string'
        )
        .slice(-14)
    : [];

  const projectMemory =
    body.projectMemory && typeof body.projectMemory === 'object'
      ? (body.projectMemory as ProjectMemoryPayload)
      : undefined;

  const attachments: UploadedPartPayload[] = Array.isArray(body.attachments)
    ? body.attachments
        .filter(
          (a): a is UploadedPartPayload =>
            Boolean(a) &&
            typeof a === 'object' &&
            typeof (a as { name?: unknown }).name === 'string' &&
            typeof (a as { mimeType?: unknown }).mimeType === 'string'
        )
        .slice(0, 5)
    : [];

  return { prompt, history, domain, level, speed, isVoice, projectMemory, attachments };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '14mb' }));

  // Minimal safe metadata logger for API calls
  app.use('/api', (req, res, next) => {
    const t0 = Date.now();
    res.on('finish', () => {
      console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - t0}ms)`);
    });
    next();
  });

  const aiLimiter = createRateLimiter(45, 60_000);
  const projectLimiter = createRateLimiter(120, 60_000);

  // Health Check
  app.get('/api/health', (_req, res) => {
    const configured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      model: PRIMARY_MODEL,
      aiConfigured: configured,
      sandbox: 'node-vm-isolated',
      timestamp: Date.now(),
    });
  });

  // Streaming Single Final Output AI Endpoint (SSE)
  app.post('/api/ai/stream', aiLimiter, async (req, res) => {
    const payload = sanitizeAIRequest((req.body || {}) as Record<string, unknown>);
    if (!payload.prompt.trim() && payload.attachments.length === 0) {
      res.status(400).json({ error: 'Please provide a prompt or attach a file.', code: 'EMPTY_INPUT' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(': connected\n\n');

    const startTime = Date.now();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const savedRecords = maybeAutoStoreFromPrompt(payload.prompt, payload.attachments, 'chat');
      const matchedVault = retrieveRelevantKnowledge(payload.prompt, 12);
      const { model } = await streamGeminiResponse(
        {
          ...payload,
          knowledgeContext: matchedVault.map((r) => ({
            title: r.title,
            content: r.content,
            category: r.category,
          })),
          newlySavedKnowledge: savedRecords.map((r) => ({
            title: r.title,
            content: r.content,
            category: r.category,
          })),
        },
        (delta) => {
          if (!clientClosed && !res.writableEnded) {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: delta })}\n\n`);
          }
        }
      );

      if (!clientClosed && !res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: 'done',
            model,
            latencyMs: Date.now() - startTime,
            savedKnowledge: savedRecords,
          })}\n\n`
        );
        res.end();
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (!clientClosed && !res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            code: formatted.code,
            message: formatted.message,
          })}\n\n`
        );
        res.end();
      }
    }
  });

  // Fast JSON Endpoint for Live Voice Conversation
  app.post('/api/ai/quick', aiLimiter, async (req, res) => {
    const payload = sanitizeAIRequest((req.body || {}) as Record<string, unknown>);
    if (!payload.prompt.trim()) {
      res.status(400).json({ error: 'Empty voice prompt.', code: 'EMPTY_INPUT' });
      return;
    }
    const startTime = Date.now();
    try {
      const savedRecords = maybeAutoStoreFromPrompt(payload.prompt, [], 'voice');
      const matchedVault = retrieveRelevantKnowledge(payload.prompt, 10);
      let full = '';
      const { model } = await streamGeminiResponse(
        {
          ...payload,
          isVoice: true,
          speed: 'turbo',
          knowledgeContext: matchedVault.map((r) => ({
            title: r.title,
            content: r.content,
            category: r.category,
          })),
          newlySavedKnowledge: savedRecords.map((r) => ({
            title: r.title,
            content: r.content,
            category: r.category,
          })),
        },
        (chunk) => {
          full += chunk;
        }
      );
      res.json({
        text: full.trim(),
        model,
        latencyMs: Date.now() - startTime,
        savedKnowledge: savedRecords,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Code Verification & Isolated Sandbox Execution
  app.post('/api/ai/verify', aiLimiter, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const code = typeof body.code === 'string' ? body.code.slice(0, 60000) : '';
    const language = typeof body.language === 'string' ? body.language.slice(0, 32) : 'javascript';
    const result = verifyCode(code, language);
    res.json(result);
  });

  // Multimodal File & Document Parser (Images, PDF, DOCX, PPTX, CSV, Code)
  app.post('/api/parse-document', aiLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name : 'file';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'application/octet-stream';
      const base64Data = typeof body.base64Data === 'string' ? body.base64Data : '';
      if (!base64Data) {
        res.status(400).json({ error: 'Missing file payload.' });
        return;
      }
      const parsed = await parseUploadedFile(name, mimeType, base64Data);
      res.json(parsed);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to parse uploaded document.',
      });
    }
  });

  // Project Workspace & Persistent Project Memory Endpoints
  app.get('/api/projects', projectLimiter, (_req, res) => {
    res.json({ projects: listProjects() });
  });

  app.get('/api/projects/backup', projectLimiter, (_req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="nova-projects-backup.json"');
    res.json({ exportedAt: new Date().toISOString(), projects: listProjects() });
  });

  app.post('/api/projects', projectLimiter, (req, res) => {
    const created = createProject((req.body || {}) as Record<string, unknown>);
    res.status(201).json({ project: created });
  });

  app.put('/api/projects/:id', projectLimiter, (req, res) => {
    const updated = updateProject(req.params.id, (req.body || {}) as Record<string, unknown>);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  });

  app.delete('/api/projects/:id', projectLimiter, (req, res) => {
    const deleted = deleteProject(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Persistent Data Vault (Store & Recall Any User-Provided Data)
  app.get('/api/knowledge', projectLimiter, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ records: listKnowledge(q) });
  });

  app.get('/api/knowledge/export', projectLimiter, (_req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="nova-knowledge-vault.json"');
    res.json({ exportedAt: new Date().toISOString(), records: listKnowledge() });
  });

  app.post('/api/knowledge', projectLimiter, (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const record = saveKnowledgeRecord({
        title: typeof body.title === 'string' ? body.title : undefined,
        content: typeof body.content === 'string' ? body.content : '',
        category: typeof body.category === 'string' ? (body.category as KnowledgeCategory) : 'general',
        tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
        source: typeof body.source === 'string' ? (body.source as KnowledgeSource) : 'vault',
      });
      res.status(201).json({ record });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save data record.',
      });
    }
  });

  app.post('/api/knowledge/import', projectLimiter, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawList = Array.isArray(body.records) ? body.records : [];
    const imported = [];
    for (const item of rawList.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const content = typeof obj.content === 'string' ? obj.content.trim() : '';
      if (!content) continue;
      imported.push(
        saveKnowledgeRecord({
          title: typeof obj.title === 'string' ? obj.title : undefined,
          content,
          category: typeof obj.category === 'string' ? (obj.category as KnowledgeCategory) : 'general',
          tags: Array.isArray(obj.tags) ? obj.tags.map(String) : undefined,
          source: 'vault',
        })
      );
    }
    res.status(201).json({ count: imported.length, records: listKnowledge() });
  });

  app.put('/api/knowledge/:id', projectLimiter, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = updateKnowledgeRecord(req.params.id, {
      title: typeof body.title === 'string' ? body.title : undefined,
      content: typeof body.content === 'string' ? body.content : undefined,
      category: typeof body.category === 'string' ? (body.category as KnowledgeCategory) : undefined,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Stored data record not found.' });
      return;
    }
    res.json({ record: updated });
  });

  app.delete('/api/knowledge/:id', projectLimiter, (req, res) => {
    const ok = deleteKnowledgeRecord(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Stored data record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Export Complete Android Studio Project (.zip) including synced offline dist/ bundle
  app.get('/api/android/export-zip', projectLimiter, async (_req, res) => {
    try {
      const rootDir = process.cwd();
      const androidDir = path.resolve(rootDir, 'android');
      const distDir = path.resolve(rootDir, 'dist');

      if (!fs.existsSync(androidDir)) {
        res.status(404).json({ error: 'Android project folder not found.' });
        return;
      }

      const zip = new JSZip();
      const SKIP_DIRS = new Set(['build', '.gradle', '.idea', '.cxx', 'captures', 'node_modules', '.github']);
      const SKIP_FILES = new Set(['local.properties', 'keystore.properties', '.DS_Store', 'Thumbs.db']);
      const SKIP_EXTS = ['.jks', '.keystore', '.p12', '.zip'];
      const MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024; // Keep every file well below GitHub's 25MB limit

      const addDirToZip = (sourceDir: string, zipPrefix: string, skipAssetsWww = false) => {
        const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(sourceDir, entry.name);
          const relZipPath = `${zipPrefix}/${entry.name}`;
          if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name)) continue;
            if (skipAssetsWww && relZipPath.endsWith('/app/src/main/assets/www')) continue;
            addDirToZip(fullPath, relZipPath, skipAssetsWww);
          } else if (entry.isFile()) {
            const lower = entry.name.toLowerCase();
            if (SKIP_FILES.has(entry.name)) continue;
            if (SKIP_EXTS.some((ext) => lower.endsWith(ext))) continue;
            const stat = fs.statSync(fullPath);
            if (lower.endsWith('.wasm') && stat.size > MAX_SINGLE_FILE_BYTES) continue;
            zip.file(relZipPath, fs.readFileSync(fullPath));
          }
        }
      };

      const hasFreshDist = fs.existsSync(path.join(distDir, 'index.html'));
      addDirToZip(androidDir, 'NovaCosmosAndroid', hasFreshDist);
      if (hasFreshDist) {
        addDirToZip(distDir, 'NovaCosmosAndroid/app/src/main/assets/www', false);
      }

      const archive = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="nova-cosmos-android-project.zip"');
      res.setHeader('Content-Length', String(archive.length));
      res.send(archive);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to package Android Studio project.',
      });
    }
  });

  // Mount Vite Dev Middleware or Production Static Bundle
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  // Global Express Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    if (!res.headersSent) {
      res.status(500).json({ error: message, code: 'SERVER_ERROR' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nova Full-Stack AI Server listening on http://0.0.0.0:${PORT} (${isProd ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nova server:', err);
  process.exit(1);
});
