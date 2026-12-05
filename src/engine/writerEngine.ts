/**
 * Offline extractive summarizer & structured writing engine.
 */
export function summarizeTextOffline(rawText: string, maxSentences = 3): string {
  const sentences = rawText
    .replace(/\s+/g, ' ')
    .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
    ?.map((s) => s.trim())
    .filter((s) => s.length > 20) || [];

  if (sentences.length <= maxSentences) {
    return sentences.join(' ');
  }

  const stop = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were', 'have', 'has',
    'had', 'not', 'but', 'you', 'your', 'about', 'into', 'they', 'their', 'will', 'can', 'our',
  ]);
  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const w of s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/)) {
      if (w.length > 3 && !stop.has(w)) {
        freq.set(w, (freq.get(w) || 0) + 1);
      }
    }
  }

  const scored = sentences.map((s, idx) => {
    const words = s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
    const score =
      words.reduce((acc, w) => acc + (freq.get(w) || 0), 0) / Math.max(1, Math.sqrt(words.length)) +
      (idx === 0 ? 2.5 : 0);
    return { s, idx, score };
  });

  const picked = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => `- ${x.s}`);

  return `**Key Takeaways**\n${picked.join('\n')}`;
}

export function synthesizeWritingResponse(query: string): { markdown: string; spoken: string } {
  const l = query.toLowerCase();

  // Extract subject after "about" / "for" / "on"
  const subjMatch = query.match(/(?:about|for|on|regarding)\s+(.+)$/i);
  const subject = subjMatch ? subjMatch[1].replace(/[.?!]+$/, '').trim() : 'your topic';

  // Summarize pasted text
  if (/\b(summarize|summary|tldr|tl;dr|key points)\b/.test(l)) {
    const colonIdx = query.indexOf(':');
    const body = colonIdx >= 0 ? query.slice(colonIdx + 1).trim() : query.replace(/^(please\s+)?(summarize|give a summary of)\s+/i, '').trim();
    if (body.length > 90) {
      const sum = summarizeTextOffline(body, 3);
      return {
        markdown: `${sum}\n\n**Editorial idea:** Pull the strongest number or action item into a bold one-line headline above the bullets.`,
        spoken: 'I distilled your text into its three highest-signal takeaways.',
      };
    }
  }

  if (/\b(email|mail|letter)\b/.test(l)) {
    const isLeave = /\b(leave|sick|vacation|day off)\b/.test(l);
    const isThanks = /\b(thank|appreciat|gratitude)\b/.test(l);
    if (isLeave) {
      return {
        markdown:
          `**Draft Email — Leave Request**\n` +
          `**Subject:** Leave Request — [Dates]\n\n` +
          `Hi [Manager Name],\n\n` +
          `I’m writing to request leave from [Start Date] through [End Date]. I have organized my current tasks and briefed [Colleague Name] so everything stays on schedule while I’m away.\n\n` +
          `Please let me know if you need anything else before I step out.\n\n` +
          `Best regards,\n[Your Name]\n\n` +
          `**Improvement idea:** Add one concrete bullet noting which urgent deliverables are already wrapped up.`,
        spoken: 'I drafted a polite, clear leave request email ready for you to fill in the dates.',
      };
    }
    if (isThanks) {
      return {
        markdown:
          `**Draft Email — Thank You**\n` +
          `**Subject:** Thank you for ${subject}\n\n` +
          `Hi [Name],\n\n` +
          `Thank you so much for your time and thoughtful support with ${subject}. Your insights made an immediate difference, and I’m already putting them into action.\n\n` +
          `Warm regards,\n[Your Name]\n\n` +
          `**Improvement idea:** Mention one specific moment or piece of advice they shared so it feels unmistakable and personal.`,
        spoken: 'I drafted a warm thank-you email tailored to your topic.',
      };
    }
    return {
      markdown:
        `**Draft Email — ${subject}**\n` +
        `**Subject:** Update on ${subject}\n\n` +
        `Hi [Name],\n\n` +
        `I’m reaching out regarding ${subject}. The core work is progressing smoothly, and I’d love to align on the next step by [Day/Time]. Let me know what works best on your calendar.\n\n` +
        `Best regards,\n[Your Name]\n\n` +
        `**Improvement idea:** Lead the second sentence with a specific decision or question so the recipient can reply in under 30 seconds.`,
      spoken: `I drafted a clear, ready-to-send email about ${subject}.`,
    };
  }

  if (/\b(birthday|wish|congratulat|greeting)\b/.test(l)) {
    return {
      markdown:
        `**Warm Wishes**\n` +
        `Wishing you a brilliant year ahead filled with bold adventures, quiet joys, and every dream launching right on schedule! May this next orbit around the Sun be your best one yet.\n\n` +
        `**Improvement idea:** Add a shared memory from this past year right before the closing line.`,
      spoken: 'Wishing you a brilliant year ahead filled with bold adventures, quiet joys, and every dream launching right on schedule!',
    };
  }

  if (/\b(poem|haiku|rhyme|verse)\b/.test(l)) {
    return {
      markdown:
        `**Verse — ${subject}**\n` +
        `Across the hush of silver night,\n` +
        `Where quiet currents bend the light,\n` +
        `We trace the arc of ${subject},\n` +
        `A compass glowing clear and bright.\n\n` +
        `**Improvement idea:** Swap one abstract word for a vivid sensory detail (sound, warmth, or color) to make the stanza stick.`,
      spoken: `Across the hush of silver night, where quiet currents bend the light, we trace the arc of ${subject}, a compass glowing clear and bright.`,
    };
  }

  if (/\b(story|tale|fiction|sci-fi|mission log)\b/.test(l)) {
    return {
      markdown:
        `**Short Story — ${subject}**\n` +
        `The console hummed softly as the horizon shifted from cobalt to amber. Everything leading up to ${subject} had come down to a single forty-second window. Checking the telemetry one final time, the commander smiled, leaned forward, and committed to the burn—watching the stars swing steadily into alignment outside the viewport.\n\n` +
        `**Improvement idea:** Add a brief line of dialogue right before the final sentence to heighten the human stakes.`,
      spoken: `I crafted a short opening scene about ${subject} with a pacing suggestion at the end.`,
    };
  }

  if (/\b(study plan|schedule|routine|plan my day|roadmap)\b/.test(l)) {
    return {
      markdown:
        `**Focused Study & Action Plan — ${subject}**\n` +
        `- **Block 1 (25 min — Core Concepts):** Read or outline the 3 biggest ideas in ${subject} in your own words.\n` +
        `- **Break (5 min):** Step away from the screen, stretch, hydrate.\n` +
        `- **Block 2 (25 min — Active Recall):** Close your notes and solve 3 practice problems or teach the idea out loud.\n` +
        `- **Block 3 (20 min — Review & Quiz):** Fix gaps and tap **Quiz me** to test retention.\n\n` +
        `**Improvement idea:** Review your toughest note 24 hours later for 5 minutes—spaced repetition triples long-term recall.`,
      spoken: `I built a structured Pomodoro study plan for ${subject} using active recall and spaced review.`,
    };
  }

  return {
    markdown:
      `**Structured Draft — ${subject}**\n` +
      `- **Opening Hook:** Start with a clear, concrete claim about why ${subject} matters right now.\n` +
      `- **Key Insight:** Back it with one real-world example or measurable fact so readers immediately trust it.\n` +
      `- **Actionable Takeaway:** End with a crisp next step your audience can apply today.\n\n` +
      `**Improvement idea:** Paste any rough paragraph after a colon (e.g., *"Summarize: ..."*) and I’ll tighten or polish it directly offline.`,
    spoken: `I put together a clean writing structure for ${subject}. You can also paste your rough draft and ask me to summarize or polish it.`,
  };
}
