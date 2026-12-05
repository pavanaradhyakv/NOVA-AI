export type VoicePersonaId = 'mission' | 'warm' | 'calm' | 'tutor';

export const DEFAULT_VOICE_PERSONA: VoicePersonaId = 'mission';

export interface VoicePersona {
  id: VoicePersonaId;
  label: string;
  description: string;
  isDefault?: boolean;
  rate: number;
  pitch: number;
  preferredNames: RegExp[];
}

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'mission',
    label: 'Mission Control',
    description: 'Default clear, composed aerospace flight director cadence',
    isDefault: true,
    rate: 0.98,
    pitch: 0.92,
    preferredNames: [
      /guy.*natural/i,
      /ryan.*natural/i,
      /christopher.*natural/i,
      /andrew.*natural/i,
      /google\s+uk\s+english\s+male/i,
      /en-us-x-iom|en-gb-x-rjs|en-us-x-tpd/i,
      /daniel/i,
      /alex/i,
      /natural|neural|enhanced|premium/i,
    ],
  },
  {
    id: 'warm',
    label: 'Nova Warm',
    description: 'Optional natural, warm conversational voice',
    rate: 1.0,
    pitch: 1.02,
    preferredNames: [
      /aria.*natural/i,
      /jenny.*natural/i,
      /neerja.*natural/i,
      /google\s+us\s+english/i,
      /en-us-x-sfg|en-us-x-tpf|en-in-x-ene/i,
      /samantha/i,
      /karen/i,
      /google\s+uk\s+english\s+female/i,
      /natural|neural|enhanced|premium/i,
    ],
  },
  {
    id: 'calm',
    label: 'Deep Calm',
    description: 'Optional gentle, steady, unhurried tone',
    rate: 0.91,
    pitch: 0.96,
    preferredNames: [
      /sonia.*natural/i,
      /libby.*natural/i,
      /moira/i,
      /tessa/i,
      /samantha/i,
      /google\s+uk\s+english\s+female/i,
    ],
  },
  {
    id: 'tutor',
    label: 'Crisp Tutor',
    description: 'Optional articulate, paced step-by-step tone',
    rate: 0.96,
    pitch: 1.01,
    preferredNames: [
      /ava.*natural/i,
      /emma.*natural/i,
      /google\s+us\s+english/i,
      /victoria/i,
      /samantha/i,
    ],
  },
];

let audioUnlocked = false;

/**
 * Unlocks speechSynthesis and Web Audio inside a direct user tap/click gesture.
 * Critical on Android Chrome and iOS Safari so subsequent Live Mode replies speak reliably.
 */
export function unlockMobileAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    }
  } catch {
    // ignore
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      setTimeout(() => ctx.close().catch(() => {}), 200);
    }
  } catch {
    // ignore
  }
}

