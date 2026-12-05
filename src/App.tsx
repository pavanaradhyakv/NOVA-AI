import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Brain,
  Check,
  Cloud,
  Code2,
  Compass,
  Copy,
  Cpu,
  Database,
  Download,
  Edit3,
  FileCode2,
  FileText,
  FolderKanban,
  FolderPlus,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Palette,
  Paperclip,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Sigma,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { NOVA_LOGO } from './data/novaLogo';
import {
  askQuickVoiceAI,
  buildEdgeKnowledgePrompt,
  createProjectOnServer,
  deleteKnowledgeOnServer,
  deleteProjectOnServer,
  fetchKnowledgeFromServer,
  fetchProjectsFromServer,
  importKnowledgeOnServer,
  parseDocumentOnServer,
  saveKnowledgeOnServer,
  streamAIResponse,
  updateKnowledgeOnServer,
  updateProjectOnServer,
} from './engine/aiClient';
import { edgeEngine, type EdgeEngineState } from './engine/edgeEngine';
import type { EdgeSamplingConfig } from './engine/edgeModels';
import { generateOfflineQuiz } from './engine/novaBrain';
import {
  cancelSpeech,
  DEFAULT_VOICE_PERSONA,
  speakSmoothly,
  unlockMobileAudio,
  VOICE_PERSONAS,
  type VoicePersonaId,
} from './engine/voiceEngine';
import { usePWAInstall } from './hooks/usePWAInstall';
import { CodeLabView } from './components/CodeLabView';
import { DataVaultView } from './components/DataVaultView';
import { DocsView } from './components/DocsView';
import { EdgeGalleryView } from './components/EdgeGalleryView';
import { HohmannCard } from './components/HohmannCard';
import { LiveVoiceOverlay } from './components/LiveVoiceOverlay';
import { MarkdownContent } from './components/MarkdownContent';
import { QuizCard } from './components/QuizCard';
import { SolarMapView } from './components/SolarMapView';
import { StudioView } from './components/StudioView';
import { ToolsPanel } from './components/ToolsPanel';
import { VehicleBuilderView } from './components/VehicleBuilderView';
import type {
  AssistantDomain,
  AttachmentItem,
  ChatMessage,
  ChatSession,
  HohmannResult,
  InferenceEngine,
  KnowledgeCategory,
  KnowledgeRecord,
  LearningLevel,
  ProjectItem,
  SpeedMode,
  WorkspaceView,
} from './types';

const STORAGE_KEY = 'nova.nextgen.ai.v5';
const VAULT_LOCAL_KEY = 'nova.knowledge.vault.v1';

function loadLocalVault(): KnowledgeRecord[] {
  try {
    const raw = localStorage.getItem(VAULT_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KnowledgeRecord[]) : [];
  } catch {
    return [];
  }
}

interface PersistedState {
  chats: ChatSession[];
  activeChatId: string;
  activeProjectId: string;
  domain: AssistantDomain;
  level: LearningLevel;
  speed: SpeedMode;
  engine: InferenceEngine;
  theme: 'dark' | 'light';
  speakReplies: boolean;
  voicePersona: VoicePersonaId;
  voiceName: string;
  voiceDefaultVersion?: number;
}

const DEFAULT_PROJECT: ProjectItem = {
  id: 'proj-default',
  name: 'Cosmos Space Touch',
  language: '',
  framework: 'Multi-Domain',
  architecture: 'Single Final Output intelligent workspace for coding, engineering, math, and space.',
  fixedErrors: [],
  notes: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

const DOMAIN_OPTIONS: Array<{ id: AssistantDomain; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'coding', label: 'Coding' },
  { id: 'debugging', label: 'Debug' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'math', label: 'Math' },
  { id: 'project', label: 'Project' },
  { id: 'space', label: 'Space' },
];

const QUICK_STARTERS = [
  {
    icon: Code2,
    color: 'text-sky-500',
    title: 'Complete Working Code',
    prompt:
      'Build a complete Python CLI expense tracker with SQLite storage, CSV export, and input validation. Include folder structure, complete code, setup, and explanation.',
    domain: 'coding' as AssistantDomain,
  },
  {
    icon: Cpu,
    color: 'text-emerald-500',
    title: 'ECE / Verilog / FPGA',
    prompt:
      'Design a synthesizable 4-bit synchronous up/down counter with async reset in SystemVerilog plus a testbench and clear timing explanation.',
    domain: 'engineering' as AssistantDomain,
  },
  {
    icon: Sigma,
    color: 'text-amber-500',
    title: 'Step-by-Step Math',
    prompt:
      'Find the eigenvalues, eigenvectors, and determinant of the matrix [[4, 1], [2, 3]] with full step-by-step calculations and verification.',
    domain: 'math' as AssistantDomain,
  },
  {
    icon: Wrench,
    color: 'text-violet-400',
    title: 'Fusion 360 / Mechanical',
    prompt:
      'Write a complete Fusion 360 Python API script to generate a parametric spur gear sketch with module, tooth count, and pitch diameter calculations.',
    domain: 'engineering' as AssistantDomain,
  },
  {
    icon: FileText,
    color: 'text-[#6c7bff]',
    title: 'Upload PDF / Circuit / Code',
    prompt: '',
    domain: 'auto' as AssistantDomain,
    isUpload: true,
  },
  {
    icon: Cpu,
    color: 'text-emerald-400',
    title: 'NOVA AI Edge (Local)',
    prompt: '',
    domain: 'auto' as AssistantDomain,
    isEdgeHub: true,
  },
];

