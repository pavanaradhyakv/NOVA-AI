import type { AttachmentAnalysis, AttachmentItem } from '../types';

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function describeColor(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2 / 255;
  const d = max - min;
  if (d < 18) {
    if (l < 0.16) return 'deep obsidian';
    if (l < 0.35) return 'charcoal slate';
    if (l < 0.65) return 'neutral gray';
    if (l < 0.86) return 'soft silver';
    return 'crisp white';
  }
  let hue = 0;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  if (hue < 18 || hue >= 340) return l < 0.35 ? 'deep crimson' : 'warm red';
  if (hue < 45) return l < 0.4 ? 'rust brown' : 'amber orange';
  if (hue < 70) return 'golden yellow';
  if (hue < 155) return l < 0.35 ? 'forest green' : 'emerald green';
  if (hue < 200) return 'teal cyan';
  if (hue < 250) return l < 0.35 ? 'midnight blue' : 'sky cobalt';
  if (hue < 295) return l < 0.35 ? 'deep indigo' : 'cosmic violet';
  return 'magenta rose';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function analyzeCanvasPixels(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const data = ctx.getImageData(0, 0, w, h).data;
  const totalPixels = w * h;
  let lumSum = 0;
  let lumSqSum = 0;
  let satSum = 0;
  let edgeSum = 0;
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      lumSum += lum;
      lumSqSum += lum * lum;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      satSum += max === 0 ? 0 : (max - min) / max;

      if (x > 0) {
        const pIdx = idx - 4;
        const pLum = (0.2126 * data[pIdx] + 0.7152 * data[pIdx + 1] + 0.0722 * data[pIdx + 2]) / 255;
        edgeSum += Math.abs(lum - pLum);
      }

      const key = `${r >> 5},${g >> 5},${b >> 5}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count++;
        existing.r += r;
        existing.g += g;
        existing.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
    }
  }

  const avgLum = lumSum / totalPixels;
  const contrast = Math.sqrt(Math.max(0, lumSqSum / totalPixels - avgLum * avgLum));
  const avgSat = satSum / totalPixels;
  const edgeDensity = edgeSum / totalPixels;

  const topBuckets = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((b) => {
      const r = b.r / b.count;
      const g = b.g / b.count;
      const bl = b.b / b.count;
      return {
        hex: rgbToHex(r, g, bl),
        name: describeColor(r, g, bl),
        pct: Math.round((b.count / totalPixels) * 100),
      };
    });

  return { avgLum, contrast, avgSat, edgeDensity, topBuckets };
}

export async function analyzeImageFile(file: File): Promise<AttachmentItem> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = Math.max(1, Math.round(bitmap.width * scale));
  previewCanvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const pCtx = previewCanvas.getContext('2d')!;
  pCtx.drawImage(bitmap, 0, 0, previewCanvas.width, previewCanvas.height);
  const previewUrl = previewCanvas.toDataURL('image/jpeg', 0.82);

  // Sample onto small analysis canvas for fast local pixel telemetry
  const aCanvas = document.createElement('canvas');
  aCanvas.width = 96;
  aCanvas.height = Math.max(1, Math.round((bitmap.height / bitmap.width) * 96));
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.drawImage(bitmap, 0, 0, aCanvas.width, aCanvas.height);
  const stats = analyzeCanvasPixels(aCtx, aCanvas.width, aCanvas.height);

  const orient =
    bitmap.width > bitmap.height * 1.1
      ? 'Landscape'
      : bitmap.height > bitmap.width * 1.1
        ? 'Portrait'
        : 'Square';
  const lighting =
    stats.avgLum < 0.25
      ? 'Dark / low-key scene (night sky, space, or shadow-heavy)'
      : stats.avgLum < 0.55
        ? 'Balanced mid-tone lighting'
        : 'Bright / high-key lighting';
  const detail =
    stats.edgeDensity > 0.085
      ? 'High visual detail / sharp texture or text'
      : stats.edgeDensity > 0.04
        ? 'Moderate structure and edges'
        : 'Smooth gradients or clean minimalist framing';

  const colorDesc = stats.topBuckets.map((c) => `${c.name} (${c.hex}, ~${c.pct}%)`).join(', ');
  const analysis: AttachmentAnalysis = {
    summary: `Local visual scan of **${file.name}** (${bitmap.width}×${bitmap.height} px, ${orient}): ${lighting}, ${detail}. Dominant tones: ${colorDesc}.`,
    metrics: [
      { label: 'Resolution', value: `${bitmap.width} × ${bitmap.height}` },
      { label: 'File Size', value: formatBytes(file.size) },
      { label: 'Brightness', value: `${Math.round(stats.avgLum * 100)}%` },
      { label: 'Contrast', value: `${Math.round(stats.contrast * 100)}%` },
    ],
    palette: stats.topBuckets.map((c) => c.hex),
  };

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    kind: 'image',
    sizeBytes: file.size,
    previewUrls: [previewUrl],
    analysis,
  };
}

export async function analyzeVideoFile(file: File): Promise<AttachmentItem> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  const objUrl = URL.createObjectURL(file);
  video.src = objUrl;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Could not decode video'));
  });

  const frames: string[] = [];
  const luminances: number[] = [];
  const count = 4;
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = 96;
  aCanvas.height = Math.max(1, Math.round((video.videoHeight / Math.max(1, video.videoWidth)) * 96));
  const aCtx = aCanvas.getContext('2d')!;

  const pCanvas = document.createElement('canvas');
  const scale = Math.min(1, 640 / Math.max(1, video.videoWidth, video.videoHeight));
  pCanvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  pCanvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const pCtx = pCanvas.getContext('2d')!;

  for (let i = 0; i < count; i++) {
    video.currentTime = Math.min(dur - 0.05, Math.max(0, dur * ((i + 0.5) / count)));
    await new Promise<void>((r) => {
      video.onseeked = () => r();
    });
    pCtx.drawImage(video, 0, 0, pCanvas.width, pCanvas.height);
    frames.push(pCanvas.toDataURL('image/jpeg', 0.78));
    aCtx.drawImage(video, 0, 0, aCanvas.width, aCanvas.height);
    luminances.push(analyzeCanvasPixels(aCtx, aCanvas.width, aCanvas.height).avgLum);
  }
  URL.revokeObjectURL(objUrl);

  const avgLum = luminances.reduce((a, b) => a + b, 0) / luminances.length;
  const delta = Math.max(...luminances) - Math.min(...luminances);
  const dynamics = delta > 0.15 ? 'Dynamic lighting / noticeable scene changes across frames' : 'Steady lighting across sampled frames';

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    kind: 'video',
    sizeBytes: file.size,
    previewUrls: frames,
    analysis: {
      summary: `Extracted ${frames.length} keyframes from **${file.name}** (${video.videoWidth}×${video.videoHeight}, ${dur.toFixed(1)}s). ${dynamics}.`,
      metrics: [
        { label: 'Duration', value: `${dur.toFixed(1)} s` },
        { label: 'Resolution', value: `${video.videoWidth} × ${video.videoHeight}` },
        { label: 'Avg Brightness', value: `${Math.round(avgLum * 100)}%` },
        { label: 'File Size', value: formatBytes(file.size) },
      ],
    },
  };
}

export async function analyzeTextOrCodeFile(file: File): Promise<AttachmentItem> {
  const raw = (await file.text()).slice(0, 40000);
  const lines = raw.split(/\r?\n/);
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
  const ext = (file.name.split('.').pop() || 'txt').toLowerCase();

  const highlights: string[] = [];
  const fnMatches = [...raw.matchAll(/(?:function\s+([a-zA-Z0-9_$]+)|def\s+([a-zA-Z0-9_]+)|class\s+([a-zA-Z0-9_]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\()/g)]
    .map((m) => m[1] || m[2] || m[3] || m[4])
    .filter(Boolean);
  if (fnMatches.length) {
    highlights.push(`Symbols detected (${fnMatches.length}): ${fnMatches.slice(0, 8).join(', ')}${fnMatches.length > 8 ? '…' : ''}`);
  }

  if (ext === 'json') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        highlights.push(`Valid JSON array with ${parsed.length} items.`);
      } else if (parsed && typeof parsed === 'object') {
        const keys = Object.keys(parsed);
        highlights.push(`Valid JSON object with ${keys.length} top-level keys: ${keys.slice(0, 8).join(', ')}`);
      }
    } catch (e) {
      highlights.push(`JSON syntax warning: ${(e as Error).message}`);
    }
  } else if (ext === 'csv') {
    const header = lines[0]?.split(',').map((s) => s.trim()).filter(Boolean) || [];
    highlights.push(`CSV dataset with ${Math.max(0, lines.length - 1)} data rows and ${header.length} columns (${header.slice(0, 6).join(', ')}).`);
  }

  const todos = (raw.match(/\b(TODO|FIXME|HACK|BUG)\b/g) || []).length;
  if (todos > 0) highlights.push(`Found ${todos} TODO/FIXME marker(s).`);
  if (/\beval\s*\(/.test(raw)) highlights.push('Security note: uses eval() — replace with a safe parser.');

  const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.slice(0, 110) || '(empty file)';

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    kind: 'text',
    sizeBytes: file.size,
    textContent: raw,
    analysis: {
      summary: `Analyzed **${file.name}** (.${ext}, ${lines.length} lines, ${words} words). Opening line: \`${firstNonEmpty}\``,
      metrics: [
        { label: 'Lines', value: String(lines.length) },
        { label: 'Words', value: String(words) },
        { label: 'Format', value: `.${ext}` },
        { label: 'Size', value: formatBytes(file.size) },
      ],
      codeHighlights: highlights,
    },
  };
}