export function normalizeForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' I put the code snippet in your chat window. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/Δv/g, 'delta v')
    .replace(/m\/s²/g, 'meters per second squared')
    .replace(/km\/s/g, 'kilometers per second')
    .replace(/km\/h/g, 'kilometers per hour')
    .replace(/m\/s/g, 'meters per second')
    .replace(/°C/g, ' degrees Celsius')
    .replace(/°F/g, ' degrees Fahrenheit')
    .replace(/°/g, ' degrees')
    .replace(/\bAU\b/g, 'astronomical units')
    .replace(/\bLEO\b/g, 'low Earth orbit')
    .replace(/\bGEO\b/g, 'geostationary orbit')
    .replace(/\bIsp\b/g, 'specific impulse')
    .replace(/\bCO₂\b/g, 'carbon dioxide')
    .replace(/\bH₂O\b/g, 'water')
    .replace(/\bH₂\b/g, 'hydrogen')
    .replace(/\bO₂\b/g, 'oxygen')
    .replace(/\bN₂\b/g, 'nitrogen')
    .replace(/\bCH₄\b/g, 'methane')
    .replace(/→|->/g, ' to ')
    .replace(/×/g, ' times ')
    .replace(/≈/g, ' approximately ')
    .replace(/·/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoSpeechChunks(text: string): string[] {
  const clean = normalizeForSpeech(text);
  if (!clean) return [];
  const rawSentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const chunks: string[] = [];
  let current = '';

  for (const s of rawSentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if (current.length + trimmed.length > 160 && current.length > 0) {
      chunks.push(current.trim());
      current = trimmed;
    } else {
      current = current ? `${current} ${trimmed}` : trimmed;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.slice(0, 8);
}

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  personaId: VoicePersonaId,
  explicitName?: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (explicitName) {
    const exact = voices.find((v) => v.name === explicitName);
    if (exact) return exact;
  }

  const persona = VOICE_PERSONAS.find((p) => p.id === personaId) || VOICE_PERSONAS[0];
  const english = voices.filter((v) => /^en/i.test(v.lang));
  const pool = english.length > 0 ? english : voices;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const v of pool) {
    let score = 0;
    const name = v.name;

    if (/espeak|festival|mbrola|compact|fred|albert|bahh|bells|boing|bubbles|cellos|whisper|zarvox/i.test(name)) {
      score -= 120;
    }
    if (/natural|neural|online|enhanced|premium|siri/i.test(name)) score += 45;
    if (/google/i.test(name)) score += 30;
    if (/microsoft/i.test(name) && /natural/i.test(name)) score += 50;
    if (/samantha|karen|daniel|moira|aria|jenny|guy|neerja|sonia|ryan/i.test(name)) score += 24;

    persona.preferredNames.forEach((re, idx) => {
      if (re.test(name)) score += Math.max(8, 36 - idx * 4);
    });

    if (v.localService) score += 8;
    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }

  return best || pool[0];
}

export interface SpeakOptions {
  personaId: VoicePersonaId;
  voiceName?: string;
  rateMultiplier?: number;
  lang?: string;
  onStart?: () => void;
  onChunk?: (chunkText: string, index: number, total: number) => void;
  onEnd?: () => void;
  onError?: () => void;
}

let activeSessionToken = 0;

export function cancelSpeech() {
  activeSessionToken++;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function speakSmoothly(text: string, opts: SpeakOptions) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onEnd?.();
    return;
  }

  cancelSpeech();
  const token = ++activeSessionToken;
  const chunks = splitIntoSpeechChunks(text);
  if (chunks.length === 0) {
    opts.onEnd?.();
    return;
  }

  const persona = VOICE_PERSONAS.find((p) => p.id === opts.personaId) || VOICE_PERSONAS[0];
  const voices = window.speechSynthesis.getVoices();
  const chosenVoice = pickBestVoice(voices, opts.personaId, opts.voiceName);
  const effectiveRate = Math.max(0.75, Math.min(1.4, persona.rate * (opts.rateMultiplier ?? 1)));

  let idx = 0;
  let started = false;

  const speakNext = () => {
    if (token !== activeSessionToken) return;
    if (idx >= chunks.length) {
      opts.onEnd?.();
      return;
    }

    const chunk = chunks[idx];
    const utt = new SpeechSynthesisUtterance(chunk);
    if (chosenVoice) utt.voice = chosenVoice;
    utt.lang = opts.lang || chosenVoice?.lang || 'en-US';
    utt.rate = effectiveRate;
    utt.pitch = persona.pitch;
    utt.volume = 1;

    // Android Chrome safety watchdog in case onend stalls on a single utterance
    const watchdogMs = Math.max(6500, chunk.length * 115);
    let settled = false;
    const finishChunk = () => {
      if (settled || token !== activeSessionToken) return;
      settled = true;
      window.clearTimeout(watchdog);
      idx++;
      speakNext();
    };

    const watchdog = window.setTimeout(finishChunk, watchdogMs);

    utt.onstart = () => {
      if (token !== activeSessionToken) return;
      if (!started) {
        started = true;
        opts.onStart?.();
      }
      opts.onChunk?.(chunk, idx, chunks.length);
    };

    utt.onend = finishChunk;

    utt.onerror = () => {
      if (settled || token !== activeSessionToken) return;
      settled = true;
      window.clearTimeout(watchdog);
      opts.onError?.();
      opts.onEnd?.();
    };

    try {
      // On Android Chrome, calling resume() right before speak() avoids stuck queue bugs
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(utt);
    } catch {
      window.clearTimeout(watchdog);
      opts.onError?.();
      opts.onEnd?.();
    }
  };

  speakNext();
}

export function playVoiceCue(kind: 'listen' | 'reply' | 'end') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes =
      kind === 'listen'
        ? [523.25, 659.25]
        : kind === 'reply'
          ? [587.33, 783.99]
          : [440, 349.23];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.045, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.2);
    });

    setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    // ignore
  }
}
