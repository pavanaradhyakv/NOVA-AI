import { CELESTIAL_BODIES, MAJOR_PLANETS, ROCKET_ENGINES } from './cosmosData';
import {
  calcHohmannTransfer,
  calcOrbit,
  calcPlanetInfo,
  calcPlanetaryWeight,
  calcRocketEquation,
  calcUnitConvert,
  calcWorldTime,
} from './cosmosTools';
import { synthesizeCodeResponse } from './codeGenerator';
import { tryConversationalReply } from './conversationalBrain';
import { KNOWLEDGE_BASE, type KnowledgeEntry } from './knowledgeBase';
import { trySolveMath } from './mathSolver';
import { lookupCountry, lookupElement, WORLD_ENCYCLOPEDIA, type WorldEntry } from './worldKnowledge';
import { synthesizeWritingResponse } from './writerEngine';
import type {
  AttachmentItem,
  ChatMessage,
  ConversationContext,
  HohmannResult,
  MemoryFact,
  NovaMode,
  QuizQuestion,
} from '../types';

export interface NovaResponse {
  text: string;
  spokenText?: string;
  hohmann?: HohmannResult;
  topicTag?: string;
  suggestions?: string[];
  newMemoryFact?: string;
  contextUpdate: Partial<ConversationContext>;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function findMentionedBodies(q: string): string[] {
  const lower = q.toLowerCase();
  const names = Object.keys(CELESTIAL_BODIES);
  const found: Array<{ name: string; idx: number }> = [];
  for (const name of names) {
    const m = lower.match(new RegExp(`\\b${name}\\b`, 'i'));
    if (m && m.index !== undefined) found.push({ name, idx: m.index });
  }
  return found.sort((a, b) => a.idx - b.idx).map((x) => x.name);
}

function searchCoreKnowledge(query: string): { entry: KnowledgeEntry; score: number } | null {
  const lower = query.toLowerCase();
  const words = lower.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  let best: KnowledgeEntry | null = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lower.includes(kw)) score += kw.includes(' ') ? 5.5 : 3.2;
      else {
        for (const w of words) {
          if (kw.length > 3 && (kw.startsWith(w) || w.startsWith(kw))) score += 1.2;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return best && bestScore >= 2.8 ? { entry: best, score: bestScore } : null;
}

function searchWorldEncyclopedia(query: string): { entry: WorldEntry; score: number } | null {
  const lower = query.toLowerCase();
  const words = lower.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  let best: WorldEntry | null = null;
  let bestScore = 0;

  for (const entry of WORLD_ENCYCLOPEDIA) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lower.includes(kw)) score += kw.includes(' ') ? 5.5 : 3.2;
      else {
        for (const w of words) {
          if (kw.length > 3 && (kw.startsWith(w) || w.startsWith(kw))) score += 1.1;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return best && bestScore >= 2.6 ? { entry: best, score: bestScore } : null;
}

function formatForMode(
  coreText: string,
  mode: NovaMode,
  options: {
    isVoice?: boolean;
    voiceText?: string;
    tutorQuestion?: string;
    analogy?: string;
    codeSample?: { lang: string; code: string; pitfall: string };
  } = {}
): { text: string; spokenText: string } {
  const spokenBase =
    options.voiceText ||
    coreText
      .replace(/```[\s\S]*?```/g, '')
      .replace(/[*`#_]/g, '')
      .split('\n')
      .slice(0, 4)
      .join(' ');

  if (options.isVoice) {
    const words = spokenBase.trim().split(/\s+/);
    const crisp = words.length > 95 ? words.slice(0, 90).join(' ') + '.' : spokenBase.trim();
    return { text: crisp, spokenText: crisp };
  }

  if (mode === 'tutor') {
    const parts = [coreText];
    if (options.analogy) parts.push(`\n**Everyday analogy:** ${options.analogy}`);
    parts.push(
      `\n**Check your understanding:** ${
        options.tutorQuestion || 'How would you summarize this core idea in your own words?'
      }`
    );
    return { text: parts.join('\n'), spokenText: spokenBase };
  }

  if (mode === 'coder' && options.codeSample) {
    return {
      text: `${coreText}\n\n\`\`\`${options.codeSample.lang}\n${options.codeSample.code}\n\`\`\`\n**Pitfall to watch:** ${options.codeSample.pitfall}`,
      spokenText: spokenBase,
    };
  }

  if (mode === 'writer') {
    return {
      text: `${coreText}\n\n**Editorial polish idea:** Open with one concrete image and cut filler adverbs to keep your prose crisp.`,
      spokenText: spokenBase,
    };
  }

  return { text: coreText, spokenText: spokenBase };
}

export function generateNovaReply(
  rawQuery: string,
  mode: NovaMode,
  context: ConversationContext,
  attachments: AttachmentItem[] = [],
  options: { isVoice?: boolean; memories?: MemoryFact[] } = {}
): NovaResponse {
  const q = rawQuery.trim();
  const l = q.toLowerCase();
  const isVoice = Boolean(options.isVoice);
  const memories = options.memories || [];

  // Extract remembered user name if present in memory
  const nameMem = memories.find((m) => /^user's name is /i.test(m.text));
  const userName = nameMem ? nameMem.text.replace(/^user's name is /i, '').trim() : '';

  // 1. Attachments analysis (100% offline)
  if (attachments.length > 0) {
    const sections = attachments.map((att) => {
      const a = att.analysis;
      if (!a) return `- **${att.name}** attached.`;
      const metricsLine = a.metrics.map((m) => `**${m.label}:** ${m.value}`).join(' · ');
      const extra = a.codeHighlights?.length ? '\n' + a.codeHighlights.map((h) => `- ${h}`).join('\n') : '';
      return `${a.summary}\n${metricsLine}${extra}`;
    });

    const userNote = q
      ? `Regarding “${q}”, here is my local on-device scan:\n\n`
      : 'Here is my local offline analysis of your attachment:\n\n';
    const full = userNote + sections.join('\n\n');
    const out = formatForMode(full, mode, {
      isVoice,
      voiceText: `I analyzed ${attachments.length} attachment offline. ${attachments[0]?.analysis?.summary.replace(/\*\*/g, '') || ''}`,
    });
    return {
      ...out,
      topicTag: 'Attachment Scan',
      suggestions: ['Explain that more simply', 'Quiz me on this'],
      contextUpdate: { lastTopic: 'attachment', lastUserQuery: q, lastAssistantReply: full },
    };
  }

  // 2. Personal Memory Storage & Recall ("My name is ...", "Remember that ...", "What do you remember?")
  const myNameMatch = q.match(/^(?:my name is|call me|i am|i'm)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/i);
  if (myNameMatch && !/\b(asking|looking|trying|going|planning|wondering|working|learning|building|hungry|tired|bored|offline)\b/i.test(myNameMatch[1])) {
    const name = cap(myNameMatch[1].trim());
    const reply = `Nice to meet you, **${name}**! I’ve saved that to my local on-device memory. How can I help you today—space missions, science, coding, math, or a live voice chat?`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `Nice to meet you, ${name}! I will remember your name. What would you like to explore together today?`,
    });
    return {
      ...out,
      topicTag: 'Memory Saved',
      newMemoryFact: `User's name is ${name}`,
      suggestions: ['Plan an Earth → Mars mission', 'How does AI work?', 'Solve 2x + 5 = 19'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  const rememberMatch = q.match(/^remember\s+(?:that\s+)?(.+)$/i);
  if (rememberMatch && rememberMatch[1].trim().length > 2) {
    const fact = rememberMatch[1].trim().replace(/[.]+$/, '');
    const reply = `Got it—saved to local memory: **“${fact}”**. You can ask *"What do you remember?"* anytime, even completely offline.`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `Got it. I saved that to your local memory: ${fact}.`,
    });
    return {
      ...out,
      topicTag: 'Memory Saved',
      newMemoryFact: fact,
      suggestions: ['What do you remember?', 'Build a study plan'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  if (/\b(what do you remember|my memories|what did i tell you|what is my name|who am i)\b/.test(l)) {
    const reply =
      memories.length > 0
        ? `**Saved Local Memory (${memories.length})**\n` + memories.map((m) => `- ${m.text}`).join('\n')
        : 'I haven’t stored any personal notes yet. Say *"My name is …"* or *"Remember that my exam is Friday"* and I’ll keep it saved locally on this device.';
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText:
        memories.length > 0
          ? `Here is what I remember for you: ${memories.map((m) => m.text).join('. ')}.`
          : 'You have not asked me to remember any personal notes yet. Just say remember that followed by anything you want saved.',
    });
    return {
      ...out,
      topicTag: 'Local Memory',
      suggestions: ['Remember that I love astronomy', 'Plan an Earth → Mars mission'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // Check if query asks about a stored personal memory
  if (memories.length > 0 && /\b(when is my|what is my|where is my|remind me)\b/.test(l)) {
    const qWords = l.split(/\s+/).filter((w) => w.length > 3 && !['when', 'what', 'where', 'remind', 'about'].includes(w));
    const hit = memories.find((m) => qWords.some((w) => m.text.toLowerCase().includes(w)));
    if (hit) {
      const reply = `From your local memory: **${hit.text}**`;
      const out = formatForMode(reply, mode, { isVoice, voiceText: `From your saved memory: ${hit.text}.` });
      return {
        ...out,
        topicTag: 'Memory Recall',
        contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
      };
    }
  }

  // 3. Follow-ups: "Simpler", "Shorter", "Tell me more", "Give me an example"
  if (/^(explain\s+(that|it)\s+more\s+simply|simpler|eli5|simplify|in simple words|make it simpler)/.test(l) && context.lastTopic) {
    const kb = KNOWLEDGE_BASE.find((k) => k.id === context.lastTopic);
    if (kb) {
      const text = `**Simple Explanation — ${kb.title}**\n${kb.simpleAnalogy}`;
      const out = formatForMode(text, mode, { isVoice, voiceText: kb.simpleAnalogy, tutorQuestion: kb.tutorQuestion });
      return {
        ...out,
        topicTag: kb.title,
        suggestions: ['Give me a quiz on this', 'Write Python code for this'],
        contextUpdate: { lastAssistantReply: text, lastUserQuery: q },
      };
    }
    const world = WORLD_ENCYCLOPEDIA.find((w) => w.id === context.lastTopic);
    if (world) {
      const text = `**Simple Explanation — ${world.title}**\n${world.simple}`;
      const out = formatForMode(text, mode, { isVoice, voiceText: world.simple });
      return {
        ...out,
        topicTag: world.title,
        suggestions: world.followUps,
        contextUpdate: { lastAssistantReply: text, lastUserQuery: q },
      };
    }
    if (context.lastBody) {
      const b = CELESTIAL_BODIES[context.lastBody];
      if (b) {
        const simple = `**${b.name} in simple words:** ${b.summary} Surface gravity is ${b.gravityMs2} m/s² (~${Math.round((b.gravityMs2 / 9.81) * 100)}% of Earth’s), and one day lasts ${b.dayLengthHours} hours.`;
        const out = formatForMode(simple, mode, { isVoice, voiceText: simple });
        return {
          ...out,
          topicTag: b.name,
          suggestions: [`Plan an Earth to ${b.name} transfer`, `How much do I weigh on ${b.name} if I weigh 70 kg?`],
          contextUpdate: { lastAssistantReply: simple, lastUserQuery: q },
        };
      }
    }
  }

  // 3.5 Natural human conversation, empathy, proofreading & daily chat (prevents robotic fallbacks in Live mode!)
  const convo = tryConversationalReply(q, userName, context.lastTopic);
  if (convo) {
    const out = formatForMode(convo.markdown, mode, { isVoice, voiceText: convo.spoken });
    return {
      ...out,
      topicTag: convo.topicTag,
      suggestions: convo.suggestions,
      contextUpdate: {
        lastTopic: convo.followUpContext || context.lastTopic,
        lastUserQuery: q,
        lastAssistantReply: convo.markdown,
      },
    };
  }

  // 4. Greetings, thanks & identity
  if (/^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|namaste|greetings|how are you|sup)\b[!.?\s]*$/i.test(q)) {
    const greetName = userName ? `, ${userName}` : '';
    const reply =
      `Hello${greetName}! I’m **Nova**, your full-intelligence offline AI inside **Cosmos Space Touch**—no API keys or internet needed.\n` +
      `- **Ask me almost anything:** Space & orbital mechanics, math & algebra equations, science, world countries & chemistry elements, multi-language code, writing & summarizing, or personal memory notes.\n` +
      `- **Interactive tools:** Plot live orbits in **Solar Map**, build rockets in **Vehicle Lab**, or tap **Live** for natural hands-free voice conversation.`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `Hello${greetName}! I am Nova, running completely offline with no API keys needed. Ask me about space missions, science, math, coding, world facts, or writing—what is on your mind?`,
    });
    return {
      ...out,
      topicTag: 'Welcome',
      suggestions: ['Plan an Earth → Mars mission', 'How does AI work?', 'Solve 2x + 5 = 19', 'Tell me a space joke'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  if (/^(thanks|thank you|thx|awesome|great|nice|cool|good job)\b[!.?\s]*$/i.test(q)) {
    const reply = `You’re very welcome${userName ? `, ${userName}` : ''}! What would you like to explore, calculate, or build next?`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `You are very welcome${userName ? `, ${userName}` : ''}! What shall we explore next?`,
    });
    return {
      ...out,
      topicTag: 'Nova',
      suggestions: ['Plan a Mars mission', 'Test me with a quiz', 'Explain quantum computing'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  if (
    /\b(who\s+(is\s+)?(the\s+|your\s+)?creator|who\s+(created|made|built|developed|invented)\s+(you|this|nova)|your\s+creator)\b/.test(
      l
    )
  ) {
    const reply = 'I was created by **Pavan aradhya K V** also known as **Pavan**.';
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: 'I was created by Pavan aradhya K V also known as Pavan.',
    });
    return {
      ...out,
      topicTag: 'Creator',
      suggestions: ['What can you do?', 'Plan an Earth → Mars transfer', 'Write Python merge sort'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  if (/\b(who are you|what are you|what can you do|your name|are you offline|api key)\b/.test(l)) {
    const reply =
      'I’m **Nova**, a self-contained offline AI workspace built into **Cosmos Space Touch** with **zero external API keys required**.\n' +
      '- **Space & Astrodynamics:** Real JPL telemetry, Hohmann transfers, orbital calculators, Tsiolkovsky rocket equation, and a modular **Vehicle Lab**.\n' +
      '- **Broad Knowledge & Reasoning:** Symbolic algebra & math solver, physics, biology, chemistry elements, AI/tech, world geography, history, multi-language code generation, text summarization, and personal memory.\n' +
      '- **Natural Live Voice:** Hands-free voice conversation with selectable voice personas, smooth chunked speech, and audio waveform feedback.';
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: 'I am Nova, running 100 percent offline on your device without API keys. I handle orbital mechanics, rocket design, algebra, broad science and world knowledge, coding, writing, and hands-free voice conversation.',
    });
    return {
      ...out,
      topicTag: 'About Nova',
      suggestions: ['Plan an Earth → Saturn transfer', 'Explain DNA and genetics', 'Write Python merge sort'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 5. Current date / time / world clock / Mars Sol Date
  if (/\b(time|date|clock|today|julian|mars sol|msd)\b/.test(l) && !/\b(flight time|travel time|dilation|time complexity|time management)\b/.test(l)) {
    const tzMap: Record<string, string> = {
      india: 'Asia/Kolkata', kolkata: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', delhi: 'Asia/Kolkata',
      bengaluru: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', ist: 'Asia/Kolkata', tokyo: 'Asia/Tokyo',
      japan: 'Asia/Tokyo', london: 'Europe/London', uk: 'Europe/London', paris: 'Europe/Paris',
      berlin: 'Europe/Berlin', 'new york': 'America/New_York', est: 'America/New_York',
      'los angeles': 'America/Los_Angeles', pst: 'America/Los_Angeles', sydney: 'Australia/Sydney',
      dubai: 'Asia/Dubai', singapore: 'Asia/Singapore', utc: 'UTC', gmt: 'UTC',
    };
    let tz: string | undefined;
    for (const [k, v] of Object.entries(tzMap)) {
      if (l.includes(k)) { tz = v; break; }
    }
    const wt = calcWorldTime(tz);
    const reply =
      `**Mission & World Clock (${wt.timezone})**\n` +
      `- Local time: **${wt.formatted}**\n` +
      `- UTC: \`${wt.utc}\`\n` +
      `- Astronomical Julian Date: \`JD ${wt.julianDate}\`\n` +
      `- Mars Sol Date: \`Sol ${wt.marsSolDate}\` (${wt.marsMtc})`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `In ${wt.timezone}, it is ${wt.formatted}. On Mars, it is Sol ${Math.floor(wt.marsSolDate)}, ${wt.marsMtc}.`,
    });
    return {
      ...out,
      topicTag: 'Mission Clock',
      suggestions: ['What time is it in Tokyo?', 'Tell me about Mars'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 6. Unit conversion
  const convMatch = q.match(
    /(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km\/s|km\/h|m\/s|mph|kph|mps|kps|mach|au|ly|pc|nmi|km|mi|miles|ft|feet|cm|mm|m|kg|lbs|lb|oz|tonnes|tonne|ton|t|g|celsius|fahrenheit|kelvin|c|f|k)\s+(?:to|in|into)\s+(km\/s|km\/h|m\/s|mph|kph|mps|kps|mach|au|ly|pc|nmi|km|mi|miles|ft|feet|cm|mm|m|kg|lbs|lb|oz|tonnes|tonne|ton|t|g|celsius|fahrenheit|kelvin|c|f|k)\b/i
  );
  if (convMatch) {
    try {
      const r = calcUnitConvert(Number(convMatch[1]), convMatch[2], convMatch[3]);
      const reply = `**Unit Conversion**\n\`${r.value} ${r.from}\` = **${r.display}**`;
      const out = formatForMode(reply, mode, { isVoice, voiceText: `${r.value} ${r.from} equals ${r.display}.` });
      return { ...out, topicTag: 'Unit Conversion', contextUpdate: { lastUserQuery: q, lastAssistantReply: reply } };
    } catch {
      // continue
    }
  }

  // 7. Symbolic Math & Algebra Solver (linear, quadratic, %, primes, factorials, stats, geometry, expressions)
  const mathResult = trySolveMath(q);
  if (mathResult) {
    const out = formatForMode(mathResult.markdown, mode, { isVoice, voiceText: mathResult.spoken });
    return {
      ...out,
      topicTag: mathResult.title,
      suggestions: ['Solve x^2 - 5x + 6 = 0', 'Mean of 12, 18, 25, 31, 40', 'Convert 1 AU to km'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: mathResult.markdown },
    };
  }

  // 8. Planetary weight calculation
  const mentionedBodies = findMentionedBodies(q);
  const weightMatch = q.match(/(?:weigh|weight|mass)\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:kg|kilograms?)?/i);
  if (weightMatch && mentionedBodies.length >= 1) {
    const kg = Number(weightMatch[1]);
    const target = mentionedBodies.find((b) => b !== 'earth') || mentionedBodies[0];
    const r = calcPlanetaryWeight(kg, target);
    const reply =
      `**Surface Weight on ${r.body}**\n` +
      `- **${r.earthWeightKg} kg** on Earth feels like **${r.equivalentKg} kg** on ${r.body}.\n` +
      `- Downward force: **${r.newtons} N** (surface gravity \`${r.gravityMs2} m/s²\`).`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `${r.earthWeightKg} kilograms on Earth would feel like ${r.equivalentKg} kilograms on ${r.body}.`,
    });
    return {
      ...out,
      topicTag: `Weight on ${r.body}`,
      suggestions: [`Tell me about ${r.body}`, `Orbit around ${r.body} at 300 km`],
      contextUpdate: { lastBody: target, lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 9. Rocket equation calculation
  if (/\b(rocket equation|tsiolkovsky|delta[- ]?v)\b/.test(l) && /\bisp\b/i.test(l)) {
    const ispM = q.match(/isp\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const wetM = q.match(/wet(?:\s*mass)?\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const dryM = q.match(/dry(?:\s*mass)?\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    if (ispM && wetM && dryM) {
      try {
        const r = calcRocketEquation(Number(ispM[1]), Number(wetM[1]), Number(dryM[1]));
        const assessment =
          r.deltaVKms >= 9.4
            ? 'Enough single-stage Δv to reach Low Earth Orbit (multi-staging will give a much stronger payload fraction).'
            : r.deltaVKms >= 3.6
              ? 'Capable deep-space stage—covers Trans-Lunar Injection (~3.15 km/s) or Trans-Mars Injection (~3.6 km/s) from LEO.'
              : 'Ideal for orbital maneuvering, lunar capture (~0.85 km/s), or Mars powered descent (~0.95 km/s).';
        const reply =
          `**Tsiolkovsky Rocket Equation Result**\n` +
          `- **Delta-v:** \`${r.deltaVKms} km/s\` (${r.deltaVMs.toLocaleString()} m/s)\n` +
          `- **Mass ratio:** \`${r.massRatio}:1\` (${r.propellantFractionPct}% propellant)\n` +
          `- **Inputs:** Isp \`${r.ispS} s\`, Wet \`${r.wetMass}\`, Dry \`${r.dryMass}\`\n\n` +
          `${assessment}`;
        const out = formatForMode(reply, mode, {
          isVoice,
          voiceText: `With specific impulse ${r.ispS} seconds, wet mass ${r.wetMass}, and dry mass ${r.dryMass}, your delta-v is ${r.deltaVKms} kilometers per second. ${assessment}`,
        });
        return {
          ...out,
          topicTag: 'Rocket Equation',
          suggestions: ['Compare rocket engines', 'Design a Mars lander'],
          contextUpdate: { lastTopic: 'rocket_eq', lastUserQuery: q, lastAssistantReply: reply },
        };
      } catch (e) {
        return {
          text: `Check your rocket inputs: ${(e as Error).message}`,
          contextUpdate: { lastUserQuery: q },
        };
      }
    }
  }

  // 10. Orbit calculator ("orbit around mars at 300 km", "GEO altitude")
  const altMatch = q.match(/(\d+(?:\.\d+)?)\s*km\b/i);
  if (/\b(orbit|altitude|leo|geo|iss|satellite)\b/.test(l) && (altMatch || /\b(geo|geostationary)\b/.test(l))) {
    const targetBody = mentionedBodies[0] || context.lastBody || 'earth';
    const altitude = altMatch ? Number(altMatch[1]) : 35786;
    try {
      const r = calcOrbit(targetBody, altitude);
      const reply =
        `**Circular Orbit around ${r.body} at ${r.periapsisKm.toLocaleString()} km**\n` +
        `- **Orbital velocity:** \`${r.orbitalSpeedKms} km/s\`\n` +
        `- **Orbital period:** \`${r.periodMinutes} min\` (${r.periodHours} hours)\n` +
        `- **Local escape speed:** \`${r.escapeSpeedKms} km/s\` (\`${(r.escapeSpeedKms - r.orbitalSpeedKms).toFixed(2)} km/s\` extra Δv to escape)`;
      const out = formatForMode(reply, mode, {
        isVoice,
        voiceText: `At ${r.periapsisKm} kilometers above ${r.body}, circular orbital velocity is ${r.orbitalSpeedKms} kilometers per second and one full orbit takes ${r.periodMinutes} minutes.`,
      });
      return {
        ...out,
        topicTag: `${r.body} Orbit`,
        suggestions: [`Tell me about ${r.body}`, 'Explain the Oberth effect', 'Quiz me'],
        contextUpdate: { lastBody: targetBody, lastTopic: 'orbits', lastUserQuery: q, lastAssistantReply: reply },
      };
    } catch {
      // continue
    }
  }

  // 11. Hohmann Transfer / Mission Planning
  const transferPlanets = mentionedBodies.filter((b) => (MAJOR_PLANETS as readonly string[]).includes(b) || b === 'pluto');
  if (
    transferPlanets.length >= 2 &&
    /\b(transfer|hohmann|mission|plan|fly|trip|journey|launch|delta|to|from|→|->)\b/.test(l)
  ) {
    const [fromId, toId] = transferPlanets;
    const h = calcHohmannTransfer(fromId, toId);
    const reply =
      `**${h.from} → ${h.to} Hohmann Transfer Mission Plan**\n` +
      `- **Departure burn (heliocentric):** \`${h.departureDvKms} km/s\`\n` +
      `- **Arrival burn (heliocentric):** \`${h.arrivalDvKms} km/s\`\n` +
      `- **Total transfer Δv:** \`${h.totalDvKms} km/s\`\n` +
      `- **Flight duration:** **${h.flightDays} days** (~${h.flightMonths} months)\n` +
      `- **Launch phase angle:** **${h.phaseAngleDeg}°** (${h.to} relative to ${h.from} at departure)\n` +
      (h.synodicDays ? `- **Launch window repeats every:** **${h.synodicDays} days**\n\n` : '\n') +
      `**Mission Steps:**\n` +
      `1. Launch when ${h.to} reaches **${h.phaseAngleDeg}°** phase alignment.\n` +
      `2. Execute your escape burn at low periapsis to maximize the **Oberth effect**.\n` +
      `3. Perform a small mid-course correction halfway through the ${h.flightDays}-day coast, then capture on arrival.\n` +
      `_${h.note}_`;

    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `A Hohmann transfer from ${h.from} to ${h.to} requires ${h.departureDvKms} kilometers per second at departure and ${h.arrivalDvKms} on arrival. Flight time is ${h.flightDays} days, about ${h.flightMonths} months, launching at a ${h.phaseAngleDeg} degree phase angle.`,
      tutorQuestion: `Why do we launch when ${h.to} is at ${h.phaseAngleDeg}° instead of when ${h.from} and ${h.to} are closest?`,
    });

    return {
      ...out,
      hohmann: h,
      topicTag: `${h.from} → ${h.to}`,
      suggestions: [`Design a ${h.to} lander`, `Tell me about ${h.to}`, 'Explain the Oberth effect'],
      contextUpdate: {
        lastTransfer: { from: fromId, to: toId },
        lastBody: toId,
        lastTopic: 'hohmann_concept',
        lastUserQuery: q,
        lastAssistantReply: reply,
      },
    };
  }

  // 12. Planet comparison
  if (mentionedBodies.length >= 2 && /\b(compare|vs|versus|difference|bigger|heavier|hotter)\b/.test(l)) {
    const a = calcPlanetInfo(mentionedBodies[0]);
    const b = calcPlanetInfo(mentionedBodies[1]);
    const reply =
      `**${a.body.name} vs ${b.body.name}**\n` +
      `- **Gravity:** ${a.body.name} \`${a.body.gravityMs2} m/s²\` vs ${b.body.name} \`${b.body.gravityMs2} m/s²\`\n` +
      `- **Radius:** ${a.body.name} \`${a.body.radiusKm.toLocaleString()} km\` vs ${b.body.name} \`${b.body.radiusKm.toLocaleString()} km\`\n` +
      `- **Escape speed:** ${a.body.name} \`${a.escapeVelocityKms} km/s\` vs ${b.body.name} \`${b.escapeVelocityKms} km/s\`\n` +
      `- **Mean temp:** ${a.body.name} \`${a.body.meanTempC} °C\` vs ${b.body.name} \`${b.body.meanTempC} °C\`\n` +
      `- **Day / Year:** ${a.body.name} (${a.body.dayLengthHours} h / ${a.body.orbitalPeriodDays} d) vs ${b.body.name} (${b.body.dayLengthHours} h / ${b.body.orbitalPeriodDays} d)\n` +
      `- **Atmospheres:** ${a.body.name} (${a.body.atmosphere}) vs ${b.body.name} (${b.body.atmosphere}).`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `${a.body.name} has gravity ${a.body.gravityMs2} meters per second squared and mean temperature ${a.body.meanTempC} Celsius, while ${b.body.name} has ${b.body.gravityMs2} and ${b.body.meanTempC} Celsius.`,
    });
    return {
      ...out,
      topicTag: `${a.body.name} vs ${b.body.name}`,
      suggestions: [`Plan a ${a.body.name} to ${b.body.name} transfer`, 'Quiz me'],
      contextUpdate: { lastBody: mentionedBodies[1], lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 13. Rocket engine comparison
  if (/\b(engines?|propulsion|merlin|raptor|rs-25|rl-10|ion|hall thruster|methalox|hydrolox|kerolox|nerva)\b/.test(l) && !/lander/.test(l)) {
    const lines = ROCKET_ENGINES.map(
      (e) => `- **${e.name}** (${e.propellant}): Vac Isp \`${e.ispVac} s\`, Thrust \`${e.thrustKn} kN\` — ${e.useCase}`
    ).join('\n');
    const reply = `**Spacecraft Propulsion Reference**\n${lines}\n\nTry the **Vehicle Lab** tab to assemble stages and test these engines live!`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: 'Kerolox engines like Merlin reach 311 seconds Isp, Methalox like Raptor hits 380 seconds, Hydrolox reaches 453 seconds, and ion thrusters exceed 3,000 seconds for deep-space cruising.',
    });
    return {
      ...out,
      topicTag: 'Propulsion',
      suggestions: ['Rocket equation Isp 380 wet 500 dry 55', 'Design a Mars lander'],
      contextUpdate: { lastTopic: 'rocket_eq', lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 14. Coder & Writer explicit synthesis
  if (
    mode === 'coder' ||
    /\b(write|generate|create|build|show me|give me)\b.*\b(code|script|function|program|algorithm|python|javascript|typescript|react|html|css|c\+\+|arduino|java|sql)\b/i.test(q)
  ) {
    const { markdown, spoken } = synthesizeCodeResponse(q);
    const out = formatForMode(markdown, mode === 'coder' ? 'smart' : mode, { isVoice, voiceText: spoken });
    return {
      ...out,
      topicTag: 'Code Synthesizer',
      suggestions: ['Write Python Hohmann transfer code', 'Write React task list component', 'Write SQL aggregation query'],
      contextUpdate: { lastTopic: 'algorithms_coding', lastUserQuery: q, lastAssistantReply: markdown },
    };
  }

  if (
    mode === 'writer' ||
    /\b(summarize|summary|tldr)\b/i.test(q) ||
    /\b(write|draft|compose|create|make)\b.*\b(poem|haiku|email|mail|letter|story|essay|log|speech|birthday|wish|study plan|schedule|routine)\b/i.test(q)
  ) {
    const { markdown, spoken } = synthesizeWritingResponse(q);
    const out = formatForMode(markdown, mode === 'writer' ? 'smart' : mode, { isVoice, voiceText: spoken });
    return {
      ...out,
      topicTag: 'Writing Studio',
      suggestions: ['Write a short sci-fi story about Europa', 'Draft a thank-you email', 'Build a study plan'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: markdown },
    };
  }

  // 15. Core Aerospace & STEM Knowledge Base
  const kbMatch = searchCoreKnowledge(q);
  const worldMatch = searchWorldEncyclopedia(q);

  if (kbMatch && (!worldMatch || kbMatch.score >= worldMatch.score) && (kbMatch.score >= 3.2 || mentionedBodies.length === 0)) {
    const e = kbMatch.entry;
    const out = formatForMode(e.detailed, mode, {
      isVoice,
      voiceText: e.voiceSummary,
      analogy: e.simpleAnalogy,
      tutorQuestion: e.tutorQuestion,
      codeSample: e.codeSample,
    });
    return {
      ...out,
      topicTag: e.title,
      suggestions: ['Explain that more simply', 'Quiz me on this', 'Plan an Earth → Mars mission'],
      contextUpdate: {
        lastTopic: e.id,
        lastBody: mentionedBodies[0] || context.lastBody,
        lastUserQuery: q,
        lastAssistantReply: e.detailed,
        pendingTutorCheck: mode === 'tutor' ? { topic: e.title, expectedHint: e.tutorHint } : undefined,
      },
    };
  }

  // 16. Broad World Encyclopedia (AI, Tech, Quantum, Biology, Cosmology, History, Wellness, Jokes)
  if (worldMatch && (worldMatch.score >= 3.0 || mentionedBodies.length === 0)) {
    const w = worldMatch.entry;
    const out = formatForMode(w.detailed, mode, {
      isVoice,
      voiceText: w.voice,
      analogy: w.simple,
    });
    return {
      ...out,
      topicTag: w.title,
      suggestions: w.followUps,
      contextUpdate: {
        lastTopic: w.id,
        lastUserQuery: q,
        lastAssistantReply: w.detailed,
      },
    };
  }

  // 17. Periodic Table Element Lookup
  const element = lookupElement(q);
  if (element) {
    const reply =
      `**${element.name} (${element.symbol}) — Atomic #${element.number}**\n` +
      `- **Atomic mass:** \`${element.mass} u\` · **Family:** ${element.group}\n` +
      `- **Why it matters:** ${element.note}`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `${element.name}, symbol ${element.symbol}, is element number ${element.number} with atomic mass ${element.mass}. ${element.note}`,
    });
    return {
      ...out,
      topicTag: `Element · ${element.symbol}`,
      suggestions: ['Tell me about Gold', 'Tell me about Hydrogen', 'How does photosynthesis work?'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 18. World Country & Capital Lookup
  const country = lookupCountry(q);
  if (country) {
    const reply =
      `**${country.name}** (${country.continent})\n` +
      `- **Capital:** **${country.capital}**\n` +
      `- **Currency:** ${country.currency}\n` +
      `- **Highlight:** ${country.fact}`;
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `${country.name} is in ${country.continent}. Its capital is ${country.capital}, and its currency is the ${country.currency}. ${country.fact}`,
    });
    return {
      ...out,
      topicTag: `Geography · ${country.name}`,
      suggestions: ['Tell me about Japan', 'What time is it in India?', 'Milestones of human history'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 19. Single Celestial Body Deep Telemetry
  if (mentionedBodies.length >= 1) {
    const targetId = mentionedBodies[0];
    const { body, escapeVelocityKms, surfaceGravityG } = calcPlanetInfo(targetId);
    const highlights = body.highlights.map((h) => `- ${h}`).join('\n');
    const reply =
      `**${body.name}** — ${body.summary}\n\n` +
      `**JPL Telemetry**\n` +
      `- Gravity: \`${body.gravityMs2} m/s²\` (${surfaceGravityG} g)\n` +
      `- Radius: \`${body.radiusKm.toLocaleString()} km\` · Escape speed: \`${escapeVelocityKms} km/s\`\n` +
      `- Day: \`${body.dayLengthHours} h\` · Year: \`${body.orbitalPeriodDays} days\`${body.distanceFromSunAu > 0 ? ` · Orbit: \`${body.distanceFromSunAu} AU\`` : ''}\n` +
      `- Mean temp: \`${body.meanTempC} °C\` · Moons: \`${body.moonsCount}\`\n` +
      `- Atmosphere: ${body.atmosphere}\n\n` +
      `**Key Insights**\n${highlights}\n\n` +
      `**Notable Missions:** ${body.notableMissions.join(', ')}`;

    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: `${body.name}: ${body.summary} Gravity is ${body.gravityMs2} meters per second squared, escape velocity is ${escapeVelocityKms} kilometers per second, and average temperature is ${body.meanTempC} Celsius.`,
      tutorQuestion: `Looking at ${body.name}’s gravity (${body.gravityMs2} m/s²) and atmosphere, would a lander rely more on parachutes or retro-rockets?`,
    });

    return {
      ...out,
      topicTag: body.name,
      suggestions:
        targetId !== 'earth' && targetId !== 'sun' && targetId !== 'moon'
          ? [`Plan an Earth to ${body.name} mission`, `How much would 70 kg weigh on ${body.name}?`, `Orbit around ${body.name} at 300 km`]
          : ['Plan an Earth to Mars mission', 'Orbit around Earth at 400 km', 'Quiz me'],
      contextUpdate: { lastBody: targetId, lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 20. Tutor check-in reply
  if (context.pendingTutorCheck && q.split(/\s+/).length <= 24) {
    const reply =
      `Great reasoning! Here is the key check for **${context.pendingTutorCheck.topic}**:\n` +
      `${context.pendingTutorCheck.expectedHint}\n\n` +
      `Ready to test yourself with **Quiz me**, or jump into a new topic?`;
    const out = formatForMode(reply, 'smart', {
      isVoice,
      voiceText: `Great reasoning! The key point is: ${context.pendingTutorCheck.expectedHint}`,
    });
    return {
      ...out,
      topicTag: 'Tutor Feedback',
      suggestions: ['Quiz me', 'How do orbits work?', 'Explain quantum computing'],
      contextUpdate: { pendingTutorCheck: undefined, lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 21. Live internet feeds boundary (news/weather/prices)
  if (/\b(weather|forecast|stock price|bitcoin price|today'?s news|latest news|live score)\b/.test(l)) {
    const reply =
      'I run **100% offline** with zero external API keys, so I don’t pull real-time internet feeds like live local weather, stock tickers, or breaking news. Everything else—space missions, math & algebra, science, world facts, coding, writing, file inspection, and quizzes—works right here instantaneously.';
    const out = formatForMode(reply, mode, {
      isVoice,
      voiceText: 'Because I run completely offline without external APIs, I cannot fetch live weather, news, or market prices. Ask me about space, science, math, coding, or writing instead.',
    });
    return {
      ...out,
      topicTag: 'Offline Mode',
      suggestions: ['What is the Mars Sol Date right now?', 'Plan an Earth → Mars mission', 'Explain climate change'],
      contextUpdate: { lastUserQuery: q, lastAssistantReply: reply },
    };
  }

  // 22. Varied, genuinely conversational open-ended response (never repeats one canned sentence!)
  const cleanedTopic = q
    .replace(/^(what|how|why|who|tell me about|explain|help me with|can you)\s+(is|are|do|does|did|can|to)?\s*/i, '')
    .replace(/\?+$/, '')
    .trim();
  const topicLabel = cleanedTopic || q.slice(0, 60);

  const openEndedVariants = [
    {
      md:
        `**Let’s unpack “${topicLabel}” together**\n` +
        `I’m running 100% offline right here, so let’s approach **${topicLabel}** directly:\n` +
        `- If you want an **explanation or breakdown**, tell me which part you’re most curious about.\n` +
        `- If you’re **writing or editing** something about it, paste your draft and I’ll proofread or summarize it.\n` +
        `- If it involves **numbers, code, or space telemetry**, give me the values and I’ll compute or code it on the spot.`,
      voice: `Tell me a little more about ${topicLabel}—are you looking for a quick explanation, advice, a calculation, or help writing something? I am listening.`,
    },
    {
      md:
        `**Good question about “${topicLabel}”**\n` +
        `To give you the most helpful answer offline, narrow down what you need:\n` +
        `1. **Quick Decision / Plan:** Share your goal or constraints and I’ll map out the clearest next steps.\n` +
        `2. **Learn or Quiz:** Ask me about science, spaceflight, history, AI, math, countries, or elements.\n` +
        `3. **Create Offline:** Open the **Studio** tab to make logos, signatures, or photo filters, or **Docs** to summarize any document.`,
      voice: `Interesting point about ${topicLabel}. Would you like to talk through the details together, turn it into a step-by-step plan, or explore a related science or space topic?`,
    },
    {
      md:
        `**Exploring “${topicLabel}”**\n` +
        `I’m right here with you offline—no external servers needed. Give me one more sentence of context about **${topicLabel}** (for instance, what problem you’re trying to solve or what outcome you want), and I’ll tailor a concrete plan, calculation, or draft for you.`,
      voice: `I hear you on ${topicLabel}. Give me just a bit more context on what you want to figure out, and we will work through it step by step.`,
    },
  ];

  const variantIdx = Math.abs(q.length + (context.lastUserQuery?.length || 0)) % openEndedVariants.length;
  const chosen = openEndedVariants[variantIdx];

  const out = formatForMode(chosen.md, mode, {
    isVoice,
    voiceText: chosen.voice,
  });

  return {
    ...out,
    topicTag: 'Nova Conversation',
    suggestions: ['Tell me something mind-blowing', 'Plan an Earth → Mars mission', 'Proofread: i am feeling great today', 'Solve 2x + 5 = 19'],
    contextUpdate: { lastUserQuery: q, lastAssistantReply: chosen.md },
  };
}

export function generateOfflineQuiz(messages: ChatMessage[], context: ConversationContext): QuizQuestion[] {
  const pool: QuizQuestion[] = [];
  const allText = messages.map((m) => m.text).join(' ').toLowerCase();

  for (const entry of KNOWLEDGE_BASE) {
    if (entry.id === context.lastTopic || entry.keywords.some((kw) => allText.includes(kw))) {
      pool.push(...entry.quizzes);
    }
  }

  const bodies = findMentionedBodies(allText);
  if (context.lastBody && !bodies.includes(context.lastBody)) bodies.unshift(context.lastBody);

  for (const id of bodies.slice(0, 2)) {
    const b = CELESTIAL_BODIES[id];
    if (!b || b.id === 'sun') continue;
    const g = b.gravityMs2;
    const opts = [g, Number((g * 0.55).toFixed(2)), Number((g * 1.45).toFixed(2)), Number((g + 4.2).toFixed(2))].sort(
      (x, y) => x - y
    );
    pool.unshift({
      q: `What is the surface gravity on ${b.name}?`,
      options: opts.map((v) => `${v} m/s²`),
      answer: opts.indexOf(g),
      why: `${b.name} has a surface gravity of ${g} m/s² (~${Math.round((g / 9.81) * 100)}% of Earth’s).`,
    });
  }

  if (context.lastTransfer) {
    try {
      const h = calcHohmannTransfer(context.lastTransfer.from, context.lastTransfer.to);
      pool.unshift({
        q: `Approximately how long does a classic Hohmann transfer take from ${h.from} to ${h.to}?`,
        options: [
          `${Math.max(30, Math.round(h.flightDays * 0.45))} days`,
          `${h.flightDays} days`,
          `${Math.round(h.flightDays * 1.65)} days`,
          `${Math.round(h.flightDays * 2.4)} days`,
        ],
        answer: 1,
        why: `Half the transfer ellipse period from ${h.from} to ${h.to} is ~${h.flightDays} days (${h.flightMonths} months).`,
      });
    } catch {
      // ignore
    }
  }

  const fallbackPool = KNOWLEDGE_BASE.flatMap((e) => e.quizzes);
  const dedup = new Map<string, QuizQuestion>();
  for (const q of [...pool, ...fallbackPool]) {
    if (!dedup.has(q.q)) dedup.set(q.q, q);
  }
  return [...dedup.values()].slice(0, 4);
}

export const MODE_DESCRIPTIONS: Record<NovaMode, { label: string; short: string; greeting: string }> = {
  space: {
    label: 'Cosmos',
    short: 'Orbital mechanics, JPL telemetry & spacecraft design',
    greeting: 'Plan interplanetary missions, explore JPL solar system data, solve math, or talk hands-free—100% offline with zero API keys.',
  },
  smart: {
    label: 'Assistant',
    short: 'Broad offline knowledge, algebra, world facts & memory',
    greeting: 'Ask about science, AI, world countries, chemistry, algebra, coding, writing, or teach me personal notes to remember locally.',
  },
  tutor: {
    label: 'Tutor',
    short: 'Step-by-step teaching with analogies & check questions',
    greeting: 'Learn physics, spaceflight, biology, or programming step by step with everyday analogies and comprehension checks.',
  },
  coder: {
    label: 'Coder',
    short: 'Runnable Python, TS, React, C++, Java & SQL code + audits',
    greeting: 'Generate clean runnable code in 8 languages or attach a source file for instant offline static analysis.',
  },
  writer: {
    label: 'Writer',
    short: 'Summarizer, emails, stories, poems & study plans',
    greeting: 'Summarize pasted text, draft emails, poems, stories, or structured study schedules offline with editorial polish tips.',
  },
};

export const WELCOME_PROMPTS: Array<{ label: string; prompt: string; action?: 'file' }> = [
  {
    label: 'Plan an Earth → Mars mission',
    prompt: 'Plan an Earth to Mars mission: what delta-v and flight time does a Hohmann transfer need, and how do launch windows work?',
  },
  {
    label: 'How does AI & DNA work?',
    prompt: 'Explain how modern AI and neural networks work in clear words.',
  },
  {
    label: 'Solve 2x + 5 = 19',
    prompt: 'Solve 2x + 5 = 19',
  },
  {
    label: 'Inspect a photo or code file',
    prompt: 'Analyze what is in this attachment and explain its key details.',
    action: 'file',
  },
];

export const LIVE_VOICE_PROMPTS = [
  'I’m feeling a little anxious',
  'Tell me something mind-blowing',
  'Plan an Earth to Mars mission',
  'How does AI work?',
  'Give me motivation',
  'Tell me a space joke',
];

export { cap };
