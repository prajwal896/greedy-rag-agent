# AI Log — Greedy Adventures RAG Sky-Guide

An honest log of how this assignment was built with AI assistance: the setup,
the planning, the actual prompts/instructions given, and what happened.

## AI setup

- **Claude Code** — used to build the agent itself (server, RAG pipeline,
  chat widget). I asked it to produce the complete project as a single zip
  instead of building it part by part (see planning note).
- **Muse (Ember)** — used around the build: researching and scraping the
  Greedy Adventures website into a structured knowledge base, making a static
  copy of their homepage as the demo backdrop, deploying to Vercel, setting
  environment variables, testing the live agent, and pushing this repo.

## Planning note

I have been building AI agents / RAG agents for a while, so the shape of the
solution was clear to me before I started: a knowledge base grounded in their
real packages, prices and terms, vector search over it, and a chat widget on
top. Because of that, errors were honestly almost none.

Things I decided up front:

1. **Model selection would be the main failure point, so I solved it in the
   first prompt itself.** Instead of hard-coding one Gemini model (which
   breaks whenever a model is renamed, deprecated or rate-limited), I told
   Claude to build automatic Flash-model discovery with fallback: ask Google
   which Flash models the key can use, sort newest first, and if a model
   errors, move to the next one automatically. That is exactly what
   `server/gemini.js` does, so the model issue never actually hit me.
2. **Website improvements.** When I visited greedyadventures.com, there were
   a few things I felt could be improved in their website design. I noted
   them and asked Muse to improve those parts in the demo copy while keeping
   the overall look theirs (same images, same packages, same theme).
3. **Qdrant for the vector database.** Somewhere I saw a reel saying Qdrant
   is pretty good for vector databases, so I compared options and picked
   what worked for me — Qdrant Cloud for this one.
4. **A unique chat entry point.** The chat widget looks the same on almost
   every website. I wanted something creative and on-brand for a skydiving
   company, so I came up with the skydiver animation: a skydiver sits in the
   corner, and on click he flies up leaving a trail, and the chat panel
   forms in his wake.
5. **One complete zip, not part-by-part.** I told Claude to give me the
   whole project as a direct zip. Building it in pieces and debugging error
   after error burns more time and more tokens; a RAG agent is not that big,
   and reviewing one complete, working project is better. It worked — the
   project ran with almost no errors.

## Prompts / instructions, in order

### Understanding the brief (7 Dec)
- Asked whether Greedy Adventures basically wants a RAG agent. Confirmed:
  chat assistant grounded only in their real packages, prices and terms.
- Asked if their site could be fetched and a static copy made as a sample
  first. Said "wait" to pause before anything was fetched, then confirmed
  it was possible before starting.

### Static sample site (7 Dec)
- Instruction: create a static site exactly like the original — same images,
  same packages, every single thing the same, plain HTML/CSS — as a sample
  design first, changes after.
- Feedback round 1: the "Where to next" cards were wrong — the original
  uses rectangular tabs in a single line; the copy made them bigger/square
  and the size ratios were off. Fix to match the site exactly. The "Ready
  to jump on your own" cards were vertically rectangular; make them
  horizontally rectangular across the whole space. Rest was fine.
- Feedback round 2: images were not visible — fix. The "Ready to jump on
  your own" cards were stacked top-bottom; both cards must be in the same
  line, side by side, with images visible.

### Knowledge base (7 Dec)
- Instruction: scrape the entire website, every single thing on it, plus
  everything about the business available on the internet, into a single
  detailed, precise, LLM-suitable MD file — classified neatly in topics,
  sub-topics and bullet points.
- Follow-up: add more data, scrape the official site for anything else.
- Result: a 787-line, 13-section knowledge base
  (`knowledge/greedy-adventures-knowledge-base.md`). Two flags recorded
  while scraping: homepage headline prices (Nepal US$400, Mount Abu
  ₹29,999, Dubai AED 2,199) are lower than the actual bookable prices, so
  the agent must never quote the headline figures; and no public phone,
  WhatsApp, email or office address exists on the site, marked "not stated"
  so the agent never invents contact details.

### Building the agent (Claude Code)
- First prompt covered the whole build as one zip, including the
  model-selection requirement: automatic Gemini Flash discovery + fallback
  so a renamed/rate-limited model never breaks the agent.
- Stack as built: Express server, Qdrant Cloud (collection
  `greedy_adventures_kb`, 768-dim cosine), Gemini embeddings
  (`gemini-embedding-001`) + Gemini Flash generation with streaming (SSE),
  custom skydiver chat widget on the static homepage copy.

### Deploy + test (8 Dec)
- Instruction: deploy on Vercel in my own browser, create the Gemini API
  key yourself, add the env vars yourself; the two Qdrant values I pasted.
  Test it and improve until the output is the expected perfect output.
- First live test found the real bug of the day: the site was up but chat
  failed because the Qdrant collection had never been ingested
  (`/api/health` showed `qdrant: null`). Fix: ingest the knowledge base
  (60 chunks, collection green), then remove the one-time ingest endpoint.
- Test questions and results: Pattaya package prices (correct tiers),
  105 kg in Dubai (correctly refused with the 100/90 kg + BMI limits),
  booking/payment (account required, no guest checkout, pay the operator on
  the day, WhatsApp confirmation), Mount Abu price (bookable ₹35,400 /
  ₹47,200, not the ₹29,999 headline), skydiving in Goa (correctly said not
  offered, no hallucination).
- Small prompt fixes after testing: quote only the bookable price (mention
  headline figures only if asked about a difference), and never leave a
  sentence unfinished.
- Final: live at https://greedy-rag-agent.vercel.app, repo pushed to GitHub.

## Honest summary

Errors were minimal because the RAG pattern is familiar to me and the risky
part (model selection) was designed out in the first prompt. The one real
issue was operational, not code: deploying before ingesting the knowledge
base. AI wrote most of the code; the decisions — Qdrant, the skydiver
widget, model fallback, one-zip build, grounded-only answers — were mine.

## Raw prompts

The complete, unedited prompt log is in [`prompts.md`](prompts.md).
