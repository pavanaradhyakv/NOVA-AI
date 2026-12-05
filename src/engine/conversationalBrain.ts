export interface ConversationalReply {
  markdown: string;
  spoken: string;
  topicTag: string;
  suggestions: string[];
  followUpContext?: string;
}

// Track turn counter so replies naturally vary and NEVER feel stuck repeating one phrase
let turnCounter = 0;
const pick = <T,>(items: T[]): T => items[(turnCounter++) % items.length];

const COMMON_TYPOS: Array<[RegExp, string, string]> = [
  [/\bteh\b/gi, 'the', 'teh → the'],
  [/\brecieve\b/gi, 'receive', 'recieve → receive'],
  [/\bdefinately\b/gi, 'definitely', 'definately → definitely'],
  [/\bseperate\b/gi, 'separate', 'seperate → separate'],
  [/\boccured\b/gi, 'occurred', 'occured → occurred'],
  [/\bbecuase\b|\bbecouse\b/gi, 'because', 'becuase → because'],
  [/\buntill\b/gi, 'until', 'untill → until'],
  [/\bwierd\b/gi, 'weird', 'wierd → weird'],
  [/\balot\b/gi, 'a lot', 'alot → a lot'],
  [/\bthier\b/gi, 'their', 'thier → their'],
  [/\bwich\b/gi, 'which', 'wich → which'],
  [/\btommorow\b|\btommorow\b|\btomorow\b/gi, 'tomorrow', 'tommorow → tomorrow'],
  [/\bandriod\b/gi, 'Android', 'andriod → Android'],
  [/\bcoorectly\b|\bcorectly\b/gi, 'correctly', 'coorectly → correctly'],
  [/\bdidnot\b/gi, 'did not', 'didnot → did not'],
  [/\brequied\b/gi, 'required', 'requied → required'],
  [/\bresoures\b/gi, 'resources', 'resoures → resources'],
  [/\bbulid\b/gi, 'build', 'bulid → build'],
  [/\bdont\b/gi, "don't", "dont → don't"],
  [/\bcant\b/gi, "can't", "cant → can't"],
  [/\bwont\b/gi, "won't", "wont → won't"],
  [/\bim\b/g, "I'm", "im → I'm"],
  [/\bive\b/gi, "I've", "ive → I've"],
  [/\bi\b/g, 'I', 'lowercase "i" → "I"'],
  [/\b(the|a|an|to|is|in|of)\s+\1\b/gi, '$1', 'removed repeated word'],
  [/\s{2,}/g, ' ', 'collapsed extra spaces'],
];

export interface ProofreadResult {
  corrected: string;
  changes: string[];
  wordCount: number;
  sentenceCount: number;
  readabilityNote: string;
}

export function proofreadTextOffline(raw: string): ProofreadResult {
  let text = raw.trim();
  const changes: string[] = [];

  for (const [regex, replacement, label] of COMMON_TYPOS) {
    if (regex.test(text)) {
      text = text.replace(regex, replacement);
      if (!changes.includes(label)) changes.push(label);
    }
  }

  // Capitalize start of text and sentence openings
  const beforeCap = text;
  text = text.replace(/(^|[.!?]\s+)([a-z])/g, (_, pre: string, ch: string) => pre + ch.toUpperCase());
  if (text !== beforeCap) changes.push('capitalized sentence openings');

  // Ensure ending punctuation on multi-word sentences
  if (text.length > 10 && !/[.!?]$/.test(text)) {
    text += '.';
    changes.push('added closing punctuation');
  }

  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const avgLen = words.length / Math.max(1, sentences.length);
  const readabilityNote =
    avgLen > 24
      ? 'Long sentences detected — consider splitting one or two for faster mobile reading.'
      : avgLen < 7 && words.length > 15
        ? 'Short, punchy cadence — very easy to scan.'
        : 'Balanced, clear sentence rhythm.';

  return {
    corrected: text,
    changes,
    wordCount: words.length,
    sentenceCount: Math.max(1, sentences.length),
    readabilityNote,
  };
}

/**
 * Handles natural human conversation, emotional support, daily life questions,
 * proofreading, and follow-up dialogue — essential so Live Voice feels genuinely alive!
 */
