import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Feather,
  Image as ImageIcon,
  Layers,
  Palette,
  PenTool,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { NOVA_LOGO } from '../data/novaLogo';

type StudioTab = 'photo' | 'logo' | 'signature' | 'tattoo';

type PhotoFilterId =
  | 'original'
  | 'cartoon'
  | 'anime'
  | 'yearbook'
  | 'neon'
  | 'sketch'
  | 'noir'
  | 'sunset';

const PHOTO_FILTERS: Array<{ id: PhotoFilterId; label: string; desc: string }> = [
  { id: 'original', label: 'Original', desc: 'Unfiltered source photo' },
  { id: 'cartoon', label: 'Cartoon', desc: 'Cel-shaded poster colors + bold ink outlines' },
  { id: 'anime', label: 'Anime', desc: 'Vibrant pastel glow + crisp dark contours' },
  { id: 'yearbook', label: 'Yearbook', desc: 'Warm 90s studio portrait tone + soft vignette' },
  { id: 'neon', label: 'Cosmic Neon', desc: 'Electric cyan-violet bioluminescent grade' },
  { id: 'sketch', label: 'Pencil Sketch', desc: 'Graphite line drawing on warm paper' },
  { id: 'noir', label: 'Noir', desc: 'High-contrast monochrome film stock' },
  { id: 'sunset', label: 'Golden Hour', desc: 'Warm amber highlights + deep slate shadows' },
];

type LogoStyleId = 'shield' | 'wing' | 'orbit' | 'crest' | 'hex';

const LOGO_THEMES = [
  { id: 'obsidian', label: 'Obsidian', bg: '#ffffff', fg: '#0f172a', accent: '#334155' },
  { id: 'gold', label: 'Gold Luxe', bg: '#ffffff', fg: '#9a6b24', accent: '#c58f36' },
  { id: 'cobalt', label: 'Cobalt Tech', bg: '#0b1020', fg: '#f8fafc', accent: '#5b6bff' },
  { id: 'emerald', label: 'Emerald', bg: '#071a17', fg: '#ecfdf5', accent: '#10b981' },
  { id: 'crimson', label: 'Crimson', bg: '#16090c', fg: '#fff1f2', accent: '#f43f5e' },
] as const;

type SignatureStyleId = 'executive' | 'editorial' | 'monogram' | 'minimal';

const SIGNATURE_INKS = [
  { id: 'black', label: 'Obsidian Ink', color: '#0f172a', bg: '#ffffff' },
  { id: 'navy', label: 'Royal Navy', color: '#1e3a8a', bg: '#ffffff' },
  { id: 'gold', label: 'Foil Gold', color: '#b47b1e', bg: '#0c111f' },
  { id: 'silver', label: 'Silver Ink', color: '#f8fafc', bg: '#0b101d' },
] as const;

type TattooStyleId = 'raven' | 'lunar' | 'compass' | 'sacred' | 'peaks';

