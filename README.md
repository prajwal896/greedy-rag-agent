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
