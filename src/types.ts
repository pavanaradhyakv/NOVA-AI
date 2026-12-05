export type NovaMode = 'space' | 'smart' | 'tutor' | 'coder' | 'writer';

export type AssistantDomain =
  | 'auto'
  | 'coding'
  | 'debugging'
  | 'engineering'
  | 'math'
  | 'project'
  | 'space';

export type LearningLevel = 'beginner' | 'intermediate' | 'advanced';

export type SpeedMode = 'turbo' | 'balanced' | 'deep';

export type InferenceEngine = 'cloud' | 'edge';

export interface EdgeMetrics {
  ttftMs: number;
  tokensPerSec: number;
  totalTokens: number;
  latencyMs: number;
  backend: string;
}

export type WorkspaceView = 'chat' | 'vault' | 'edge' | 'code' | 'docs' | 'studio' | 'map' | 'vehicle' | 'tools';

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

export interface ProjectItem {
  id: string;
  name: string;
  language: string;
  framework: string;
  architecture: string;
  fixedErrors: string[];
  notes: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CodeIssue {
  severity: 'error' | 'warning' | 'info';
  line?: number;
  message: string;
}

export interface CodeVerificationResult {
  language: string;
  status: 'executed_passed' | 'executed_failed' | 'static_passed' | 'static_warnings';
  executed: boolean;
  runtimeLabel: string;
  executionMs: number;
  stdout: string[];
  stderr: string[];
  returnValue?: string;
  imports: string[];
  symbols: string[];
  issues: CodeIssue[];
  summary: string;
}

export interface AttachmentItem {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'text' | 'pdf' | 'document';
  mimeType?: string;
  sizeBytes: number;
  previewUrls?: string[];
  base64Data?: string;
  textContent?: string;
  analysis?: AttachmentAnalysis;
}

export interface AttachmentAnalysis {
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  palette?: string[];
  codeHighlights?: string[];
}

export interface HohmannResult {
  from: string;
  to: string;
  fromAu: number;
  toAu: number;
  departureDvKms: number;
  arrivalDvKms: number;
  totalDvKms: number;
  flightDays: number;
  flightMonths: number;
  phaseAngleDeg: number;
  synodicDays: number | null;
  transferSemiMajorAu: number;
  note: string;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  mode?: NovaMode;
  domain?: AssistantDomain;
  latencyMs?: number;
  modelLabel?: string;
  edgeMetrics?: EdgeMetrics;
  isError?: boolean;
  thumbs?: string[];
  attachmentNames?: string[];
  hohmann?: HohmannResult;
  quiz?: QuizQuestion[];
  topicTag?: string;
  suggestions?: string[];
}

export interface ChatSession {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  msgs: ChatMessage[];
}

export interface MemoryFact {
  id: string;
  text: string;
  createdAt: number;
}

export interface ConversationContext {
  lastBody?: string;
  lastTransfer?: { from: string; to: string };
  lastTopic?: string;
  lastAssistantReply?: string;
  lastUserQuery?: string;
  pendingTutorCheck?: {
    topic: string;
    expectedHint: string;
  };
}

export interface ToolField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  placeholder?: string;
  defaultValue: string;
  options?: string[];
}

export interface CosmosToolDef {
  id: string;
  name: string;
  category: 'Astrodynamics' | 'Telemetry' | 'Utilities';
  description: string;
  fields: ToolField[];
  run: (args: Record<string, string | number>) => {
    formatted: string;
    metrics: Array<{ label: string; value: string; unit?: string }>;
    hohmann?: HohmannResult;
  };
}
