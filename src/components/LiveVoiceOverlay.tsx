import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Keyboard,
  Mic,
  Pause,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { NOVA_LOGO } from '../data/novaLogo';
import { LIVE_VOICE_PROMPTS } from '../engine/novaBrain';
import {
  cancelSpeech,
  pickBestVoice,
  playVoiceCue,
  speakSmoothly,
  unlockMobileAudio,
  VOICE_PERSONAS,
  type VoicePersonaId,
} from '../engine/voiceEngine';

interface LiveTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface LiveVoiceOverlayProps {
  open: boolean;
  onClose: () => void;
  onAskVoice: (
    transcript: string
  ) => Promise<{ text: string; spokenText?: string }> | { text: string; spokenText?: string };
  personaId: VoicePersonaId;
  onPersonaChange: (id: VoicePersonaId) => void;
  selectedVoiceName: string;
  onSelectedVoiceChange: (name: string) => void;
}

type OrbState = 'paused' | 'listening' | 'thinking' | 'speaking';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onresult:
    | ((ev: {
        resultIndex?: number;
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const SPEECH_LANGS = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-GB', label: 'English (UK)' },
];

export const LiveVoiceOverlay: React.FC<LiveVoiceOverlayProps> = ({
  open,
  onClose,
  onAskVoice,
  personaId,
  onPersonaChange,
  selectedVoiceName,
  onSelectedVoiceChange,
}) => {
  const [orbState, setOrbState] = useState<OrbState>('paused');
  const [statusNote, setStatusNote] = useState('Tap the mic or orb to speak');
  const [interimText, setInterimText] = useState('');
  const [turns, setTurns] = useState<LiveTurn[]>([
    { id: 'welcome', role: 'assistant', text: 'How can I help you today?' },
  ]);
  const [autoContinue, setAutoContinue] = useState(true);
  const [muted, setMuted] = useState(false);
  const [rateMul, setRateMul] = useState(1.0);
  const [speechLang, setSpeechLang] = useState(() => {
    if (typeof navigator !== 'undefined' && /^en-/i.test(navigator.language)) {
      return navigator.language;
    }
    return 'en-US';
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [srSupported, setSrSupported] = useState(true);

  const orbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const restartTimerRef = useRef<number | null>(null);

  const openRef = useRef(open);
  const orbStateRef = useRef<OrbState>(orbState);
  const autoContinueRef = useRef(autoContinue);
  const mutedRef = useRef(muted);
  const rateRef = useRef(rateMul);
  const langRef = useRef(speechLang);
  const personaRef = useRef(personaId);
  const voiceNameRef = useRef(selectedVoiceName);
  const srSupportedRef = useRef(srSupported);
  const onAskVoiceRef = useRef(onAskVoice);

  openRef.current = open;
  orbStateRef.current = orbState;
  autoContinueRef.current = autoContinue;
  mutedRef.current = muted;
  rateRef.current = rateMul;
  langRef.current = speechLang;
  personaRef.current = personaId;
  voiceNameRef.current = selectedVoiceName;
  srSupportedRef.current = srSupported;
  onAskVoiceRef.current = onAskVoice;

  // Auto-scroll conversation bubbles smoothly
  useEffect(() => {
    if (open) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [turns, interimText, open]);

  // Load local/neural speech synthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const sorted = [...list].sort((a, b) => {
        const score = (v: SpeechSynthesisVoice) =>
          (/natural|neural|enhanced|google/i.test(v.name) ? 10 : 0) +
          (/^en/i.test(v.lang) ? 5 : 0);
        return score(b) - score(a);
      });
      setVoices(sorted);
      if (!voiceNameRef.current && sorted.length > 0) {
        const best = pickBestVoice(sorted, personaRef.current);
        if (best) onSelectedVoiceChange(best.name);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [onSelectedVoiceChange]);

  // Liquid Aurora Cosmic Orb Canvas (zero getUserMedia mic contention on Android!)
  useEffect(() => {
    if (!open) return;
    let rafId = 0;

    const drawOrb = (t: number) => {
      const canvas = orbCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cx = w / 2;
          const cy = h / 2;
          ctx.clearRect(0, 0, w, h);

          const st = orbStateRef.current;
          const speed =
            st === 'speaking' ? 0.0042 : st === 'listening' ? 0.0028 : st === 'thinking' ? 0.005 : 0.0012;
          const amp = st === 'speaking' ? 11 : st === 'listening' ? 8 : st === 'thinking' ? 6 : 3;
          const baseR = 72;

          // Outer ambient halo
          const halo = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, baseR + 34);
          if (st === 'listening') {
            halo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
            halo.addColorStop(0.6, 'rgba(59, 130, 246, 0.16)');
            halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
          } else if (st === 'speaking') {
            halo.addColorStop(0, 'rgba(99, 102, 241, 0.44)');
            halo.addColorStop(0.55, 'rgba(34, 211, 238, 0.2)');
            halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
          } else if (st === 'thinking') {
            halo.addColorStop(0, 'rgba(251, 191, 36, 0.32)');
            halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
          } else {
            halo.addColorStop(0, 'rgba(59, 130, 246, 0.22)');
            halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
          }
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, baseR + 34, 0, Math.PI * 2);
          ctx.fill();

          // Liquid morphing aurora blobs (3 layered rings)
          const layers = [
            { color: 'rgba(34, 211, 238, 0.55)', phase: 0, rOffset: 4 },
            { color: 'rgba(59, 130, 246, 0.6)', phase: 2.1, rOffset: 1 },
            { color: 'rgba(168, 85, 247, 0.42)', phase: 4.2, rOffset: -2 },
          ];

          for (const layer of layers) {
            ctx.beginPath();
            const pts = 64;
            for (let i = 0; i <= pts; i++) {
              const a = (i / pts) * Math.PI * 2;
              const wave =
                Math.sin(a * 3 + t * speed + layer.phase) * amp +
                Math.cos(a * 5 - t * speed * 1.3 + layer.phase) * (amp * 0.45);
              const r = baseR + layer.rOffset + wave;
              const x = cx + Math.cos(a) * r;
              const y = cy + Math.sin(a) * r;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.strokeStyle = layer.color;
            ctx.lineWidth = 3.2;
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(drawOrb);
    };

    rafId = requestAnimationFrame(drawOrb);
    return () => cancelAnimationFrame(rafId);
  }, [open]);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    clearTimers();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.abort();
      } catch {
        // ignore
      }
    }
  }, [clearTimers]);

  const stopEverything = useCallback(() => {
    stopRecognition();
    cancelSpeech();
    setOrbState('paused');
    setInterimText('');
  }, [stopRecognition]);

  // Ref for processUtterance so startListening never holds a stale closure
  const processUtteranceRef = useRef<(userText: string) => void>(() => {});

  const startListening = useCallback(() => {
    if (!openRef.current) return;
    unlockMobileAudio();
    clearTimers();
    cancelSpeech();

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SR) {
      setSrSupported(false);
      setShowKeyboard(true);
      setOrbState('paused');
      setStatusNote('Voice mic unsupported on this browser — type or tap any prompt below.');
      return;
    }

    setSrSupported(true);
    stopRecognition();

    const rec = new SR();
    rec.lang = langRef.current || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalBuffer = '';
    let latestInterim = '';
    let handled = false;

    const commitHeard = () => {
      if (handled || !openRef.current) return;
      const heard = (finalBuffer.trim() || latestInterim.trim()).replace(/\s+/g, ' ');
      if (heard) {
        handled = true;
        setInterimText('');
        processUtteranceRef.current(heard);
      }
    };

    rec.onresult = (event) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          finals += transcript + ' ';
        } else {
          interims += transcript + ' ';
        }
      }
      if (finals.trim()) finalBuffer = finals.trim();
      latestInterim = (finals + interims).trim();
      setInterimText(latestInterim);
    };

    rec.onerror = (ev) => {
      if (!openRef.current) return;
      // On Android Chrome, 'no-speech' or 'aborted' can fire after capturing interim words
      if (finalBuffer.trim() || latestInterim.trim()) {
        commitHeard();
        return;
      }
      setOrbState('paused');
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setShowKeyboard(true);
        setStatusNote('Mic permission blocked — allow microphone access or type below.');
      } else if (ev.error === 'no-speech') {
        setStatusNote('Didn’t hear anything — tap the orb or white mic button to speak.');
      } else if (ev.error === 'network') {
        setShowKeyboard(true);
        setStatusNote('Android voice recognition needs speech pack — tap prompts or type below.');
      } else {
        setStatusNote('Tap the orb or white mic button whenever you’re ready.');
      }
    };

    rec.onend = () => {
      if (recRef.current === rec) {
        recRef.current = null;
      }
      if (!openRef.current) return;
      if (finalBuffer.trim() || latestInterim.trim()) {
        commitHeard();
      } else if (!handled) {
        setInterimText('');
        setOrbState('paused');
        setStatusNote('Tap the orb or mic button to talk');
      }
    };

    recRef.current = rec;
    try {
      rec.start();
      setOrbState('listening');
      setStatusNote('Listening… speak naturally');
      playVoiceCue('listen');
    } catch {
      recRef.current = null;
      setOrbState('paused');
      setStatusNote('Tap the orb to start listening');
    }
  }, [clearTimers, stopRecognition]);

  const speakResponse = useCallback(
    (displayText: string, spokenOverride?: string) => {
      if (!openRef.current) return;
      const toSpeak = spokenOverride || displayText;

      if (mutedRef.current) {
        setOrbState('paused');
        setStatusNote('Audio muted · Tap mic to continue');
        return;
      }

      setOrbState('speaking');
      setStatusNote('Nova is speaking · Tap orb to interrupt');

      speakSmoothly(toSpeak, {
        personaId: personaRef.current,
        voiceName: voiceNameRef.current || undefined,
        rateMultiplier: rateRef.current,
        lang: langRef.current,
        onStart: () => {
          if (openRef.current) setOrbState('speaking');
        },
        onEnd: () => {
          if (!openRef.current) return;
          if (autoContinueRef.current && srSupportedRef.current) {
            setStatusNote('Listening for your reply…');
            restartTimerRef.current = window.setTimeout(() => {
              if (openRef.current) startListening();
            }, 420);
          } else {
            setOrbState('paused');
            setStatusNote('Tap the mic button to reply');
          }
        },
        onError: () => {
          if (!openRef.current) return;
          setOrbState('paused');
          setStatusNote('Tap the mic button to continue');
        },
      });
    },
    [startListening]
  );

  const processUtterance = useCallback(
    async (userText: string) => {
      stopRecognition();
      setOrbState('thinking');
      setStatusNote('Thinking…');
      setTurns((prev) => [
        ...prev.slice(-14),
        { id: `u-${Date.now()}`, role: 'user', text: userText },
      ]);

      try {
        const result = await onAskVoiceRef.current(userText);
        if (!openRef.current) return;
        const cleanDisplay = (result.spokenText || result.text || '')
          .replace(/\*\*/g, '')
          .trim();
        if (!cleanDisplay) {
          throw new Error('Empty voice reply received.');
        }
        setTurns((prev) => [
          ...prev.slice(-14),
          { id: `a-${Date.now()}`, role: 'assistant', text: cleanDisplay },
        ]);
        speakResponse(cleanDisplay, result.spokenText || cleanDisplay);
      } catch (err) {
        if (!openRef.current) return;
        const errMsg =
          err instanceof Error ? err.message : 'Unable to reach Nova AI right now.';
        setTurns((prev) => [
          ...prev.slice(-14),
          { id: `e-${Date.now()}`, role: 'assistant', text: errMsg },
        ]);
        setOrbState('paused');
        setStatusNote('Request failed — tap the mic to try again.');
      }
    },
    [speakResponse, stopRecognition]
  );

  processUtteranceRef.current = processUtterance;

  // Initialize Live session cleanly when opened
  useEffect(() => {
    if (open) {
      setTurns([{ id: 'welcome', role: 'assistant', text: 'How can I help you today?' }]);
      setInterimText('');
      const timer = window.setTimeout(() => {
        if (openRef.current) startListening();
      }, 260);
      return () => window.clearTimeout(timer);
    } else {
      stopEverything();
    }
  }, [open, startListening, stopEverything]);

  if (!open) return null;

  const handlePrimaryToggle = () => {
    unlockMobileAudio();
    if (orbState === 'listening') {
      // Stop recognition gracefully so captured words submit immediately
      try {
        recRef.current?.stop();
      } catch {
        stopEverything();
      }
      return;
    }
    if (orbState === 'speaking') {
      cancelSpeech();
      setOrbState('paused');
      setStatusNote('Paused · Tap mic to talk');
      return;
    }
    startListening();
  };

  const handleEndLive = () => {
    playVoiceCue('end');
    stopEverything();
    onClose();
  };

  const handleManualSend = (e: React.FormEvent) => {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val) return;
    unlockMobileAudio();
    setManualInput('');
    processUtterance(val);
  };

  const handlePersonaSwitch = (nextPersona: VoicePersonaId) => {
    unlockMobileAudio();
    onPersonaChange(nextPersona);
    const best = pickBestVoice(voices, nextPersona);
    if (best) onSelectedVoiceChange(best.name);
    if (!muted) {
      const p = VOICE_PERSONAS.find((x) => x.id === nextPersona);
      speakSmoothly(`Hi! I am now using the ${p?.label || 'Nova'} voice.`, {
        personaId: nextPersona,
        voiceName: best?.name,
        rateMultiplier: rateMul,
        lang: speechLang,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#060b14] text-[#f0f4fc]"
      role="dialog"
      aria-modal="true"
      aria-label="Talk to Nova Live"
    >
      {/* Subtle Cosmic Horizon Glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 68%, rgba(37, 99, 235, 0.22), transparent 70%), radial-gradient(50% 35% at 20% 10%, rgba(14, 165, 233, 0.14), transparent 65%)',
        }}
      />

      {/* Top Header Bar (Thumb-Accessible on Android) */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={handleEndLive}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10 shrink-0"
          aria-label="Back to chat"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="text-center min-w-0">
          <h2 className="truncate text-lg font-bold tracking-tight text-white">
            Talk to AI Freely
          </h2>
          <p className="text-[11px] text-sky-300/85">
            {VOICE_PERSONAS.find((p) => p.id === personaId)?.label || 'Mission Control'} ·{' '}
            {personaId === 'mission' ? 'Default Voice' : 'Optional Voice'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10"
            aria-label={muted ? 'Unmute voice' : 'Mute voice'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
              showSettings
                ? 'border-sky-400 bg-sky-500/20 text-white'
                : 'border-white/10 bg-white/5 text-white hover:bg-white/10'
            }`}
            aria-label="Voice settings"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Voice Settings Drawer */}
      {showSettings && (
        <div className="relative z-10 mx-4 mb-2 rounded-2xl border border-white/12 bg-[#0c1424]/95 p-3.5 space-y-3 backdrop-blur-md">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300/80">
                Default:
              </span>
              {VOICE_PERSONAS.filter((p) => p.isDefault).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePersonaSwitch(p.id)}
                  className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    personaId === p.id
                      ? 'bg-[#5b6bff] text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Optional:
              </span>
              {VOICE_PERSONAS.filter((p) => !p.isDefault).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePersonaSwitch(p.id)}
                  className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    personaId === p.id
                      ? 'bg-[#5b6bff] text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoContinue}
                onChange={(e) => setAutoContinue(e.target.checked)}
                className="accent-[#5b6bff]"
              />
              Auto-listen after reply
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span>Speed</span>
              <input
                type="range"
                min={0.85}
                max={1.25}
                step={0.05}
                value={rateMul}
                onChange={(e) => setRateMul(Number(e.target.value))}
                className="w-20 accent-[#5b6bff]"
              />
              <span className="font-mono tabular-nums">{rateMul.toFixed(2)}×</span>
            </label>

            <select
              aria-label="Speech language"
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#101a2e] px-2.5 py-1.5 text-xs text-white"
            >
              {SPEECH_LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            {voices.length > 0 && (
              <select
                aria-label="Voice selection"
                value={selectedVoiceName}
                onChange={(e) => onSelectedVoiceChange(e.target.value)}
                className="max-w-[200px] truncate rounded-lg border border-white/15 bg-[#101a2e] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">
                  Auto ({VOICE_PERSONAS.find((p) => p.id === personaId)?.label || 'Mission Control'})
                </option>
                {voices.slice(0, 25).map((v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Conversation Bubbles Above Orb (Matches Screenshot 6) */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-2">
        <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
          {turns.map((turn) => {
            const isUser = turn.role === 'user';
            return (
              <div
                key={turn.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                    isUser
                      ? 'rounded-br-sm border border-sky-400/35 bg-gradient-to-r from-[#174f82] to-[#113b64] text-white shadow-sm'
                      : 'rounded-bl-sm border border-white/12 bg-white/[0.06] text-[#e8eef8] backdrop-blur-sm'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            );
          })}

          {interimText && (
            <div className="flex justify-end">
              <div className="max-w-[88%] rounded-2xl rounded-br-sm border border-sky-400/50 bg-sky-500/20 px-4 py-2.5 text-sm italic text-sky-100">
                “{interimText}”
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </div>

      {/* Glowing Liquid-Aurora Cosmic Orb */}
      <div className="relative z-10 flex flex-col items-center px-4 pt-1 pb-2">
        <button
          type="button"
          onClick={handlePrimaryToggle}
          aria-label={orbState === 'listening' ? 'Finish speaking' : 'Tap to speak to Nova'}
          className="relative flex h-44 w-44 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <canvas
            ref={orbCanvasRef}
            width={220}
            height={220}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <div
            className={`relative h-32 w-32 overflow-hidden rounded-full border-2 transition-transform duration-300 ${
              orbState === 'listening'
                ? 'scale-105 border-sky-400 shadow-[0_0_48px_rgba(56,189,248,0.5)]'
                : orbState === 'speaking'
                  ? 'scale-105 border-indigo-400 shadow-[0_0_52px_rgba(99,102,241,0.55)]'
                  : 'border-white/20 shadow-[0_0_32px_rgba(59,130,246,0.3)]'
            }`}
          >
            <img
              src={NOVA_LOGO}
              alt="Nova Live orb"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </button>

        <p className="mt-1 text-center text-xs font-medium text-sky-200/90">
          {statusNote}
        </p>

        {/* Quick Tap Conversation Prompts (Great fallback on noisy Android commutes) */}
        <div className="mt-3 flex w-full max-w-lg gap-2 overflow-x-auto pb-1 no-scrollbar">
          {LIVE_VOICE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                unlockMobileAudio();
                processUtterance(prompt);
              }}
              className="min-h-[36px] rounded-xl border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Optional Keyboard Bar */}
        {showKeyboard && (
          <form
            onSubmit={handleManualSend}
            className="mt-2.5 flex w-full max-w-lg items-center gap-2 rounded-2xl border border-white/15 bg-[#0e1729] p-1.5"
          >
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Type to talk with Nova aloud…"
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-400 outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#5b6bff] text-white hover:bg-[#4e5df0] shrink-0"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>

      {/* Bottom Ergonomic Android Thumb Controls (White Pause/Mic + Coral-Orange End) */}
      <footer className="relative z-10 flex items-center justify-center gap-6 px-6 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setShowKeyboard((v) => !v)}
          className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
            showKeyboard
              ? 'border-sky-400 bg-sky-500/25 text-white'
              : 'border-white/15 bg-white/8 text-slate-300 hover:bg-white/15'
          }`}
          aria-label="Toggle keyboard input"
          title="Type instead"
        >
          <Keyboard className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handlePrimaryToggle}
          className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-950 shadow-[0_8px_30px_rgba(255,255,255,0.22)] transition-transform active:scale-95"
          aria-label={orbState === 'listening' || orbState === 'speaking' ? 'Pause' : 'Speak'}
        >
          {orbState === 'listening' || orbState === 'speaking' ? (
            <Pause className="h-7 w-7 fill-current" />
          ) : (
            <Mic className="h-7 w-7" />
          )}
        </button>

        <button
          type="button"
          onClick={handleEndLive}
          className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#f05a28] text-white shadow-[0_8px_30px_rgba(240,90,40,0.38)] transition-transform active:scale-95"
          aria-label="End Live Conversation"
        >
          <X className="h-7 w-7 stroke-[2.5]" />
        </button>
      </footer>
    </div>
  );
};