const TATTOO_DESIGNS: Array<{ id: TattooStyleId; label: string; desc: string }> = [
  { id: 'raven', label: 'Raven & Blade', desc: 'Fine-line perched raven and dagger motif' },
  { id: 'lunar', label: 'Lunar Phases', desc: 'Minimalist vertical moon cycle with stardust' },
  { id: 'compass', label: 'Solar Compass', desc: 'Astronomical rose with cardinal needles' },
  { id: 'sacred', label: 'Sacred Orbit', desc: 'Interlocking planetary rings and geometry' },
  { id: 'peaks', label: 'Alpine Stars', desc: 'Mountain ridge beneath twin constellations' },
];

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyCanvasFilter(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  filter: PhotoFilterId
) {
  const maxDim = 760;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 512) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 512) * scale));
  ctx.canvas.width = w;
  ctx.canvas.height = h;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  if (filter === 'original') return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const src = new Uint8ClampedArray(data);

  // Compute fast grayscale luminance array for edge-based filters
  const needsEdges = filter === 'cartoon' || filter === 'anime' || filter === 'sketch';
  const lum = needsEdges ? new Float32Array(w * h) : null;
  if (lum) {
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      lum[p] = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r = src[idx];
      let g = src[idx + 1];
      let b = src[idx + 2];

      let edge = 0;
      if (lum && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const tl = lum[(y - 1) * w + (x - 1)];
        const tc = lum[(y - 1) * w + x];
        const tr = lum[(y - 1) * w + (x + 1)];
        const ml = lum[y * w + (x - 1)];
        const mr = lum[y * w + (x + 1)];
        const bl = lum[(y + 1) * w + (x - 1)];
        const bc = lum[(y + 1) * w + x];
        const br = lum[(y + 1) * w + (x + 1)];
        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        edge = Math.sqrt(gx * gx + gy * gy);
      }

      if (filter === 'cartoon') {
        // Posterize + saturation boost + dark ink outlines
        const levels = 6;
        const step = 255 / (levels - 1);
        const avg = (r + g + b) / 3;
        r = clamp(avg + (r - avg) * 1.35);
        g = clamp(avg + (g - avg) * 1.35);
        b = clamp(avg + (b - avg) * 1.35);
        r = Math.round(r / step) * step;
        g = Math.round(g / step) * step;
        b = Math.round(b / step) * step;
        if (edge > 105) {
          r = 22;
          g = 24;
          b = 34;
        }
      } else if (filter === 'anime') {
        // Bright pastel pop + subtle sakura highlight + fine dark lines
        const avg = (r + g + b) / 3;
        r = clamp((avg + (r - avg) * 1.48) * 1.08 + 12);
        g = clamp((avg + (g - avg) * 1.38) * 1.05 + 8);
        b = clamp((avg + (b - avg) * 1.42) * 1.1 + 14);
        const step = 255 / 9;
        r = Math.round(r / step) * step;
        g = Math.round(g / step) * step;
        b = Math.round(b / step) * step;
        if (edge > 125) {
          r *= 0.25;
          g *= 0.22;
          b *= 0.35;
        }
      } else if (filter === 'yearbook') {
        // Warm 90s studio color cast + lifted blacks + soft vignette
        const nr = r * 0.96 + g * 0.14 + 14;
        const ng = r * 0.08 + g * 0.92 + b * 0.06 + 8;
        const nb = b * 0.84 + r * 0.05 + 12;
        const dx = (x / w - 0.5) * 2;
        const dy = (y / h - 0.5) * 2;
        const vig = Math.max(0.55, 1 - (dx * dx + dy * dy) * 0.28);
        const grain = (((x * 37 + y * 17) % 13) - 6) * 1.3;
        r = clamp(nr * vig + grain);
        g = clamp(ng * vig + grain);
        b = clamp(nb * vig + grain);
      } else if (filter === 'neon') {
        const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        r = clamp(24 + Math.pow(l, 1.5) * 180 + (1 - l) * 35);
        g = clamp(18 + Math.sin(l * Math.PI) * 210);
        b = clamp(70 + l * 185);
      } else if (filter === 'sketch') {
        const ink = clamp(248 - edge * 1.15);
        r = clamp(ink + 4);
        g = clamp(ink + 2);
        b = clamp(ink - 5);
      } else if (filter === 'noir') {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        const c = clamp((l - 128) * 1.45 + 128);
        r = c;
        g = c;
        b = c;
      } else if (filter === 'sunset') {
        r = clamp(r * 1.18 + 20);
        g = clamp(g * 1.03 + 8);
        b = clamp(b * 0.84 - 6);
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function downloadDataUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

interface StudioViewProps {
  onSendToChat?: (prompt: string) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({ onSendToChat }) => {
  const [tab, setTab] = useState<StudioTab>('photo');

  // Photo Filter Studio State
  const [photoSrc, setPhotoSrc] = useState<string>(NOVA_LOGO);
  const [photoLabel, setPhotoLabel] = useState<string>('Nova Cosmic Sample');
  const [selectedFilter, setSelectedFilter] = useState<PhotoFilterId>('cartoon');
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Logo Creator State
  const [brandName, setBrandName] = useState('NOVA');
  const [brandTagline, setBrandTagline] = useState('SPACE STUDIO');
  const [logoStyle, setLogoStyle] = useState<LogoStyleId>('shield');
  const [logoThemeIdx, setLogoThemeIdx] = useState(2);
  const logoSvgRef = useRef<SVGSVGElement | null>(null);

  // Signature Creator State
  const [sigName, setSigName] = useState('Alex Rivera');
  const [sigStyle, setSigStyle] = useState<SignatureStyleId>('executive');
  const [sigInkIdx, setSigInkIdx] = useState(0);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Tattoo / Vector Art State
  const [tattooId, setTattooId] = useState<TattooStyleId>('raven');
  const [tattooCaption, setTattooCaption] = useState('AD ASTRA');
  const [tattooLightPaper, setTattooLightPaper] = useState(true);
  const tattooSvgRef = useRef<SVGSVGElement | null>(null);

  // Render photo filter onto canvas
  useEffect(() => {
    if (tab !== 'photo') return;
    const canvas = photoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      applyCanvasFilter(ctx, img, selectedFilter);
    };
    img.src = photoSrc;
  }, [tab, photoSrc, selectedFilter]);

  // Render calligraphic signature onto canvas
  useEffect(() => {
    if (tab !== 'signature') return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ink = SIGNATURE_INKS[sigInkIdx];
    const w = 720;
    const h = 320;
    canvas.width = w;
    canvas.height = h;

    ctx.fillStyle = ink.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle paper guide line
    ctx.strokeStyle = ink.bg === '#ffffff' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(70, h * 0.72);
    ctx.lineTo(w - 70, h * 0.72);
    ctx.stroke();

    const displayText = sigName.trim() || 'Your Signature';
    ctx.save();
    ctx.fillStyle = ink.color;
    ctx.strokeStyle = ink.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (sigStyle === 'executive') {
      ctx.translate(w / 2, h * 0.48);
      ctx.transform(1, -0.05, -0.24, 1, 0, 0);
      ctx.font = 'italic 500 66px "Brush Script MT", "Segoe Script", "Apple Chancery", Georgia, serif';
      ctx.fillText(displayText, 0, 0);
      ctx.restore();

      // Expressive fountain-pen swoosh underneath
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(145, h * 0.68);
      ctx.bezierCurveTo(280, h * 0.59, 445, h * 0.78, 575, h * 0.61);
      ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(220, h * 0.74);
      ctx.quadraticCurveTo(380, h * 0.69, 515, h * 0.71);
      ctx.stroke();
    } else if (sigStyle === 'editorial') {
      ctx.translate(w / 2, h * 0.5);
      ctx.transform(1, 0, -0.14, 1, 0, 0);
      ctx.font = 'italic 400 62px Georgia, "Times New Roman", serif';
      ctx.fillText(displayText, 0, 0);
      ctx.restore();

      // Delicate loop accent
      ctx.strokeStyle = ink.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(185, h * 0.66);
      ctx.bezierCurveTo(260, h * 0.76, 470, h * 0.6, 545, h * 0.67);
      ctx.stroke();
    } else if (sigStyle === 'monogram') {
      const initials = displayText
        .split(/\s+/)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
        .slice(0, 3);
      ctx.font = 'italic 700 94px Georgia, serif';
      ctx.fillText(initials || 'N', w / 2, h * 0.42);
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.globalAlpha = 0.78;
      ctx.fillText(displayText.toUpperCase(), w / 2, h * 0.74);
      ctx.restore();

      ctx.strokeStyle = ink.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.42, 68, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.translate(w / 2, h * 0.5);
      ctx.transform(1, -0.02, -0.18, 1, 0, 0);
      ctx.font = '300 54px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(displayText, 0, 0);
      ctx.restore();

      ctx.strokeStyle = ink.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(210, h * 0.66);
      ctx.lineTo(510, h * 0.66);
      ctx.stroke();
    }
  }, [tab, sigName, sigStyle, sigInkIdx]);

  const handlePhotoUpload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoSrc(reader.result);
        setPhotoLabel(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const downloadSvgAsPng = (svgEl: SVGSVGElement | null, filename: string, bgColor: string) => {
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 800;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 800, 800);
        ctx.drawImage(img, 0, 0, 800, 800);
        downloadDataUrl(c.toDataURL('image/png'), filename);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const logoTheme = LOGO_THEMES[logoThemeIdx];
  const initialLetter = (brandName.trim()[0] || 'N').toUpperCase();

  return (
    <div className="h-full overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header & Sub-Tabs */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Offline Creative Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Stylize photos, design brand logos, craft signatures, and export fine-line art 100% on your device.
            </p>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-[#1e2740] dark:bg-[#0f1526]">
            {(
              [
                { id: 'photo', label: 'Photo Filters', icon: ImageIcon },
                { id: 'logo', label: 'AI Logo', icon: Layers },
                { id: 'signature', label: 'Signature', icon: Feather },
                { id: 'tattoo', label: 'Vector Art', icon: PenTool },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === id
                    ? 'bg-[#5b6bff] text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-[#9aa6c4] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: PHOTO FILTER STUDIO */}
        {tab === 'photo' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                    Live Canvas Preview
                  </div>
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                    {photoLabel} · {PHOTO_FILTERS.find((f) => f.id === selectedFilter)?.label}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#141c33] dark:text-white whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#6c7bff]" />
                    Upload / Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const c = photoCanvasRef.current;
                      if (c) downloadDataUrl(c.toDataURL('image/png'), `nova-${selectedFilter}.png`);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" /> Save PNG
                  </button>
                </div>
              </div>

              <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950/95 p-2 dark:border-[#1c243c]">
                <canvas
                  ref={photoCanvasRef}
                  className="max-h-[420px] max-w-full rounded-lg object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#8c98b8]">
                <span>{PHOTO_FILTERS.find((f) => f.id === selectedFilter)?.desc}</span>
                {photoSrc !== NOVA_LOGO && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoSrc(NOVA_LOGO);
                      setPhotoLabel('Nova Cosmic Sample');
                    }}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-950 dark:text-[#9aa6c4] dark:hover:text-white shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset sample
                  </button>
                )}
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  handlePhotoUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div className="text-sm font-semibold text-slate-950 dark:text-white">
                Popular Photo Styles
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {PHOTO_FILTERS.map((f) => {
                  const active = selectedFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFilter(f.id)}
                      className={`min-h-[64px] rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#5b6bff] bg-[#5b6bff]/12 text-slate-950 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#6c7bff] dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                      }`}
                    >
                      <div className="text-sm font-semibold">{f.label}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-[#8c98b8]">
                        {f.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="mt-auto inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 hover:border-[#5b6bff] dark:border-[#2a385e] dark:bg-[#111729] dark:text-[#dce2f5]"
              >
                <Upload className="h-4 w-4 text-[#6c7bff]" />
                Pick a photo from your Android gallery or camera
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: AI LOGO CREATOR */}
        {tab === 'logo' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <svg
                ref={logoSvgRef}
                viewBox="0 0 400 400"
                className="h-72 w-72 rounded-2xl border border-slate-200/70 shadow-sm dark:border-[#243052]"
              >
                <rect width="400" height="400" rx="28" fill={logoTheme.bg} />

                {logoStyle === 'shield' && (
                  <g>
                    <path
                      d="M200 58 L302 98 L288 214 C282 262 246 296 200 314 C154 296 118 262 112 214 L98 98 Z"
                      fill="none"
                      stroke={logoTheme.fg}
                      strokeWidth="12"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M200 84 L276 114 L265 206 C260 242 234 268 200 282 C166 268 140 242 135 206 L124 114 Z"
                      fill={logoTheme.accent}
                      opacity="0.16"
                    />
                    <text
                      x="200"
                      y="214"
                      textAnchor="middle"
                      fill={logoTheme.fg}
                      fontSize="94"
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {initialLetter}
                    </text>
                  </g>
                )}

                {logoStyle === 'wing' && (
                  <g>
                    <path
                      d="M84 128 C126 118 164 134 196 164 C166 154 136 154 102 162 C136 170 164 182 192 200 C156 196 130 198 108 208 C142 216 172 222 204 226"
                      fill={logoTheme.accent}
                    />
                    <text
                      x="236"
                      y="224"
                      textAnchor="middle"
                      fill={logoTheme.fg}
                      fontSize="132"
                      fontWeight="800"
                      fontFamily="Georgia, serif"
                    >
                      {initialLetter}
                    </text>
                  </g>
                )}

                {logoStyle === 'orbit' && (
                  <g>
                    <circle cx="200" cy="170" r="68" fill="none" stroke={logoTheme.fg} strokeWidth="8" />
                    <ellipse
                      cx="200"
                      cy="170"
                      rx="118"
                      ry="40"
                      transform="rotate(-24 200 170)"
                      fill="none"
                      stroke={logoTheme.accent}
                      strokeWidth="9"
                    />
                    <circle cx="294" cy="126" r="11" fill={logoTheme.accent} />
                    <text
                      x="200"
                      y="196"
                      textAnchor="middle"
                      fill={logoTheme.fg}
                      fontSize="74"
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {initialLetter}
                    </text>
                  </g>
                )}

                {logoStyle === 'crest' && (
                  <g>
                    <polygon
                      points="200,60 226,136 306,136 242,182 266,258 200,212 134,258 158,182 94,136 174,136"
                      fill={logoTheme.accent}
                      opacity="0.22"
                    />
                    <polygon
                      points="200,78 274,174 200,268 126,174"
                      fill="none"
                      stroke={logoTheme.fg}
                      strokeWidth="10"
                    />
                    <text
                      x="200"
                      y="198"
                      textAnchor="middle"
                      fill={logoTheme.fg}
                      fontSize="78"
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {initialLetter}
                    </text>
                  </g>
                )}

                {logoStyle === 'hex' && (
                  <g>
                    <polygon
                      points="200,66 294,120 294,228 200,282 106,228 106,120"
                      fill="none"
                      stroke={logoTheme.accent}
                      strokeWidth="12"
                    />
                    <polygon
                      points="200,92 272,134 272,214 200,256 128,214 128,134"
                      fill={logoTheme.accent}
                      opacity="0.14"
                    />
                    <text
                      x="200"
                      y="200"
                      textAnchor="middle"
                      fill={logoTheme.fg}
                      fontSize="86"
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {initialLetter}
                    </text>
                  </g>
                )}

                <text
                  x="200"
                  y="338"
                  textAnchor="middle"
                  fill={logoTheme.fg}
                  fontSize="30"
                  fontWeight="800"
                  letterSpacing="6"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {(brandName || 'NOVA').toUpperCase().slice(0, 14)}
                </text>
                {brandTagline.trim() && (
                  <text
                    x="200"
                    y="366"
                    textAnchor="middle"
                    fill={logoTheme.accent}
                    fontSize="13"
                    fontWeight="600"
                    letterSpacing="4"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {brandTagline.toUpperCase().slice(0, 22)}
                  </text>
                )}
              </svg>

              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadSvgAsPng(
                      logoSvgRef.current,
                      `${(brandName || 'nova').toLowerCase()}-logo.png`,
                      logoTheme.bg
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0]"
                >
                  <Download className="h-3.5 w-3.5" /> Download PNG
                </button>
                {onSendToChat && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToChat(`Write a sharp 3-line brand bio and slogan for ${brandName || 'Nova'} (${brandTagline || 'Space Studio'}).`)
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:text-[#dce2f5]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#6c7bff]" /> Write Brand Bio
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                  Brand Name
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  maxLength={18}
                  placeholder="Enter brand name…"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                  Tagline
                </label>
                <input
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  maxLength={28}
                  placeholder="Optional tagline…"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                  Emblem Geometry
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { id: 'shield', label: 'Shield' },
                      { id: 'wing', label: 'Apex Wing' },
                      { id: 'orbit', label: 'Cosmic Orbit' },
                      { id: 'crest', label: 'Star Crest' },
                      { id: 'hex', label: 'Tech Hex' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setLogoStyle(st.id)}
                      className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        logoStyle === st.id
                          ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                  <Palette className="h-3.5 w-3.5" /> Color Palette
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {LOGO_THEMES.map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLogoThemeIdx(idx)}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                        logoThemeIdx === idx
                          ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: t.accent }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AI SIGNATURE GENERATOR */}
        {tab === 'signature' && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0f1526]">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-5 space-y-4">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={sigName}
                    onChange={(e) => setSigName(e.target.value)}
                    maxLength={28}
                    placeholder="Type your name…"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                  />
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                    Calligraphy Style
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'executive', label: 'Executive Sweep' },
                        { id: 'editorial', label: 'Editorial Script' },
                        { id: 'monogram', label: 'Crest Monogram' },
                        { id: 'minimal', label: 'Minimal Pen' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSigStyle(s.id)}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold ${
                          sigStyle === s.id
                            ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                    Ink Finish
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SIGNATURE_INKS.map((ink, idx) => (
                      <button
                        key={ink.id}
                        type="button"
                        onClick={() => setSigInkIdx(idx)}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                          sigInkIdx === idx
                            ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-slate-400/50"
                          style={{ backgroundColor: ink.color }}
                        />
                        {ink.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col items-center justify-center gap-3">
                <canvas
                  ref={sigCanvasRef}
                  className="w-full rounded-xl border border-slate-200 shadow-xs dark:border-[#243052]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const c = sigCanvasRef.current;
                    if (c)
                      downloadDataUrl(
                        c.toDataURL('image/png'),
                        `${(sigName || 'signature').toLowerCase().replace(/\s+/g, '-')}.png`
                      );
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#5b6bff] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4e5df0]"
                >
                  <Download className="h-4 w-4" /> Save Signature PNG
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: FINE-LINE TATTOO & VECTOR ART */}
        {tab === 'tattoo' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <svg
                ref={tattooSvgRef}
                viewBox="0 0 400 400"
                className="h-72 w-72 rounded-2xl border border-slate-200 dark:border-[#243052]"
              >
                <rect
                  width="400"
                  height="400"
                  rx="24"
                  fill={tattooLightPaper ? '#f8fafc' : '#090d18'}
                />
                <g
                  stroke={tattooLightPaper ? '#0f172a' : '#e2e8f0'}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {tattooId === 'raven' && (
                    <>
                      {/* Fine-line blade */}
                      <line x1="255" y1="76" x2="148" y2="306" strokeWidth="4.5" />
                      <line x1="224" y1="142" x2="278" y2="168" strokeWidth="4" />
                      <circle cx="264" cy="60" r="10" strokeWidth="3" />
                      {/* Stylized perched raven silhouette & feather hatches */}
                      <path
                        d="M150 112 C174 102 204 114 218 144 C228 176 226 218 204 252 L176 286 L156 266 C140 232 132 178 140 138 C132 132 122 124 114 122 C126 112 138 110 150 112 Z"
                        fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'}
                        fillOpacity="0.14"
                        strokeWidth="3.5"
                      />
                      <circle cx="155" cy="128" r="3" fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'} />
                      <path d="M164 166 L208 188 M160 190 L204 212 M158 214 L196 232" strokeWidth="2" />
                      <path d="M108 308 L292 308" strokeWidth="1.5" strokeDasharray="3 6" />
                    </>
                  )}

                  {tattooId === 'lunar' && (
                    <>
                      <line x1="200" y1="48" x2="200" y2="322" strokeWidth="1.5" strokeDasharray="2 5" />
                      <circle cx="200" cy="82" r="22" strokeWidth="3" />
                      <path d="M200 120 A22 22 0 1 1 200 164 A13 22 0 1 0 200 120 Z" fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'} />
                      <circle cx="200" cy="200" r="28" strokeWidth="3.5" />
                      <circle cx="200" cy="200" r="42" strokeWidth="1.3" strokeDasharray="4 4" />
                      <path d="M200 246 A22 22 0 1 0 200 290 A13 22 0 1 1 200 246 Z" fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'} />
                      <circle cx="132" cy="144" r="3" fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'} />
                      <circle cx="272" cy="236" r="2.5" fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'} />
                    </>
                  )}

                  {tattooId === 'compass' && (
                    <>
                      <circle cx="200" cy="186" r="98" strokeWidth="2.5" />
                      <circle cx="200" cy="186" r="76" strokeWidth="1.2" strokeDasharray="3 4" />
                      <polygon points="200,56 216,170 330,186 216,202 200,316 184,202 70,186 184,170" strokeWidth="2.8" />
                      <polygon
                        points="200,56 216,170 200,186"
                        fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'}
                      />
                      <polygon
                        points="200,316 184,202 200,186"
                        fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'}
                      />
                    </>
                  )}

                  {tattooId === 'sacred' && (
                    <>
                      <circle cx="200" cy="184" r="92" strokeWidth="2.5" />
                      <polygon points="200,72 296,240 104,240" strokeWidth="2.4" />
                      <polygon points="200,296 296,128 104,128" strokeWidth="1.8" />
                      <ellipse cx="200" cy="184" rx="126" ry="38" transform="rotate(-30 200 184)" strokeWidth="2" />
                      <circle cx="200" cy="184" r="16" strokeWidth="2.5" />
                    </>
                  )}

                  {tattooId === 'peaks' && (
                    <>
                      <polygon points="200,58 314,274 86,274" strokeWidth="2.4" />
                      <path d="M114 274 L172 178 L216 244 L250 198 L294 274" strokeWidth="3.2" />
                      <line x1="172" y1="178" x2="188" y2="274" strokeWidth="1.6" />
                      <circle cx="200" cy="118" r="14" strokeWidth="2.5" />
                      <path d="M150 132 L166 116 L184 128 M224 122 L248 108" strokeWidth="1.5" />
                    </>
                  )}
                </g>

                {tattooCaption.trim() && (
                  <text
                    x="200"
                    y="362"
                    textAnchor="middle"
                    fill={tattooLightPaper ? '#0f172a' : '#e2e8f0'}
                    fontSize="15"
                    fontWeight="700"
                    letterSpacing="6"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {tattooCaption.toUpperCase().slice(0, 22)}
                  </text>
                )}
              </svg>

              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadSvgAsPng(
                      tattooSvgRef.current,
                      `nova-art-${tattooId}.png`,
                      tattooLightPaper ? '#f8fafc' : '#090d18'
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0]"
                >
                  <Download className="h-3.5 w-3.5" /> Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => setTattooLightPaper((v) => !v)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:text-[#dce2f5]"
                >
                  {tattooLightPaper ? 'Switch to Dark Ink' : 'Switch to Light Paper'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0f1526]">
              <div className="text-sm font-semibold text-slate-950 dark:text-white">
                Fine-Line Vector Templates
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TATTOO_DESIGNS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setTattooId(d.id)}
                    className={`min-h-[58px] rounded-xl border p-3 text-left transition-colors ${
                      tattooId === d.id
                        ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-slate-950 dark:text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#6c7bff] dark:border-[#1e2740] dark:bg-[#111729] dark:text-[#cbd5e1]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{d.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8c98b8]">
                      {d.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
                  Engraving Caption
                </label>
                <input
                  type="text"
                  value={tattooCaption}
                  onChange={(e) => setTattooCaption(e.target.value)}
                  maxLength={22}
                  placeholder="Optional motto or date…"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