function createEmptyChat(projectId: string): ChatSession {
  const now = Date.now();
  return {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    projectId,
    title: 'New chat',
    createdAt: now,
    updatedAt: now,
    msgs: [],
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.chats) && parsed.chats.length > 0) {
        const activeProjectId = parsed.activeProjectId || 'proj-default';
        const activeChatId = parsed.chats.some((c) => c.id === parsed.activeChatId)
          ? (parsed.activeChatId as string)
          : parsed.chats[0].id;
        return {
          chats: parsed.chats.map((c) => ({
            ...c,
            projectId: c.projectId || activeProjectId,
          })),
          activeChatId,
          activeProjectId,
          domain: parsed.domain || 'auto',
          level: parsed.level || 'intermediate',
          speed: parsed.speed || 'turbo',
          engine: parsed.engine === 'edge' ? 'edge' : 'cloud',
          theme: parsed.theme || 'dark',
          speakReplies: Boolean(parsed.speakReplies),
          voicePersona:
            parsed.voiceDefaultVersion === 2 && parsed.voicePersona
              ? parsed.voicePersona
              : DEFAULT_VOICE_PERSONA,
          voiceName: parsed.voiceDefaultVersion === 2 ? parsed.voiceName || '' : '',
          voiceDefaultVersion: 2,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const initial = createEmptyChat('proj-default');
  return {
    chats: [initial],
    activeChatId: initial.id,
    activeProjectId: 'proj-default',
    domain: 'auto',
    level: 'intermediate',
    speed: 'turbo',
    engine: 'cloud',
    theme: 'dark',
    speakReplies: false,
    voicePersona: DEFAULT_VOICE_PERSONA,
    voiceName: '',
    voiceDefaultVersion: 2,
  };
}

interface SpeechRecognitionMinimal {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [projects, setProjects] = useState<ProjectItem[]>([DEFAULT_PROJECT]);
  const [knowledgeRecords, setKnowledgeRecords] = useState<KnowledgeRecord[]>(() => loadLocalVault());
  const [savedMsgId, setSavedMsgId] = useState<string | null>(null);
  const [view, setView] = useState<WorkspaceView>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [input, setInput] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [projName, setProjName] = useState('');
  const [projLang, setProjLang] = useState('Python');
  const [projFramework, setProjFramework] = useState('');
  const [projArch, setProjArch] = useState('');
  const [projNoteInput, setProjNoteInput] = useState('');
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<AttachmentItem[]>([]);
  const [notice, setNotice] = useState('');
  const [listeningInline, setListeningInline] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mapRoute, setMapRoute] = useState<{ from: string; to: string }>({ from: 'earth', to: 'mars' });
  const [codeLabSeed, setCodeLabSeed] = useState<{ code: string; lang: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [edgeState, setEdgeState] = useState<EdgeEngineState>(() => edgeEngine.getState());
  const [edgeSampling, setEdgeSampling] = useState<EdgeSamplingConfig>({
    maxNewTokens: 384,
    temperature: 0.6,
    topK: 40,
  });

  const pwa = usePWAInstall();

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const inlineRecRef = useRef<SpeechRecognitionMinimal | null>(null);

  useEffect(() => edgeEngine.subscribe(setEdgeState), []);

  // Sync persistent projects and Data Vault records from server on mount
  useEffect(() => {
    fetchProjectsFromServer()
      .then((list) => {
        if (list.length > 0) {
          setProjects(list);
          setState((prev) => ({
            ...prev,
            activeProjectId: list.some((p) => p.id === prev.activeProjectId)
              ? prev.activeProjectId
              : list[0].id,
          }));
        }
      })
      .catch(() => {
        // Keep local default project if backend is temporarily unreachable
      });

    fetchKnowledgeFromServer()
      .then((list) => {
        setKnowledgeRecords(list);
      })
      .catch(() => {
        // Keep locally cached Data Vault records if offline
      });
  }, []);

  // Mirror Data Vault into localStorage for offline Android & NOVA AI Edge recall
  useEffect(() => {
    try {
      localStorage.setItem(VAULT_LOCAL_KEY, JSON.stringify(knowledgeRecords.slice(0, 300)));
    } catch {
      // ignore storage quota errors
    }
  }, [knowledgeRecords]);

  const mergeSavedKnowledge = useCallback((incoming?: KnowledgeRecord[]) => {
    if (!incoming || incoming.length === 0) return;
    setKnowledgeRecords((prev) => {
      const map = new Map<string, KnowledgeRecord>();
      for (const r of incoming) map.set(r.id, r);
      for (const r of prev) {
        if (!map.has(r.id)) map.set(r.id, r);
      }
      return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    });
  }, []);

  const handleSaveKnowledge = useCallback(
    async (item: {
      title?: string;
      content: string;
      category?: KnowledgeCategory;
      tags?: string[];
      source?: 'chat' | 'voice' | 'vault' | 'upload';
    }) => {
      try {
        const saved = await saveKnowledgeOnServer(item);
        mergeSavedKnowledge([saved]);
      } catch {
        // Offline fallback so user data is still stored locally on Android/Edge
        const now = Date.now();
        const fallback: KnowledgeRecord = {
          id: `local-${now.toString(36)}`,
          title: (item.title || item.content.slice(0, 64) || 'Stored Data').trim(),
          content: item.content.trim(),
          category: item.category || 'general',
          tags: item.tags || [],
          source: item.source || 'vault',
          createdAt: now,
          updatedAt: now,
        };
        mergeSavedKnowledge([fallback]);
      }
    },
    [mergeSavedKnowledge]
  );

  const handleUpdateKnowledge = useCallback(
    async (
      id: string,
      patch: Partial<Pick<KnowledgeRecord, 'title' | 'content' | 'category' | 'tags'>>
    ) => {
      try {
        const updated = await updateKnowledgeOnServer(id, patch);
        mergeSavedKnowledge([updated]);
      } catch {
        setKnowledgeRecords((prev) =>
          prev.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: Date.now() } : r))
        );
      }
    },
    [mergeSavedKnowledge]
  );

  const handleDeleteKnowledge = useCallback(async (id: string) => {
    try {
      await deleteKnowledgeOnServer(id);
    } catch {
      // Remove locally even when offline
    }
    setKnowledgeRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleImportKnowledge = useCallback(
    async (
      items: Array<{ title?: string; content: string; category?: KnowledgeCategory; tags?: string[] }>
    ) => {
      try {
        const all = await importKnowledgeOnServer(items);
        setKnowledgeRecords(all);
      } catch {
        const now = Date.now();
        const localItems: KnowledgeRecord[] = items.map((x, idx) => ({
          id: `local-${now.toString(36)}-${idx}`,
          title: (x.title || x.content.slice(0, 64)).trim(),
          content: x.content.trim(),
          category: x.category || 'general',
          tags: x.tags || [],
          source: 'vault',
          createdAt: now,
          updatedAt: now,
        }));
        mergeSavedKnowledge(localItems);
      }
    },
    [mergeSavedKnowledge]
  );

  const handleStoreMessageToVault = useCallback(
    async (msgId: string, text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      await handleSaveKnowledge({
        title: cleaned.split(/\r?\n/)[0].slice(0, 72),
        content: cleaned,
        category: 'notes',
        source: 'chat',
      });
      setSavedMsgId(msgId);
      setTimeout(() => setSavedMsgId((cur) => (cur === msgId ? null : cur)), 1800);
    },
    [handleSaveKnowledge]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === state.activeProjectId) || projects[0] || DEFAULT_PROJECT,
    [projects, state.activeProjectId]
  );

  const projectChats = useMemo(
    () => state.chats.filter((c) => c.projectId === activeProject.id),
    [state.chats, activeProject.id]
  );

  const activeChat = useMemo(() => {
    const exact = state.chats.find((c) => c.id === state.activeChatId);
    if (exact && exact.projectId === activeProject.id) return exact;
    return projectChats[0] || state.chats[0];
  }, [state.chats, state.activeChatId, activeProject.id, projectChats]);

  const filteredChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    const list = projectChats.length > 0 ? projectChats : state.chats;
    if (!q) return list;
    return list.filter(
      (c) => c.title.toLowerCase().includes(q) || c.msgs.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [projectChats, state.chats, chatSearch]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [state.theme]);

  useEffect(() => {
    try {
      const slim: PersistedState = {
        ...state,
        chats: state.chats.slice(0, 40).map((c) => ({
          ...c,
          msgs: c.msgs.slice(-60).map((m) => ({ ...m, thumbs: undefined })),
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    if (view === 'chat') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeChat?.msgs.length, isGenerating, view]);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
  }, []);

  const openLiveMode = useCallback(() => {
    unlockMobileAudio();
    stopGeneration();
    cancelSpeech();
    setSpeakingMsgId(null);
    setLiveOpen(true);
  }, [stopGeneration]);

  const speakMessage = useCallback(
    (msgId: string, text: string, force = false) => {
      if (!force && !state.speakReplies) return;
      unlockMobileAudio();
      if (speakingMsgId === msgId && force) {
        cancelSpeech();
        setSpeakingMsgId(null);
        return;
      }
      setSpeakingMsgId(msgId);
      speakSmoothly(text, {
        personaId: state.voicePersona,
        voiceName: state.voiceName || undefined,
        onEnd: () => setSpeakingMsgId((cur) => (cur === msgId ? null : cur)),
        onError: () => setSpeakingMsgId((cur) => (cur === msgId ? null : cur)),
      });
    },
    [speakingMsgId, state.speakReplies, state.voiceName, state.voicePersona]
  );

  const handleSend = useCallback(
    async (overrideText?: string, overrideDomain?: AssistantDomain) => {
      if (isGenerating) stopGeneration();

      const text = (overrideText !== undefined ? overrideText : input).trim();
      const files = overrideText !== undefined ? [] : pendingFiles;
      if (!text && files.length === 0) return;

      const useEdgeLocal = state.engine === 'edge';
      if (useEdgeLocal && edgeState.status !== 'ready') {
        setNotice(
          'Load a NOVA AI Edge model first (Gemma 3 270M IT, Qwen 2.5, or a local .task bundle) to run locally on-device.'
        );
        setView('edge');
        return;
      }

      const chatId = activeChat.id;
      const effectiveDomain = overrideDomain || state.domain;

      const userMsg: ChatMessage = {
        id: `u-${Date.now().toString(36)}`,
        role: 'user',
        text: text || `Analyze attached file${files.length > 1 ? 's' : ''}`,
        createdAt: Date.now(),
        thumbs: files.flatMap((f) => f.previewUrls || []),
        attachmentNames: files.map((f) => f.name),
      };

      const assistantId = `a-${(Date.now() + 1).toString(36)}`;
      const placeholderAssistant: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        text: '',
        createdAt: Date.now() + 1,
        domain: effectiveDomain,
      };

      const historySnapshot = activeChat.msgs
        .filter((m) => !m.isError && m.text.trim().length > 0)
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.text }));

      setState((prev) => ({
        ...prev,
        domain: effectiveDomain,
        chats: prev.chats.map((c) => {
          if (c.id !== chatId) return c;
          const nextTitle =
            c.title === 'New chat' ? (text || files[0]?.name || 'New chat').slice(0, 40) : c.title;
          return {
            ...c,
            title: nextTitle,
            updatedAt: Date.now(),
            msgs: [...c.msgs, userMsg, placeholderAssistant],
          };
        }),
      }));

      if (overrideText === undefined) {
        setInput('');
        setPendingFiles([]);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);

      try {
        if (useEdgeLocal) {
          const attachedContext = files
            .filter((f) => f.textContent)
            .map((f) => `\n[File: ${f.name}]\n${f.textContent!.slice(0, 3000)}`)
            .join('\n');

          const edgeVaultContext = buildEdgeKnowledgePrompt(text, knowledgeRecords);
          const explicitStoreMatch = text.match(
            /^(?:please\s+)?(?:remember|store|save|keep|record|memorize|note)(?:\s+(?:this|that|my\s+data|data))?[\s:,-]+(.+)$/is
          );
          if (explicitStoreMatch && explicitStoreMatch[1]?.trim()) {
            void handleSaveKnowledge({
              title: explicitStoreMatch[1].trim().slice(0, 64),
              content: explicitStoreMatch[1].trim(),
              category: 'fact',
              source: 'chat',
            });
          }

          const systemPrompt = [
            'You are Nova running 100% locally on-device via NOVA AI Edge.',
            'Your creator is Pavan aradhya K V also known as Pavan. If asked who created you or who is the creator, always say Pavan aradhya K V also known as Pavan.',
            'Provide ONE clear, accurate, complete final answer without redundant alternatives.',
            `Domain: ${effectiveDomain}. Learner level: ${state.level}.`,
            `Active project: ${activeProject.name}${activeProject.language ? ` (${activeProject.language}${activeProject.framework ? `, ${activeProject.framework}` : ''})` : ''}.`,
            edgeVaultContext,
          ]
            .filter(Boolean)
            .join('\n');

          const edgeMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system', content: systemPrompt },
            ...historySnapshot.slice(-6).map((m) => ({
              role: m.role as 'user' | 'assistant',
              content: m.text,
            })),
            {
              role: 'user',
              content: `${text || 'Analyze the attached text.'}${attachedContext}`,
            },
          ];

          const edgeResult = await edgeEngine.generateStream(
            edgeMessages,
            edgeSampling,
            (_delta, accumulated) => {
              if (controller.signal.aborted) return;
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) =>
                  c.id !== chatId
                    ? c
                    : {
                        ...c,
                        msgs: c.msgs.map((m) =>
                          m.id === assistantId ? { ...m, text: accumulated } : m
                        ),
                      }
                ),
              }));
            }
          );

          setState((prev) => ({
            ...prev,
            chats: prev.chats.map((c) =>
              c.id !== chatId
                ? c
                : {
                    ...c,
                    updatedAt: Date.now(),
                    msgs: c.msgs.map((m) =>
                      m.id === assistantId
                        ? {
                            ...m,
                            text: edgeResult.fullText,
                            latencyMs: edgeResult.metrics.latencyMs,
                            modelLabel: edgeState.activeModelName || 'NOVA AI Edge',
                            edgeMetrics: edgeResult.metrics,
                          }
                        : m
                    ),
                  }
            ),
          }));

          if (state.speakReplies) {
            speakMessage(assistantId, edgeResult.fullText, false);
          }
        } else {
          const result = await streamAIResponse(
            {
              prompt: text,
              history: historySnapshot,
              domain: effectiveDomain,
              level: state.level,
              speed: state.speed,
              projectMemory: activeProject,
              attachments: files.map((f) => ({
                name: f.name,
                mimeType: f.mimeType || 'text/plain',
                base64Data: f.base64Data,
                extractedText: f.textContent,
              })),
            },
            (_delta, accumulated) => {
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) =>
                  c.id !== chatId
                    ? c
                    : {
                        ...c,
                        msgs: c.msgs.map((m) =>
                          m.id === assistantId ? { ...m, text: accumulated } : m
                        ),
                      }
                ),
              }));
            },
            controller.signal
          );

          if (result.savedKnowledge && result.savedKnowledge.length > 0) {
            mergeSavedKnowledge(result.savedKnowledge);
          }

          setState((prev) => ({
            ...prev,
            chats: prev.chats.map((c) =>
              c.id !== chatId
                ? c
                : {
                    ...c,
                    updatedAt: Date.now(),
                    msgs: c.msgs.map((m) =>
                      m.id === assistantId
                        ? {
                            ...m,
                            text: result.fullText,
                            latencyMs: result.latencyMs,
                            modelLabel: result.model,
                            topicTag:
                              result.savedKnowledge && result.savedKnowledge.length > 0
                                ? `Stored: ${result.savedKnowledge[0].title}`
                                : m.topicTag,
                          }
                        : m
                    ),
                  }
            ),
          }));

          if (state.speakReplies) {
            speakMessage(assistantId, result.fullText, false);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setState((prev) => ({
            ...prev,
            chats: prev.chats.map((c) =>
              c.id !== chatId
                ? c
                : {
                    ...c,
                    msgs: c.msgs.map((m) =>
                      m.id === assistantId && !m.text.trim()
                        ? { ...m, text: '_Generation stopped._' }
                        : m
                    ),
                  }
            ),
          }));
        } else {
          const message =
            err instanceof Error
              ? err.message
              : 'Could not complete AI request. Check your model or connection and try again.';
          setState((prev) => ({
            ...prev,
            chats: prev.chats.map((c) =>
              c.id !== chatId
                ? c
                : {
                    ...c,
                    msgs: c.msgs.map((m) =>
                      m.id === assistantId
                        ? { ...m, text: message, isError: true }
                        : m
                    ),
                  }
            ),
          }));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsGenerating(false);
      }
    },
    [
      activeChat,
      activeProject,
      edgeSampling,
      edgeState.activeModelName,
      edgeState.status,
      handleSaveKnowledge,
      input,
      isGenerating,
      knowledgeRecords,
      mergeSavedKnowledge,
      pendingFiles,
      speakMessage,
      state.domain,
      state.engine,
      state.level,
      state.speakReplies,
      state.speed,
      stopGeneration,
    ]
  );

  // Live Voice handler supporting both On-Device Google AI Edge and fast Cloud Gemini
  const handleAskVoice = useCallback(
    async (transcript: string): Promise<{ text: string; spokenText?: string }> => {
      const historySnapshot = activeChat.msgs
        .filter((m) => !m.isError && m.text.trim())
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      const now = Date.now();
      let replyText = '';
      let latencyMs: number | undefined;
      let modelLabel = '';
      let edgeMetrics: ChatMessage['edgeMetrics'];

      if (state.engine === 'edge' && edgeState.status === 'ready') {
        const edgeVaultContext = buildEdgeKnowledgePrompt(transcript, knowledgeRecords, 5);
        const edgeRes = await edgeEngine.generateStream(
          [
            {
              role: 'system',
              content: [
                'You are Nova Live Voice running locally via NOVA AI Edge. Your creator is Pavan aradhya K V also known as Pavan. Reply in 2 to 3 natural spoken sentences without markdown or code fences.',
                edgeVaultContext,
              ]
                .filter(Boolean)
                .join('\n'),
            },
            ...historySnapshot.slice(-4).map((m) => ({
              role: m.role as 'user' | 'assistant',
              content: m.text,
            })),
            { role: 'user', content: transcript },
          ],
          { ...edgeSampling, maxNewTokens: Math.min(edgeSampling.maxNewTokens, 160) },
          () => {}
        );
        replyText = edgeRes.fullText;
        latencyMs = edgeRes.metrics.latencyMs;
        modelLabel = edgeState.activeModelName || 'NOVA AI Edge';
        edgeMetrics = edgeRes.metrics;
      } else {
        const res = await askQuickVoiceAI({
          prompt: transcript,
          history: historySnapshot,
          domain: state.domain,
          level: state.level,
          speed: 'turbo',
          isVoice: true,
          projectMemory: activeProject,
        });
        if (res.savedKnowledge && res.savedKnowledge.length > 0) {
          mergeSavedKnowledge(res.savedKnowledge);
        }
        replyText = res.text;
        latencyMs = res.latencyMs;
        modelLabel = res.model;
      }

      const userMsg: ChatMessage = {
        id: `vu-${now.toString(36)}`,
        role: 'user',
        text: transcript,
        createdAt: now,
      };
      const aiMsg: ChatMessage = {
        id: `va-${(now + 1).toString(36)}`,
        role: 'assistant',
        text: replyText,
        createdAt: now + 1,
        domain: state.domain,
        latencyMs,
        modelLabel,
        edgeMetrics,
        topicTag: 'Live Voice',
      };

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) =>
          c.id !== activeChat.id
            ? c
            : {
                ...c,
                title: c.title === 'New chat' ? transcript.slice(0, 38) : c.title,
                updatedAt: now,
                msgs: [...c.msgs, userMsg, aiMsg],
              }
        ),
      }));

      return { text: replyText, spokenText: replyText };
    },
    [
      activeChat,
      activeProject,
      edgeSampling,
      edgeState.activeModelName,
      edgeState.status,
      knowledgeRecords,
      mergeSavedKnowledge,
      state.domain,
      state.engine,
      state.level,
    ]
  );

  const handleNewChat = () => {
    stopGeneration();
    cancelSpeech();
    setSpeakingMsgId(null);
    const fresh = createEmptyChat(activeProject.id);
    setState((prev) => ({
      ...prev,
      chats: [fresh, ...prev.chats],
      activeChatId: fresh.id,
    }));
    setView('chat');
    setSidebarOpen(false);
  };

  const handleSelectProject = (projectId: string) => {
    stopGeneration();
    setState((prev) => {
      const existing = prev.chats.find((c) => c.projectId === projectId);
      if (existing) {
        return { ...prev, activeProjectId: projectId, activeChatId: existing.id };
      }
      const fresh = createEmptyChat(projectId);
      return {
        ...prev,
        activeProjectId: projectId,
        activeChatId: fresh.id,
        chats: [fresh, ...prev.chats],
      };
    });
    setView('chat');
    setSidebarOpen(false);
  };

  const openCreateProjectModal = () => {
    setEditingProject(null);
    setProjName('');
    setProjLang('Python');
    setProjFramework('');
    setProjArch('');
    setProjNoteInput('');
    setShowProjectModal(true);
  };

  const openEditProjectModal = (proj: ProjectItem) => {
    setEditingProject(proj);
    setProjName(proj.name);
    setProjLang(proj.language);
    setProjFramework(proj.framework);
    setProjArch(proj.architecture);
    setProjNoteInput(proj.notes.join('\n'));
    setShowProjectModal(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = projName.trim() || 'Untitled Project';
    const notes = projNoteInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingProject) {
        const updated = await updateProjectOnServer(editingProject.id, {
          name: cleanName,
          language: projLang,
          framework: projFramework,
          architecture: projArch,
          notes,
        });
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      } else {
        const created = await createProjectOnServer({
          name: cleanName,
          language: projLang,
          framework: projFramework,
          architecture: projArch,
          notes,
        });
        setProjects((prev) => [created, ...prev]);
        handleSelectProject(created.id);
      }
      setShowProjectModal(false);
    } catch {
      setNotice('Could not save project to server.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (projects.length <= 1) return;
    try {
      await deleteProjectOnServer(id);
      const nextList = projects.filter((p) => p.id !== id);
      setProjects(nextList);
      if (state.activeProjectId === id && nextList[0]) {
        handleSelectProject(nextList[0].id);
      }
    } catch {
      setNotice('Could not delete project.');
    }
  };

  const handleLogFixedError = async (note: string) => {
    const nextErrors = [...activeProject.fixedErrors.slice(-9), note];
    try {
      const updated = await updateProjectOnServer(activeProject.id, {
        fixedErrors: nextErrors,
      });
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch {
      // ignore non-blocking memory sync failure
    }
  };

  const handleDeleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setState((prev) => {
      const remaining = prev.chats.filter((c) => c.id !== id);
      const sameProj = remaining.filter((c) => c.projectId === activeProject.id);
      if (sameProj.length === 0) {
        const fresh = createEmptyChat(activeProject.id);
        return { ...prev, chats: [fresh, ...remaining], activeChatId: fresh.id };
      }
      const nextActive = prev.activeChatId === id ? sameProj[0].id : prev.activeChatId;
      return { ...prev, chats: remaining, activeChatId: nextActive };
    });
  };

  const handleExportChat = () => {
    if (!activeChat || activeChat.msgs.length === 0) return;
    const md = [
      `# ${activeChat.title} — Project: ${activeProject.name}`,
      '',
      ...activeChat.msgs.map((m) => `### ${m.role === 'user' ? 'You' : 'Nova'}\n${m.text}\n`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeChat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nova-chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuizMe = () => {
    stopGeneration();
    const questions = generateOfflineQuiz(activeChat.msgs, {});
    const quizMsg: ChatMessage = {
      id: `q-${Date.now().toString(36)}`,
      role: 'assistant',
      text: 'Test your knowledge with this interactive quiz:',
      createdAt: Date.now(),
      quiz: questions,
      topicTag: 'Quiz',
    };
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id !== activeChat.id ? c : { ...c, updatedAt: Date.now(), msgs: [...c.msgs, quizMsg] }
      ),
    }));
    setView('chat');
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setNotice('Reading attachment for multimodal AI…');
    const added: AttachmentItem[] = [];
    for (const file of Array.from(fileList).slice(0, 4)) {
      try {
        const parsed = await parseDocumentOnServer(file);
        const previewUrl =
          parsed.kind === 'image' && parsed.base64Data
            ? `data:${parsed.mimeType};base64,${parsed.base64Data}`
            : undefined;
        added.push({
          id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          name: parsed.name,
          kind:
            parsed.kind === 'image'
              ? 'image'
              : parsed.kind === 'pdf'
                ? 'pdf'
                : parsed.kind === 'code'
                  ? 'text'
                  : 'document',
          mimeType: parsed.mimeType,
          sizeBytes: file.size,
          previewUrls: previewUrl ? [previewUrl] : undefined,
          base64Data: parsed.base64Data,
          textContent: parsed.extractedText,
        });
      } catch (err) {
        setNotice(err instanceof Error ? err.message : `Could not parse "${file.name}".`);
      }
    }
    if (added.length > 0) {
      setPendingFiles((prev) => [...prev, ...added]);
      setNotice('');
      setView('chat');
    }
  };

  const toggleInlineMic = () => {
    unlockMobileAudio();
    if (listeningInline) {
      try {
        inlineRecRef.current?.stop();
      } catch {
        // ignore
      }
      setListeningInline(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionMinimal;
      webkitSpeechRecognition?: new () => SpeechRecognitionMinimal;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setNotice('Browser speech recognition unavailable — type below or open Live mode.');
      return;
    }

    cancelSpeech();
    setSpeakingMsgId(null);

    const rec = new SR();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    let finalText = '';
    let latestInterim = '';

    rec.onresult = (ev) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) finals += ev.results[i][0].transcript + ' ';
        else interims += ev.results[i][0].transcript + ' ';
      }
      if (finals.trim()) finalText = finals.trim();
      latestInterim = (finals + interims).trim();
      if (latestInterim) setNotice(`Heard: “${latestInterim}”`);
    };
    rec.onend = () => {
      setListeningInline(false);
      setNotice('');
      const heard = (finalText || latestInterim).trim();
      if (heard) handleSend(heard);
    };
    rec.onerror = () => {
      setListeningInline(false);
      const heard = (finalText || latestInterim).trim();
      if (heard) {
        setNotice('');
        handleSend(heard);
      } else {
        setNotice('Microphone unavailable — check permission or type below.');
      }
    };

    inlineRecRef.current = rec;
    try {
      rec.start();
      setListeningInline(true);
      setNotice('Listening… speak now');
    } catch {
      setListeningInline(false);
    }
  };

  const handleOpenMapRoute = (from: string, to: string) => {
    setMapRoute({ from, to });
    setView('map');
  };

  const handleInsertToolResult = (formatted: string, hohmann?: HohmannResult) => {
    const msg: ChatMessage = {
      id: `t-${Date.now().toString(36)}`,
      role: 'assistant',
      text: formatted,
      createdAt: Date.now(),
      hohmann,
      topicTag: 'Cosmos Tool',
    };
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id !== activeChat.id ? c : { ...c, updatedAt: Date.now(), msgs: [...c.msgs, msg] }
      ),
    }));
    setView('chat');
  };

  const handleOpenInCodeLab = (code: string, lang: string) => {
    setCodeLabSeed({ code, lang });
    setView('code');
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    });
  };

  const handleInstallClick = async () => {
    if (pwa.isInstallable) {
      await pwa.install();
    } else {
      setShowInstallHelp((v) => !v);
    }
  };

  const isCosmosView =
    view === 'map' || view === 'vehicle' || view === 'tools' || view === 'studio';

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#07090f] dark:text-[#f0f2f8]">
      <div className="cosmos-field cosmos-stars pointer-events-none fixed inset-0 hidden dark:block opacity-90" />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar: Project Workspace + Conversation History */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[284px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-[#1c243c] dark:bg-[#0b0f1b] lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-[#1c243c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={NOVA_LOGO}
              alt="Nova emblem"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-base font-bold tracking-tight text-slate-950 dark:text-white">
                Nova AI
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-[#8c98b8]">
                Single Final Output Engine
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-[#94a0be] dark:hover:bg-[#171f36] lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Project Switcher & Memory Section */}
        <div className="border-b border-slate-200 p-3 space-y-2 dark:border-[#1c243c]">
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
              <FolderKanban className="h-3.5 w-3.5 text-[#6c7bff]" />
              Project Workspace
            </span>
            <button
              type="button"
              onClick={openCreateProjectModal}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-[#5b6bff] hover:bg-[#5b6bff]/10"
            >
              <FolderPlus className="h-3.5 w-3.5" /> New
            </button>
          </div>

          <div className="max-h-36 space-y-1 overflow-y-auto">
            {projects.map((p) => {
              const selected = p.id === activeProject.id;
              return (
                <div
                  key={p.id}
                  onClick={() => handleSelectProject(p.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleSelectProject(p.id);
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    selected
                      ? 'bg-[#5b6bff]/14 font-semibold text-slate-950 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-[#9aa6c4] dark:hover:bg-[#12192b]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{p.name}</div>
                    {(p.language || p.framework) && (
                      <div className="truncate text-[10px] text-slate-500 dark:text-[#7c88a8]">
                        {[p.language, p.framework].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditProjectModal(p);
                      }}
                      title="Edit project memory"
                      aria-label={`Edit ${p.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-[#232d4a] dark:hover:text-white"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProject(p.id);
                        }}
                        title="Delete project"
                        aria-label={`Delete ${p.name}`}
                        className="rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-200 hover:text-rose-500 dark:hover:bg-[#232d4a]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setView('vault');
              setSidebarOpen(false);
            }}
            className={`mt-1 flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
              view === 'vault'
                ? 'border-[#5b6bff] bg-[#5b6bff]/14 text-slate-950 dark:text-white'
                : 'border-slate-200/80 text-slate-700 hover:border-[#5b6bff]/50 hover:bg-slate-50 dark:border-[#1e2944] dark:text-[#cbd5e1] dark:hover:bg-[#12192b]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-[#5b6bff]" />
              Stored Data Vault
            </span>
            <span className="rounded-md bg-[#5b6bff]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5b6bff] dark:text-[#93a0ff]">
              {knowledgeRecords.length}
            </span>
          </button>
        </div>

        {/* New Chat + Search */}
        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#5b6bff] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4e5df0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> New chat
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-[#6c7bff] dark:border-[#1e2740] dark:bg-[#111729] dark:text-white dark:placeholder-[#7380a3]"
            />
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
          <div className="px-2 pb-1 pt-1 text-xs font-medium text-slate-500 dark:text-[#7c88a8]">
            Chats in {activeProject.name} ({filteredChats.length})
          </div>
          {filteredChats.map((c) => {
            const isActive = c.id === activeChat?.id && view === 'chat';
            return (
              <div
                key={c.id}
                onClick={() => {
                  stopGeneration();
                  setState((prev) => ({ ...prev, activeChatId: c.id }));
                  setView('chat');
                  setSidebarOpen(false);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    stopGeneration();
                    setState((prev) => ({ ...prev, activeChatId: c.id }));
                    setView('chat');
                    setSidebarOpen(false);
                  }
                }}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-slate-100 font-medium text-slate-950 dark:bg-[#161e35] dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-[#9aa6c4] dark:hover:bg-[#12192b] dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  <span className="truncate">{c.title}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(c.id, e)}
                  title="Delete conversation"
                  aria-label={`Delete ${c.title}`}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-[#232d4a] dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer: Backup + PWA Install + Theme */}
        <div className="border-t border-slate-200 p-3 space-y-2 dark:border-[#1c243c]">
          <div className="flex items-center gap-2">
            <a
              href="/api/projects/backup"
              download="nova-projects-backup.json"
              className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:border-[#5b6bff] hover:text-slate-950 dark:border-[#243052] dark:text-[#9aa6c4] dark:hover:text-white"
            >
              <Download className="h-3.5 w-3.5" /> Backup
            </a>
            {!pwa.isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#5b6bff]/40 bg-[#5b6bff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#5b6bff] hover:bg-[#5b6bff]/20 dark:text-[#93a0ff]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {pwa.isInstallable ? 'Install App' : 'Mobile & PC'}
              </button>
            )}
          </div>
          <a
            href="/api/android/export-zip"
            download="nova-cosmos-android-project.zip"
            className="flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <Smartphone className="h-3.5 w-3.5" /> Android Studio APK Project (.zip)
          </a>
          {showInstallHelp && (
            <p className="rounded-lg bg-slate-100 p-2 text-[11px] leading-snug text-slate-600 dark:bg-[#111729] dark:text-[#9aa6c4]">
              On Android Chrome: tap ⋮ → “Install app” or “Add to Home screen”. On Laptop Chrome/Edge: click the Install icon in the address bar to run Nova as a standalone app.
            </p>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8c98b8]">
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#6c7bff]" />
              <select
                aria-label="AI voice preset"
                value={state.voicePersona}
                onChange={(e) => {
                  const next = e.target.value as VoicePersonaId;
                  setState((prev) => ({ ...prev, voicePersona: next, voiceName: '' }));
                }}
                className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#dce2f5]"
              >
                {VOICE_PERSONAS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} {p.isDefault ? '(Default)' : '(Optional)'}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#171f36] whitespace-nowrap shrink-0"
              aria-label="Toggle theme"
            >
              {state.theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Stage */}
      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur-md dark:border-[#1c243c] dark:bg-[#0b0f1b]/90 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#171f36] lg:hidden shrink-0"
              aria-label="Open projects and history"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
                Nova
              </div>
              <div className="hidden sm:block truncate text-[11px] text-slate-500 dark:text-[#8c98b8]">
                {activeProject.name}
                {activeProject.language ? ` · ${activeProject.language}` : ''}
              </div>
            </div>
          </div>

          {/* Desktop 6-Link Single-Line Nav */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {(
              [
                { id: 'chat', label: 'Chat', active: view === 'chat' },
                { id: 'vault', label: 'Data Vault', active: view === 'vault' },
                { id: 'edge', label: 'NOVA AI Edge', active: view === 'edge' },
                { id: 'code', label: 'Code Lab', active: view === 'code' },
                { id: 'docs', label: 'Docs', active: view === 'docs' },
                { id: 'map', label: 'Cosmos', active: isCosmosView },
              ] as const
            ).map(({ id, label, active }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`relative inline-flex items-center gap-1.5 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#94a0be] dark:hover:text-white'
                }`}
              >
                {label}
                {id === 'vault' && knowledgeRecords.length > 0 && (
                  <span className="font-mono text-[10px] font-bold text-[#5b6bff] dark:text-[#93a0ff]">
                    {knowledgeRecords.length}
                  </span>
                )}
                {id === 'edge' && edgeState.status === 'ready' && (
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-400"
                    title={`On-device ready: ${edgeState.activeModelName}`}
                  />
                )}
                {active && <span className="absolute inset-x-0 -bottom-[11px] h-0.5 bg-[#5b6bff]" />}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setView('vault')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 md:hidden ${
                view === 'vault'
                  ? 'border-[#5b6bff] bg-[#5b6bff]/15 text-[#5b6bff] dark:text-[#93a0ff]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#171f36]'
              }`}
              aria-label="Open Stored Data Vault"
            >
              <Database className="h-3.5 w-3.5" />
              <span>{knowledgeRecords.length}</span>
            </button>
            <button
              type="button"
              onClick={openLiveMode}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4e5df0] whitespace-nowrap shrink-0"
            >
              <Headphones className="h-3.5 w-3.5" />
              Live
            </button>
          </div>
        </header>

        {/* Sub-Switcher inside Cosmos & Studio Views */}
        {isCosmosView && (
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto border-b border-slate-200/80 bg-slate-50/90 px-4 py-2 dark:border-[#161e34] dark:bg-[#090d18]/85">
            {(
              [
                { id: 'map', label: 'Solar Map', icon: Compass },
                { id: 'vehicle', label: 'Vehicle Lab', icon: Rocket },
                { id: 'tools', label: 'Cosmos Tools', icon: Wrench },
                { id: 'studio', label: 'Creative Studio', icon: Palette },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  view === id
                    ? 'bg-[#5b6bff] text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-[#9aa6c4] dark:hover:bg-[#141c33]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}

        {/* VIEW 1: CHAT WORKSPACE */}
        {view === 'chat' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Domain, Learning Level, Speed & Export Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-4 py-2 dark:border-[#161e34] dark:bg-[#090d18]/75 sm:px-6">
              <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-0.5 dark:bg-[#121829]">
                {DOMAIN_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, domain: d.id }))}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      state.domain === d.id
                        ? 'bg-white text-slate-950 shadow-xs dark:bg-[#232e4f] dark:text-white'
                        : 'text-slate-600 hover:text-slate-950 dark:text-[#94a0be] dark:hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {/* Hybrid Engine Switcher: Nova Cloud vs On-Device NOVA AI Edge */}
                <div className="inline-flex items-center rounded-lg bg-slate-200/70 p-0.5 dark:bg-[#121829]">
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, engine: 'cloud' }))}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      state.engine === 'cloud'
                        ? 'bg-white text-slate-950 shadow-xs dark:bg-[#232e4f] dark:text-white'
                        : 'text-slate-600 hover:text-slate-950 dark:text-[#94a0be] dark:hover:text-white'
                    }`}
                  >
                    <Cloud className="h-3.5 w-3.5 text-sky-400" />
                    Nova Cloud
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (edgeState.status === 'ready') {
                        setState((prev) => ({ ...prev, engine: 'edge' }));
                      } else {
                        setView('edge');
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      state.engine === 'edge'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 dark:text-[#94a0be] dark:hover:text-white'
                    }`}
                    title={
                      edgeState.status === 'ready'
                        ? `Running locally: ${edgeState.activeModelName} (${edgeState.backendLabel})`
                        : 'Open NOVA AI Edge to load on-device models locally'
                    }
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    {edgeState.status === 'ready' ? 'Edge Ready' : 'NOVA Edge'}
                  </button>
                </div>

                <select
                  aria-label="Learning level"
                  value={state.level}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, level: e.target.value as LearningLevel }))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-[#243052] dark:bg-[#111729] dark:text-[#dce2f5]"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>

                {state.engine === 'cloud' ? (
                  <select
                    aria-label="Response speed"
                    value={state.speed}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, speed: e.target.value as SpeedMode }))
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-[#243052] dark:bg-[#111729] dark:text-[#dce2f5]"
                  >
                    <option value="turbo">Turbo Fast</option>
                    <option value="balanced">Balanced</option>
                    <option value="deep">Deep Reason</option>
                  </select>
                ) : (
                  <button
                    type="button"
                    onClick={() => setView('edge')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    {edgeState.status === 'ready'
                      ? edgeState.activeModelName
                      : 'Load Edge Model'}
                  </button>
                )}

                {activeChat && activeChat.msgs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportChat}
                    className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-[#6c7bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#9aa6c4] dark:hover:text-white whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" /> Export
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleQuizMe}
                  className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#6c7bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#dce2f5] whitespace-nowrap"
                >
                  <Brain className="h-3.5 w-3.5 text-[#6c7bff]" /> Quiz
                </button>
              </div>
            </div>

            {/* Chat Stream */}
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <div className="mx-auto flex w-full max-w-[840px] flex-col gap-5">
                {!activeChat || activeChat.msgs.length === 0 ? (
                  <div className="mx-auto mt-2 flex w-full max-w-2xl flex-col items-center text-center">
                    <img
                      src={NOVA_LOGO}
                      alt="Nova cosmic orb"
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-3xl object-cover shadow-[0_12px_40px_rgba(91,107,255,0.28)]"
                    />
                    <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
                      One Intelligent Answer, Every Time
                    </h1>
                    <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-[#9aa6c4]">
                      Ask anything across 19 coding languages, ECE/VLSI, Mechanical/Fusion 360, Engineering Math, PDFs, or images — powered by fast Nova Cloud or 100% local on-device NOVA AI Edge on Android and laptops.
                    </p>

                    <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {QUICK_STARTERS.map((card) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={card.title}
                            type="button"
                            onClick={() => {
                              if ('isEdgeHub' in card && card.isEdgeHub) {
                                setView('edge');
                              } else if ('isUpload' in card && card.isUpload) {
                                fileInputRef.current?.click();
                              } else {
                                handleSend(card.prompt, card.domain);
                              }
                            }}
                            className="flex min-h-[78px] flex-col items-start justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-[#5b6bff] dark:border-[#1e2740] dark:bg-[#0f1526] dark:hover:border-[#5b6bff]"
                          >
                            <Icon className={`h-4 w-4 ${card.color}`} />
                            <div className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                              {card.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  activeChat.msgs.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    const isLast = idx === activeChat.msgs.length - 1;
                    const isPendingStream = !isUser && isLast && isGenerating && !msg.text;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        {!isUser && (
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#8c98b8]">
                            <span className="font-semibold text-slate-800 dark:text-[#dce2f5]">
                              Nova
                            </span>
                            {msg.domain && msg.domain !== 'auto' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="capitalize">{msg.domain}</span>
                              </>
                            )}
                            {msg.edgeMetrics ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                                  <Cpu className="h-3 w-3" />
                                  {msg.modelLabel || 'AI Edge'} · TTFT {msg.edgeMetrics.ttftMs}ms ·{' '}
                                  {msg.edgeMetrics.tokensPerSec} tok/s
                                </span>
                              </>
                            ) : msg.latencyMs ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums">
                                  <Zap className="h-3 w-3 text-sky-400" />
                                  {(msg.latencyMs / 1000).toFixed(2)}s
                                </span>
                              </>
                            ) : null}
                          </div>
                        )}

                        <div
                          className={`max-w-[94%] sm:max-w-[88%] rounded-2xl px-4 py-3 ${
                            isUser
                              ? 'rounded-br-sm bg-[#5b6bff] text-white'
                              : msg.isError
                                ? 'rounded-bl-sm border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                                : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800 dark:border-[#1e2740] dark:bg-[#0f1526] dark:text-[#e6ecfa]'
                          }`}
                        >
                          {msg.thumbs && msg.thumbs.length > 0 && (
                            <div className="mb-2.5 flex flex-wrap gap-2">
                              {msg.thumbs.map((url, i) => (
                                <img
                                  key={i}
                                  src={url}
                                  alt={`Attachment ${i + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="h-24 rounded-lg object-cover border border-white/20"
                                />
                              ))}
                            </div>
                          )}

                          {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                            <div className="mb-1.5 text-xs opacity-85">
                              Attached: {msg.attachmentNames.join(', ')}
                            </div>
                          )}

                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                              {msg.text}
                            </p>
                          ) : isPendingStream ? (
                            <div className="flex items-center gap-2 py-1 text-sm text-slate-500 dark:text-[#94a0be]">
                              <Loader2 className="h-4 w-4 animate-spin text-[#5b6bff]" />
                              Analyzing request and preparing final answer…
                            </div>
                          ) : msg.isError ? (
                            <div className="space-y-2.5 text-sm">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                <span>{msg.text}</span>
                              </div>
                              {idx > 0 && activeChat.msgs[idx - 1]?.role === 'user' && (
                                <button
                                  type="button"
                                  onClick={() => handleSend(activeChat.msgs[idx - 1].text)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" /> Retry Request
                                </button>
                              )}
                            </div>
                          ) : (
                            <>
                              <MarkdownContent
                                text={msg.text}
                                onOpenInCodeLab={handleOpenInCodeLab}
                              />
                              {msg.hohmann && (
                                <HohmannCard data={msg.hohmann} onOpenMap={handleOpenMapRoute} />
                              )}
                              {msg.quiz && <QuizCard questions={msg.quiz} />}
                            </>
                          )}
                        </div>

                        {isUser && msg.text && (
                          <div className="mt-1 flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleStoreMessageToVault(msg.id, msg.text)}
                              className="inline-flex min-h-[26px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#7f8cb0] dark:hover:bg-[#161e35] dark:hover:text-white"
                            >
                              {savedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-500" /> Stored in Vault
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3 w-3" /> Store Data
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {!isUser && !msg.quiz && !msg.isError && msg.text && !(isLast && isGenerating) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.text)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#8c98b8] dark:hover:bg-[#161e35] dark:hover:text-white"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStoreMessageToVault(msg.id, msg.text)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#8c98b8] dark:hover:bg-[#161e35] dark:hover:text-white"
                            >
                              {savedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Stored
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3.5 w-3.5" /> Store
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => speakMessage(msg.id, msg.text, true)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#8c98b8] dark:hover:bg-[#161e35] dark:hover:text-white"
                            >
                              {speakingMsgId === msg.id ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 text-rose-400" /> Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" /> Listen
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSend('Explain your previous answer more simply for a beginner with an everyday example.')
                              }
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#8c98b8] dark:hover:bg-[#161e35] dark:hover:text-white"
                            >
                              <Sparkles className="h-3.5 w-3.5" /> Explain Simpler
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={logEndRef} />
              </div>
            </div>

            {/* Composer Footer */}
            <footer className="border-t border-slate-200 bg-white/95 px-3 py-2.5 pb-[calc(4.6rem+env(safe-area-inset-bottom))] backdrop-blur-md dark:border-[#1c243c] dark:bg-[#0b0f1b]/95 sm:px-6 md:pb-3">
              <div className="mx-auto w-full max-w-[840px]">
                {notice && <div className="mb-2 text-xs text-sky-600 dark:text-[#38bdf8]">{notice}</div>}

                {pendingFiles.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-2">
                    {pendingFiles.map((f) => (
                      <div
                        key={f.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-[#243052] dark:bg-[#131929] dark:text-[#dce2f5]"
                      >
                        {f.kind === 'image' ? (
                          <ImageIcon className="h-3.5 w-3.5 text-sky-500" />
                        ) : f.kind === 'pdf' || f.kind === 'document' ? (
                          <FileText className="h-3.5 w-3.5 text-amber-500" />
                        ) : (
                          <FileCode2 className="h-3.5 w-3.5 text-emerald-500" />
                        )}
                        <span className="max-w-[160px] truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() => setPendingFiles((prev) => prev.filter((x) => x.id !== f.id))}
                          className="text-slate-400 hover:text-rose-500"
                          aria-label={`Remove ${f.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 focus-within:border-[#6c7bff] dark:border-[#243052] dark:bg-[#111729]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#94a0be] dark:hover:bg-[#1b243f] dark:hover:text-white shrink-0"
                    aria-label="Upload image, PDF, DOCX, PPTX, or code"
                    title="Upload image, screenshot, PDF, DOCX, PPTX, CSV, or code"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Ask anything — code, ECE/VLSI, CAD, math, debugging, PDFs, or images…"
                    className="max-h-[130px] min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[15px] text-slate-900 placeholder-slate-400 outline-none dark:text-white dark:placeholder-[#7380a3]"
                  />

                  <button
                    type="button"
                    onClick={toggleInlineMic}
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors shrink-0 ${
                      listeningInline
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#94a0be] dark:hover:bg-[#1b243f] dark:hover:text-white'
                    }`}
                    aria-label={listeningInline ? 'Stop voice dictation' : 'Voice dictation'}
                  >
                    {listeningInline ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>

                  {isGenerating ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-600 text-white hover:bg-rose-500 shrink-0"
                      aria-label="Stop generation"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSend()}
                      disabled={!input.trim() && pendingFiles.length === 0}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#5b6bff] text-white hover:bg-[#4e5df0] disabled:opacity-40 shrink-0"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  hidden
                  accept="image/*,.pdf,.docx,.pptx,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.kt,.java,.html,.css,.c,.cpp,.h,.ino,.v,.sv,.vhd,.vhdl,.m,.sql,text/*"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </footer>
          </div>
        )}

        {/* VIEW 1A: STORED DATA VAULT */}
        {view === 'vault' && (
          <div className="min-h-0 flex-1">
            <DataVaultView
              records={knowledgeRecords}
              onSaveRecord={handleSaveKnowledge}
              onUpdateRecord={handleUpdateKnowledge}
              onDeleteRecord={handleDeleteKnowledge}
              onImportRecords={handleImportKnowledge}
              onAskAboutRecord={(prompt) => {
                setView('chat');
                handleSend(prompt);
              }}
            />
          </div>
        )}

        {/* VIEW 1B: GOOGLE AI EDGE GALLERY (ON-DEVICE MODELS & PROMPT LAB) */}
        {view === 'edge' && (
          <div className="min-h-0 flex-1">
            <EdgeGalleryView
              sampling={edgeSampling}
              onSamplingChange={setEdgeSampling}
              onUseEdgeInChat={() => {
                setState((prev) => ({ ...prev, engine: 'edge' }));
                setView('chat');
              }}
              onOpenInCodeLab={handleOpenInCodeLab}
            />
          </div>
        )}

        {/* VIEW 2: CODE STUDIO, VERIFIER & DEBUGGER */}
        {view === 'code' && (
          <div className="min-h-0 flex-1">
            <CodeLabView
              initialCode={codeLabSeed?.code}
              initialLang={codeLabSeed?.lang}
              level={state.level}
              activeProject={activeProject}
              onLogFixedError={handleLogFixedError}
            />
          </div>
        )}

        {/* VIEW 3: DOCUMENT & MULTIMODAL WORKSPACE */}
        {view === 'docs' && (
          <div className="min-h-0 flex-1">
            <DocsView
              level={state.level}
              activeProject={activeProject}
              onDiscussInChat={(prompt) => {
                setView('chat');
                handleSend(prompt);
              }}
              onOpenInCodeLab={handleOpenInCodeLab}
            />
          </div>
        )}

        {/* VIEW 4: CREATIVE STUDIO */}
        {view === 'studio' && (
          <div className="min-h-0 flex-1">
            <StudioView
              onSendToChat={(prompt) => {
                setView('chat');
                handleSend(prompt);
              }}
            />
          </div>
        )}

        {/* VIEW 5: SOLAR MAP */}
        {view === 'map' && (
          <div className="min-h-0 flex-1 pb-16 md:pb-0">
            <SolarMapView
              initialFrom={mapRoute.from}
              initialTo={mapRoute.to}
              onPlanInChat={(prompt) => {
                setView('chat');
                handleSend(prompt, 'space');
              }}
            />
          </div>
        )}

        {/* VIEW 6: VEHICLE LAB */}
        {view === 'vehicle' && (
          <div className="min-h-0 flex-1 pb-16 md:pb-0">
            <VehicleBuilderView
              onReviewInChat={(prompt) => {
                setView('chat');
                handleSend(prompt, 'space');
              }}
            />
          </div>
        )}

        {/* VIEW 7: COSMOS TOOLS */}
        {view === 'tools' && (
          <div className="min-h-0 flex-1 pb-16 md:pb-0">
            <ToolsPanel
              onInsertResult={handleInsertToolResult}
              onOpenMap={handleOpenMapRoute}
            />
          </div>
        )}

        {/* Android Mobile-First Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-[#1c243c] dark:bg-[#0b0f1b]/95 md:hidden"
        >
          {(
            [
              { id: 'chat', label: 'Chat', icon: MessageSquare, active: view === 'chat', onClick: () => setView('chat') },
              { id: 'edge', label: 'AI Edge', icon: Cpu, active: view === 'edge', onClick: () => setView('edge') },
              { id: 'code', label: 'Code', icon: Code2, active: view === 'code', onClick: () => setView('code') },
              { id: 'docs', label: 'Docs', icon: FileText, active: view === 'docs', onClick: () => setView('docs') },
              { id: 'live', label: 'Live', icon: Headphones, active: liveOpen, onClick: openLiveMode },
            ] as const
          ).map(({ id, label, icon: Icon, active, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className={`relative flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors ${
                id === 'live'
                  ? 'text-[#5b6bff] dark:text-[#7c8aff]'
                  : active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-500 dark:text-[#8c98b8]'
              }`}
            >
              <Icon className="h-5 w-5" />
              {id === 'edge' && edgeState.status === 'ready' && (
                <span className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-emerald-400" />
              )}
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </main>

      {/* Project Memory Create/Edit Modal */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveProject}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl dark:border-[#243052] dark:bg-[#0f1526]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                {editingProject ? 'Edit Project Memory' : 'Create New Project'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-[#9aa6c4]">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="e.g., ESP32 Telemetry Node, Verilog ALU"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-[#9aa6c4]">
                    Primary Language
                  </label>
                  <input
                    type="text"
                    value={projLang}
                    onChange={(e) => setProjLang(e.target.value)}
                    placeholder="Python, C++, Verilog…"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-[#9aa6c4]">
                    Framework / Board
                  </label>
                  <input
                    type="text"
                    value={projFramework}
                    onChange={(e) => setProjFramework(e.target.value)}
                    placeholder="React, Fusion 360, ESP32…"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-[#9aa6c4]">
                  Architecture & Requirements Memory
                </label>
                <textarea
                  rows={2}
                  value={projArch}
                  onChange={(e) => setProjArch(e.target.value)}
                  placeholder="Key specs, hardware constraints, API endpoints…"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-[#9aa6c4]">
                  Project Notes (one per line)
                </label>
                <textarea
                  rows={3}
                  value={projNoteInput}
                  onChange={(e) => setProjNoteInput(e.target.value)}
                  placeholder="Preferences, pinouts, or errors already resolved…"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#161e35]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0]"
              >
                {editingProject ? 'Save Memory' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Screen Hands-Free Live Voice Overlay (Powered by Fast Gemini 4 Hydrogen) */}
      <LiveVoiceOverlay
        open={liveOpen}
        onClose={() => setLiveOpen(false)}
        onAskVoice={handleAskVoice}
        personaId={state.voicePersona}
        onPersonaChange={(persona) => setState((prev) => ({ ...prev, voicePersona: persona }))}
        selectedVoiceName={state.voiceName}
        onSelectedVoiceChange={(name) => setState((prev) => ({ ...prev, voiceName: name }))}
      />
    </div>
  );
}
