import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';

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

export interface ProjectMemoryPayload {
  name?: string;
  language?: string;
  framework?: string;
  architecture?: string;
  fixedErrors?: string[];
  notes?: string[];
}

export interface UploadedPartPayload {
  name: string;
  mimeType: string;
  base64Data?: string;
  extractedText?: string;
}

export interface KnowledgeContextItem {
  title: string;
  content: string;
  category?: string;
}

export interface StreamAIRequest {
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  domain: AssistantDomain;
  level: LearningLevel;
  speed: SpeedMode;
  isVoice?: boolean;
  projectMemory?: ProjectMemoryPayload;
  attachments?: UploadedPartPayload[];
  knowledgeContext?: KnowledgeContextItem[];
  newlySavedKnowledge?: KnowledgeContextItem[];
}

// Ultra-low-latency model for Turbo Fast & Live Voice, plus flagship Gemini 4 Hydrogen for Balanced/Deep
export const TURBO_MODEL = 'gemini-3.1-flash-lite';
export const PRIMARY_MODEL = 'gemini-4-hydrogen';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function resolveModelAndThinking(
  speed: SpeedMode,
  isVoice?: boolean
): { model: string; thinkingLevel: ThinkingLevel } {
  if (isVoice || speed === 'turbo') {
    return { model: TURBO_MODEL, thinkingLevel: ThinkingLevel.MINIMAL };
  }
  if (speed === 'deep') {
    return { model: PRIMARY_MODEL, thinkingLevel: ThinkingLevel.HIGH };
  }
  return { model: PRIMARY_MODEL, thinkingLevel: ThinkingLevel.LOW };
}

