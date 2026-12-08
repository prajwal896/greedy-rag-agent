# Greedy Adventures — RAG Agent (Sky-guide)

A static copy of the greedyadventures.com homepage is the backdrop. On top of it sits a
skydiver in the bottom-right corner. Click him: he flies to the top of the screen leaving a
blue trail, and a beige chat panel forms in his wake. Answers come from your knowledge-base
PDF via **Qdrant** (vector search) + **Gemini Flash** (generation, with automatic model fallback).

## 1. What you need (3 secrets, all go in `.env`)

| Value | Where to find it |
|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey → **Create API key** |
| `QDRANT_URL` | https://cloud.qdrant.io → your cluster → **Cluster URL** (keep the `:6333` port) |
| `QDRANT_API_KEY` | Same cluster page → **API Keys** tab → **Create** (copy it immediately, it is shown once) |

Also installed on your machine: **Node.js 18.17+** (https://nodejs.org, check with `node -v`).

## 2. Run it

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env   → then fill in the 3 values
npm run check               # optional: tests keys, Qdrant, embeddings, Flash models
npm run ingest              # reads /knowledge → embeds → stores in Qdrant (run once, and after any KB change)
npm start                   # open http://localhost:3000
```

## 3. Things you may want to change

| What | Where |
|---|---|
| Knowledge base | Replace/add `.pdf`, `.md`, `.txt` in `/knowledge`, then `npm run ingest` |
| Skydiver image | `public/agent/skydiver.png` (transparent PNG, head toward upper-left works best) |
| Skydiver position | `public/agent/agent.css` → `--ga-right`, `--ga-diver-bottom` (default sits just above the site's "Contact us" button) |
| Chat colours | `public/agent/agent.css` → `--ga-beige`, `--ga-accent`, … at the top |
| Animation speed | `public/agent/agent.js` → `UP_MS` (open) and `DOWN_MS` (close) |
| Bot personality / rules | `server/rag.js` → `SYSTEM_PROMPT` |
| Gemini model order | Nothing to do (auto-discovery). Optional override: `GEMINI_MODELS=` in `.env` |

## 4. Gemini model fallback (no more manual updates)

On each start the server asks Google for the models your key can use, keeps the **Flash**
ones (no TTS/image/live/pro), and sorts newest → oldest, full Flash before Flash-Lite. A
hard-coded list in `server/config.js` is appended as a safety net. If a model errors (404,
403, 429, 5xx, timeout, empty reply) before answering, the next one is tried automatically
and the failed one is skipped for a few minutes. Visit `/api/health` to see the current order.

## 5. Deploying

Any Node host works (Render, Railway, Fly, a VPS). Set the same variables as environment
variables, run `npm run ingest` once (locally is fine — it writes to your Qdrant cloud), and
start with `npm start`. Set `TRUST_PROXY=1` behind a proxy so the rate-limiter sees real IPs.
Do **not** commit `.env`.

See `LOW_LEVEL_DESIGN.md` (delivered separately) for the full internal walkthrough.

## 6. Live demo

**https://greedy-rag-agent.vercel.app** — homepage copy with the sky-guide
chat widget (click the skydiver, bottom-right). Health check:
https://greedy-rag-agent.vercel.app/api/health

## 7. Why a custom widget instead of a chat SDK

I researched the usual approach (embeddable chat SDKs / default chat
templates) and deliberately did not use one. Every website's chat widget
looks the same, and the brief explicitly said no default chat template.
For a skydiving company, the entry point itself should feel like the
product: a skydiver sits in the corner, flies up leaving a trail, and the
chat panel forms in his wake, in Greedy's own cream/orange theme. A custom
widget (vanilla JS + CSS, ~16 KB) also keeps full control over streaming,
grounding and styling with zero extra dependency weight. The trade-off is
owning the widget code myself, which is small and fully in
`public/agent/`.

## 8. Architecture

```
knowledge/*.md ──► scripts/ingest.js ──► chunker ──► Gemini embeddings ──► Qdrant Cloud
                                                                             │
user question ──► embed query ──► Qdrant top-6 chunks ──► Gemini Flash (SSE) ──► widget
```

- **Knowledge base:** the entire greedyadventures.com site scraped into one
  structured MD file (787 lines, 13 sections), including a flag that
  homepage headline prices are lower than bookable prices — the agent only
  ever quotes bookable prices.
- **Retrieval:** Qdrant Cloud, collection `greedy_adventures_kb`, 768-dim
  cosine vectors from `gemini-embedding-001`, 60 chunks.
- **Generation:** Gemini Flash with automatic model discovery + fallback
  (newest Flash first; a failing model is skipped automatically), streamed
  to the widget over Server-Sent Events.
- **Grounding:** the system prompt allows answers only from retrieved
  context; anything not stated on the website is answered as such, with a
  human-callback offer. No invented prices, contacts or discounts.
- **Server:** Express, deployed on Vercel as a serverless function
  (`api/index.js` + `vercel.json`); the same code runs locally with
  `npm start`.

## 9. Design decisions

- Demo page is a faithful copy of their homepage (same images, packages,
  cream `#FFF9EF` background, orange `#FF6A00` accent, Anton + Inter), with
  small improvements where the original felt weak — e.g. destination cards
  as rectangular tabs in a single line, and the two "Ready to jump on your
  own" cards side by side, horizontally rectangular.
- Chat panel matches their theme; no gradients, no sparkle icons, no
  default template look.
- Rate limit: 20 chat requests/minute/IP. Secrets only in env vars, never
  committed (`.env` is gitignored; `.env.example` documents the names).

## 10. Known limitations (honest)

- The brief asked for Next.js; this build is Express + a static page,
  deployed on Vercel. The RAG core is framework-independent, so porting to
  Next.js route handlers is mechanical, but it is not Next.js today.
- Package cards inside chat and a booking card with date picker are not
  built yet; the agent answers package/booking questions in text and offers
  a callback. That is the next step.
- No public phone/WhatsApp/email exists on their website, so the agent
  cannot give contact details — it says so instead of inventing them.

## 11. AI usage

Built with Claude Code (agent code) and Muse (research, knowledge base,
deploy, testing). Full honest log, prompts and planning note:
[`ai-log/ai-log.md`](ai-log/ai-log.md).