export function tryConversationalReply(
  query: string,
  userName: string,
  lastTopic?: string
): ConversationalReply | null {
  const q = query.trim();
  const l = q.toLowerCase();
  const nameSuffix = userName ? `, ${userName}` : '';

  // 1. Explicit proofreading request
  const proofMatch = q.match(/^(?:please\s+)?(?:proofread|fix grammar|correct|check spelling|polish)\s*:?\s*(.+)$/is);
  if (proofMatch && proofMatch[1].trim().length > 8) {
    const res = proofreadTextOffline(proofMatch[1]);
    const changeList =
      res.changes.length > 0
        ? res.changes.map((c) => `- ${c}`).join('\n')
        : '- No spelling or basic grammar errors found — your phrasing looks clean!';
    return {
      markdown:
        `**Proofread Version**\n${res.corrected}\n\n` +
        `**Fixes & Notes (${res.wordCount} words)**\n${changeList}\n- **Readability:** ${res.readabilityNote}`,
      spoken: `Here is your polished version: ${res.corrected}`,
      topicTag: 'Proofreading',
      suggestions: ['Summarize this text', 'Draft a professional email'],
    };
  }

  // 2. Emotional support & feelings (e.g. "I'm feeling a little anxious", "I'm stressed", "sad", "tired")
  if (/\b(anxious|anxiety|worried|nervous|panic|overwhelmed|stressed|stress)\b/.test(l)) {
    const reply = pick([
      `I’m sorry to hear that${nameSuffix}. Anxiety can feel heavy and distracting. Do you want to tell me a little more about what’s on your mind, or try a quick 30-second breathing reset together?`,
      `That sounds really tough${nameSuffix}. When stress piles up, your mind tries to solve everything at once. What’s the biggest thing weighing on you right now?`,
      `Take a slow breath with me—two short inhales through your nose, and one long, gentle exhale. You don’t have to figure out everything this minute. Want to talk through what triggered it?`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Conversation',
      followUpContext: 'emotional_support',
      suggestions: ['Guide me through a breathing reset', 'Help me organize my tasks', 'Tell me something calming'],
    };
  }

  if (/\b(breathing|breathe|calm me down|relax|meditate|grounding)\b/.test(l)) {
    const reply =
      'Let’s do a quick **physiological sigh** together:\n' +
      '1. Take a deep inhale through your nose until your lungs feel nearly full.\n' +
      '2. Take one tiny extra sip of air at the top.\n' +
      '3. Slowly exhale through your mouth for 6 seconds, dropping your shoulders.\n\n' +
      'Repeat that three times—it directly signals your nervous system to slow your heart rate. How do you feel after a round?';
    return {
      markdown: reply,
      spoken:
        'Let us do a quick breathing reset. Take a deep breath in through your nose, add one tiny extra sip of air at the top, and slowly breathe all the way out for six seconds while dropping your shoulders. Repeat that three times—it calms your heart rate right away.',
      topicTag: 'Calm Reset',
      followUpContext: 'emotional_support',
      suggestions: ['Tell me a peaceful space story', 'Help me plan my day'],
    };
  }

  if (/\b(sad|lonely|down|depressed|upset|hurt|crying|bad day|heartbroken|unhappy)\b/.test(l)) {
    const reply = pick([
      `I’m really glad you told me${nameSuffix}. Having a rough day can feel isolating, and it’s completely okay not to be okay right now. Would you like to vent about what happened, or would a gentle distraction help more?`,
      `I hear you${nameSuffix}, and I’m right here with you. You don’t have to carry a heavy mood alone. Do you want to talk it through, or hear a story or fun space fact to take your mind off things for a bit?`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Conversation',
      followUpContext: 'emotional_support',
      suggestions: ['I want to talk about it', 'Distract me with something cool', 'Give me motivation'],
    };
  }

  if (/\b(tired|exhausted|sleepy|can'?t sleep|insomnia|burnt out|burnout)\b/.test(l)) {
    const reply =
      `Sounds like your battery is running low${nameSuffix}. If it’s late and you can’t sleep, dimming your screen, unclenching your jaw, and slowly counting backward from 300 by 3s often quiets a racing mind. If you still have things to finish today, want me to help you trim your to-do list to just the top two essentials?`;
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Rest & Recovery',
      suggestions: ['Help me prioritize 2 tasks', 'Tell me a calming story', 'How does sleep help memory?'],
    };
  }

  if (/\b(happy|excited|awesome news|great day|proud|celebrat|feeling good|wonderful)\b/.test(l)) {
    const reply = pick([
      `I love hearing that${nameSuffix}! What made today so good? Tell me all about it!`,
      `That’s awesome energy${nameSuffix}! Celebrate that win—what’s the highlight so far?`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Conversation',
      suggestions: ['Tell me a fun fact', 'Plan a space mission', 'Quiz me'],
    };
  }

  // 3. Natural conversational follow-up when user opens up about exams, work, family, or decisions
  if (
    lastTopic === 'emotional_support' ||
    /\b(exam tomorrow|test tomorrow|interview tomorrow|deadline|too much work|don't know what to do|hard decision|confused)\b/.test(l)
  ) {
    if (/\b(exam|test|study|homework|grades|college|school)\b/.test(l)) {
      const reply =
        `Exam pressure is so real${nameSuffix}, especially the night before. Here’s the smartest move right now: pick only the **3 highest-yield topics**, spend 20 minutes testing yourself on each, and protect a full night of sleep—your brain actually locks memories in while you sleep. What subject is your exam on? I can quiz you or explain tricky concepts right now.`;
      return {
        markdown: reply,
        spoken: `Exam pressure is very real${nameSuffix}. Pick just your top three topics, spend 20 focused minutes testing yourself on each, and get real sleep so your brain locks it in. Tell me the subject and I will help you review right now.`,
        topicTag: 'Exam Coach',
        suggestions: ['Build a study plan', 'Quiz me', 'Explain physics basics'],
      };
    }
    if (/\b(decision|choose|choice|option|should i)\b/.test(l)) {
      const reply =
        `When a decision feels tangled, try the **10-10-10 test**: how will you feel about this choice in **10 minutes**, **10 months**, and **10 years**? Tell me the two options you’re weighing and I’ll help you compare the real trade-offs clearly.`;
      return {
        markdown: reply,
        spoken: `Try the 10, 10, 10 test: how will each choice feel in 10 minutes, 10 months, and 10 years? Tell me the options you are comparing and we will weigh them together.`,
        topicTag: 'Decision Helper',
        suggestions: ['Help me make a plan', 'Guide me through a breathing reset'],
      };
    }
  }

  // 4. Casual conversational questions ("how are you", "what are you doing", "talk to me", "motivate me", "good night")
  if (/\b(how are you|how's it going|how do you feel|what's up|whats up|how are u)\b/.test(l)) {
    const reply = pick([
      `I’m doing great${nameSuffix}—sharp, awake, and running 100% right here on your device! How is your day going?`,
      `All systems nominal${nameSuffix}, and happy to chat with you! What’s on your mind right now?`,
      `I’m feeling ready to help${nameSuffix}! Whether you want to plan a Mars mission, solve math, create a logo, or just talk freely, I’m listening.`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Chat',
      suggestions: ['Tell me something mind-blowing', 'Plan an Earth → Mars mission', 'Help me with a study plan'],
    };
  }

  if (/\b(good morning|morning)\b/.test(l) && q.split(/\s+/).length <= 5) {
    const reply = `Good morning${nameSuffix}! Wishing you a focused, energized day ahead. Want to plan your priorities, learn something cool in 60 seconds, or check today’s Mars Sol Date?`;
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Morning Greeting',
      suggestions: ['Build a daily routine', 'What is the Mars Sol Date?', 'Give me motivation'],
    };
  }

  if (/\b(good night|goodnight|going to sleep|time for bed)\b/.test(l)) {
    const reply = `Good night${nameSuffix}! Rest well and recharge—I’ll be right here offline whenever you wake up.`;
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Good Night',
      suggestions: ['Tell me a short calming story'],
    };
  }

  if (/\b(motivat|inspir|quote|encourage|give up|keep going)\b/.test(l)) {
    const reply = pick([
      `**Remember this${nameSuffix}:** Rockets burn nearly 90% of their energy just breaking free of the launchpad’s gravity. The hardest part of any goal is always the start—once you build momentum, staying in orbit takes a fraction of the effort. Take one tiny step right now.`,
      `**Perspective shift:** Every expert you admire started out clumsy, uncertain, and Googling the basics. Consistency beats perfection every single time—show up for 10 honest minutes today and let compounding do the heavy lifting.`,
    ]);
    return {
      markdown: reply,
      spoken: reply.replace(/\*\*/g, ''),
      topicTag: 'Motivation',
      suggestions: ['Build a 25-minute focus plan', 'Tell me about Apollo and Chandrayaan'],
    };
  }

  if (/\b(something cool|something interesting|mind[- ]?blowing|random fact|teach me something|did you know)\b/.test(l)) {
    const reply = pick([
      `**Mind-Blowing Fact:** One teaspoon of a **neutron star** weighs around **4 billion tonnes**—roughly the weight of Mount Everest packed into a sugar cube—because gravity crushes electrons and protons together!`,
      `**Mind-Blowing Fact:** Because **Venus** spins backwards so slowly, a single Venusian day (243 Earth days) is longer than a Venusian year (225 Earth days)—meaning you’d celebrate your birthday before the Sun even sets once!`,
      `**Mind-Blowing Fact:** Every GPS navigation app on your phone uses **Einstein’s General Relativity** every second—without correcting for satellite clocks ticking faster in weaker gravity, GPS maps would drift by **11 kilometers every day**!`,
      `**Mind-Blowing Fact:** **Octopuses** have three hearts, blue copper-based blood, and two-thirds of their neurons distributed inside their arms—meaning each arm can partially explore and taste objects independently!`,
    ]);
    return {
      markdown: reply,
      spoken: reply.replace(/\*\*/g, ''),
      topicTag: 'Discovery',
      suggestions: ['Tell me another interesting fact', 'Explain neutron stars', 'Quiz me'],
    };
  }

  if (/\b(talk to me|let'?s talk|let'?s chat|keep talking|say something|are you there|hello there|can you hear me|testing)\b/.test(l)) {
    const reply = pick([
      `I hear you loud and clear${nameSuffix}! What would you like to talk about—space exploration, tech, daily life, a coding idea, or a trivia quiz?`,
      `I’m right here and listening${nameSuffix}. Ask me any question, share what’s on your mind, or say “tell me something interesting” to kick things off!`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Live Chat',
      suggestions: ['Tell me something interesting', 'Plan an Earth → Mars mission', 'How does AI work?'],
    };
  }

  if (/\b(food|dinner|lunch|breakfast|hungry|eat|recipe|cook)\b/.test(l)) {
    const reply =
      `**Quick 10-Minute Meal Ideas**\n` +
      `- **Savory Protein Bowl:** Warm rice or toast topped with spiced scrambled eggs or paneer/tofu, sautéed spinach, and a squeeze of lemon.\n` +
      `- **Garlic Chickpea Wrap:** Mash warm chickpeas with olive oil, cumin, salt, and veggies inside a flatbread.\n` +
      `- **Energy Smoothie:** Banana, oats, peanut butter, milk/yogurt, and a pinch of cinnamon.\n\n` +
      `Tell me what ingredients you have in your kitchen and I’ll combine them into a quick idea!`;
    return {
      markdown: reply,
      spoken: 'For a fast ten-minute meal, try a spiced egg or paneer rice bowl with greens, a warm garlic chickpea wrap, or a banana oat smoothie. Tell me what ingredients you have and I will suggest a combo!',
      topicTag: 'Quick Meal Ideas',
      suggestions: ['Give me everyday wellness tips', 'Build a daily routine'],
    };
  }

  if (/\b(yes|yeah|yep|sure|okay|ok|go ahead|tell me more|continue|more)\b/i.test(l) && q.split(/\s+/).length <= 4) {
    const reply = pick([
      `Awesome—let’s keep going! Would you like to dive deeper into space missions, learn a surprising science concept, solve a problem, or try a quick 4-question quiz?`,
      `I’m with you! Tell me the exact direction you want to take—or ask any question out loud and I’ll jump right in.`,
    ]);
    return {
      markdown: reply,
      spoken: reply,
      topicTag: 'Continue',
      suggestions: ['Tell me something interesting', 'Quiz me', 'Plan an Earth → Saturn transfer'],
    };
  }

  return null;
}