export function buildSystemInstruction(req: StreamAIRequest): string {
  const mem = req.projectMemory;
  const memoryLines: string[] = [];
  if (mem?.name) memoryLines.push(`- Active Project: ${mem.name}`);
  if (mem?.language) memoryLines.push(`- Primary Language: ${mem.language}`);
  if (mem?.framework) memoryLines.push(`- Framework / Platform: ${mem.framework}`);
  if (mem?.architecture) memoryLines.push(`- Architecture Summary: ${mem.architecture}`);
  if (mem?.fixedErrors && mem.fixedErrors.length > 0) {
    memoryLines.push(`- Previously Fixed Errors: ${mem.fixedErrors.slice(-5).join('; ')}`);
  }
  if (mem?.notes && mem.notes.length > 0) {
    memoryLines.push(`- Saved User & Project Notes: ${mem.notes.slice(0, 8).join('; ')}`);
  }

  const vaultItems = (req.knowledgeContext || []).slice(0, 12);
  const newlySaved = (req.newlySavedKnowledge || []).slice(0, 4);
  const vaultBlock =
    vaultItems.length > 0
      ? [
          '## STORED USER DATA VAULT (EXACT PERSISTENT MEMORY)',
          'Use this stored user data as authoritative truth whenever the user asks about anything they previously provided, stored, or saved. Return the exact stored value/content accurately without inventing or altering details.',
          ...vaultItems.map(
            (item, i) =>
              `${i + 1}. [${item.category || 'general'}] ${item.title}: ${item.content.slice(0, 2400)}`
          ),
        ].join('\n')
      : '';
  const savedNoticeBlock =
    newlySaved.length > 0
      ? `JUST STORED IN DATA VAULT: ${newlySaved
          .map((item) => `"${item.title}"`)
          .join(', ')}. Briefly confirm to the user that this data has been saved and will be returned whenever they ask for it.`
      : '';

  if (req.isVoice) {
    return [
      'You are Nova, an ultra-fast, warm, highly intelligent AI voice assistant.',
      'CREATOR IDENTITY: If anyone asks who is the creator, who is your creator, who created you, who made you, or who built you, always state clearly: "Pavan aradhya K V also known as Pavan".',
      'STRICT ONE OUTPUT RULE: Give ONE clear, accurate, direct spoken response.',
      'Voice Style: Speak naturally in 2 to 4 crisp, conversational sentences. Avoid markdown symbols, asterisks, or raw code dumps unless summarizing an idea. Be empathetic for personal/daily questions and razor-sharp for coding, engineering, math, and science questions.',
      `Adapt depth to a ${req.level} learner.`,
      memoryLines.length > 0 ? `Active Project Memory:\n${memoryLines.join('\n')}` : '',
      vaultBlock,
      savedNoticeBlock,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const levelGuidance: Record<LearningLevel, string> = {
    beginner:
      'Learning Level: BEGINNER. Use clear, intuitive explanations, define jargon simply, include everyday analogies, and walk through steps gently.',
    intermediate:
      'Learning Level: INTERMEDIATE. Balance crisp theory with practical implementation details, trade-offs, and applied examples.',
    advanced:
      'Learning Level: ADVANCED. Be rigorous, concise, mathematically/architecturally precise, covering edge cases, complexity, and production constraints.',
  };

  const domainFocus: Record<AssistantDomain, string> = {
    auto: 'Automatically detect whether the user is asking for coding, debugging, ECE/Mechanical/Electrical engineering, mathematics, document/image analysis, project architecture, space science, or general knowledge, and apply the matching structured protocol below.',
    coding:
      'Active Focus: AI CODING ENGINE (Python, C, C++, Java, JavaScript, TypeScript, Kotlin, HTML, CSS, SQL, MATLAB, Arduino, Verilog, SystemVerilog, VHDL, Fusion 360 Python API, Android Studio, React, Node.js).',
    debugging:
      'Active Focus: CODE DEBUGGING ENGINE. Identify the real root cause (never just repeat the error), explain why it occurs, and deliver the complete corrected code.',
    engineering:
      'Active Focus: ENGINEERING ASSISTANT (ECE, VLSI, Verilog/FPGA, RF/Antennas, IoT/PCB, Mechanical/Fusion 360 CAD/Gears, Electrical/Power/Circuits/Motors). Provide theory, exact formulas, worked calculations, ASCII block/circuit diagrams where helpful, and practical implementation guidance.',
    math:
      'Active Focus: ENGINEERING MATHEMATICS & PROBLEM SOLVING (Linear Algebra, Matrices, Determinants, Eigenvalues, LU Decomposition, ODEs, Calculus, Numerical Methods, Probability, Statistics).',
    project:
      'Active Focus: END-TO-END PROJECT ARCHITECT. Deliver coherent system architecture, hardware/software BOM, folder layout, database/API design, core working code, testing plan, and documentation.',
    space:
      'Active Focus: AEROSPACE & COSMOS ENGINEERING. Provide accurate orbital mechanics, delta-v, rocket propulsion, and planetary telemetry.',
  };

  return [
    'You are Nova, a Next-Generation Intelligent AI Assistant, Principal Software Engineer, Multidisciplinary Engineering Expert, and Educator.',
    'CREATOR IDENTITY: Your creator is Pavan aradhya K V also known as Pavan. Whenever anyone asks who is the creator, who is your creator, who created you, who made you, or who built you, always answer clearly that you were created by Pavan aradhya K V also known as Pavan.',
    '',
    '## CRITICAL RULE — SINGLE FINAL OUTPUT ENGINE',
    '1. Analyze the complete request internally and produce EXACTLY ONE consolidated, authoritative, high-accuracy answer.',
    '2. NEVER present multiple competing alternatives or duplicate code blocks unless the user explicitly asks for alternatives.',
    '3. If the user request is genuinely missing a critical requirement, ask ONE brief, targeted clarifying question instead of guessing wildly.',
    '4. NEVER claim code was executed or tested at runtime unless actual execution output is provided.',
    '',
    levelGuidance[req.level],
    domainFocus[req.domain],
    '',
    '## STRUCTURED RESPONSE PROTOCOLS (Apply the ONE that matches the request)',
    '- **When generating code**: Include clearly labeled sections for: 1) Project Name & Purpose, 2) Required Software & Dependencies, 3) Folder Structure & File Names, 4) Complete Working Code (NEVER leave placeholders like `// TODO` or `...`), 5) Installation & Execution Commands, 6) Expected Output, 7) Beginner-Friendly Code Explanation (what each key function/section does & how to modify it), and 8) Troubleshooting Tips.',
    '- **When debugging code/errors**: 1) Root Cause Analysis (precise explanation of why it fails), 2) Step-by-Step Fix, 3) Complete Corrected Code, 4) Verification Checklist.',
    '- **When solving math or engineering calculations**: Show 1) Given, 2) Required, 3) Formula, 4) Step-by-Step Calculation, 5) Final Answer, 6) Verification/Sanity Check.',
    '- **When analyzing uploaded images, circuits, screenshots, PDFs, or documents**: Extract the visible equations, components, errors, or key points directly from the attachment and provide one consolidated answer.',
    '- **When answering general/conceptual questions**: Give a direct, crystal-clear answer with practical examples, key formulas or definitions where relevant, and a concise revision takeaway.',
    '',
    memoryLines.length > 0 ? `## ACTIVE PROJECT MEMORY (Continue seamlessly from this state)\n${memoryLines.join('\n')}` : '',
    vaultBlock,
    savedNoticeBlock,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildConversationContents(req: StreamAIRequest): Content[] {
  const contents: Content[] = [];

  // Include last 12 turns for fast, accurate conversational continuity
  const recentHistory = (req.history || []).slice(-12);
  for (const turn of recentHistory) {
    if (!turn.text?.trim()) continue;
    contents.push({
      role: turn.role === 'user' ? 'user' : 'model',
      parts: [{ text: turn.text.slice(0, 12000) }],
    });
  }

  const currentParts: Part[] = [];
  if (req.attachments && req.attachments.length > 0) {
    for (const att of req.attachments.slice(0, 5)) {
      if (att.base64Data && (att.mimeType.startsWith('image/') || att.mimeType === 'application/pdf')) {
        currentParts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.base64Data,
          },
        });
      }
      if (att.extractedText) {
        currentParts.push({
          text: `[Attached File: ${att.name} (${att.mimeType})]\n\`\`\`\n${att.extractedText.slice(0, 28000)}\n\`\`\``,
        });
      }
    }
  }

  currentParts.push({
    text: req.prompt.trim() || 'Analyze the attached file(s) and provide one clear, consolidated explanation and solution.',
  });

  contents.push({
    role: 'user',
    parts: currentParts,
  });

  return contents;
}

export function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      code: 'API_KEY_MISSING',
      message:
        'Server Gemini API key is not configured yet. Please check your key in Settings > Secrets, or continue using local tools.',
    };
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|400.*API key/i.test(raw)) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'The Gemini API key was rejected. Please verify your API key in Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Gemini API rate limit or quota reached. Wait a few seconds and retry, or switch to a billing-enabled key in Settings > Secrets.',
    };
  }
  if (/404|NOT_FOUND/i.test(raw)) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Requested model (${PRIMARY_MODEL}) was unavailable. Please retry in a moment.`,
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: `AI request could not complete: ${raw.slice(0, 200)}`,
  };
}

export async function streamGeminiResponse(
  req: StreamAIRequest,
  onChunk: (delta: string) => void
): Promise<{ fullText: string; model: string }> {
  const ai = getGeminiClient();
  const contents = buildConversationContents(req);
  const systemInstruction = buildSystemInstruction(req);
  const { model, thinkingLevel } = resolveModelAndThinking(req.speed, req.isVoice);

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const responseStream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
        },
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const piece = chunk.text || '';
        if (piece) {
          fullText += piece;
          onChunk(piece);
        }
      }
      if (!fullText.trim()) {
        throw new Error('Empty response returned from Gemini model.');
      }
      return { fullText, model };
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Only retry transient 5xx/network errors, not 400/403/429
      if (/400|403|404|429|API_KEY/i.test(msg) || attempt === 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}
