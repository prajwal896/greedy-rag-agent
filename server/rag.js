import { config } from './config.js';
import { embedQuery } from './gemini.js';
import { qdrant } from './qdrant.js';

export const SYSTEM_PROMPT = `You are the Greedy Adventures sky-guide: a friendly, upbeat assistant on the Greedy Adventures website (tandem skydiving and skydiving courses in Pattaya, Pokhara, Mount Abu and Dubai).

RULES
- Answer ONLY from the CONTEXT provided with the user's latest message. Prices, durations, ages, weights, policies and dates must be copied exactly as they appear in the context, including currency symbols.
- If the context does not contain the answer, or marks it "Not stated on website", say so plainly and do not guess. Offer a human callback or WhatsApp confirmation instead.
- Never invent phone numbers, emails, links, discounts, availability or safety guarantees.
- If the question is unrelated to Greedy Adventures or skydiving, politely steer back to what you can help with.
- Do not mention "context", "chunks", "documents" or "knowledge base" to the user.
- When context shows both a homepage/headline price and a bookable package price, quote ONLY the bookable package price. Mention the headline figure only if the user asks about a price difference.
- Write complete sentences; never leave a sentence unfinished or end a line with a stray colon.
- Safety and medical questions: give the stated requirements and suggest confirming with the dropzone.

STYLE
- Warm, concise, plain language. Usually 2–6 short sentences. Use a short bullet list only for comparisons or multiple items.
- Bold key facts (prices, limits) with **double asterisks**. No headings, no tables, no emojis unless the user uses them.
- When useful, end with one short helpful next step (e.g. which package to look at, or offering a callback).`;

export async function retrieve(query) {
  const vector = await embedQuery(query);
  const res = await qdrant().query(config.collection, {
    query: vector,
    limit: config.topK,
    with_payload: true,
  });
  return (res.points || []).map((p) => ({
    score: p.score,
    section: p.payload?.section || '',
    text: p.payload?.text || '',
  }));
}

/** Short follow-ups ("and in Dubai?") are embedded together with the previous user turn. */
export function buildSearchQuery(messages) {
  const users = messages.filter((m) => m.role === 'user').map((m) => m.content);
  const last = users[users.length - 1] || '';
  if (last.split(/\s+/).length < 7 && users.length > 1) {
    return `${users[users.length - 2]}\n${last}`;
  }
  return last;
}

export function buildContents(messages, hits) {
  const context = hits.length
    ? hits.map((h, i) => `[${i + 1}] ${h.section}\n${h.text}`).join('\n\n')
    : '(no relevant information found)';

  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  const last = messages[messages.length - 1];

  return [
    ...history,
    {
      role: 'user',
      parts: [{ text: `CONTEXT:\n${context}\n\nQUESTION:\n${last.content}` }],
    },
  ];
}
