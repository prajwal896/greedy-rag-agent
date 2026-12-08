import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, requireEnv } from './config.js';
import { getCandidates } from './gemini.js';
import { streamAnswer } from './gemini.js';
import { collectionInfo } from './qdrant.js';
import { SYSTEM_PROMPT, retrieve, buildSearchQuery, buildContents } from './rag.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

/* ── static site (the demo page is only a backdrop; the agent is the product) ── */
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

/* ── tiny in-memory rate limiter: 20 chat requests / minute / IP ── */
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const arr = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Too many messages. Please wait a moment.' });
  arr.push(now);
  hits.set(req.ip, arr);
  next();
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (!v.some((t) => n - t < 60000)) hits.delete(k); }, 60000).unref();

/* ── health ── */
app.get('/api/health', async (_req, res) => {
  const out = { ok: true, missingEnv: requireEnv() };
  try { out.qdrant = await collectionInfo(); } catch (e) { out.ok = false; out.qdrantError = e.message; }
  try { out.flashOrder = (await getCandidates()).slice(0, 6); } catch { /* ignore */ }
  res.json(out);
});


/* ── chat (Server-Sent Events) ── */
function clean(messages) {
  if (!Array.isArray(messages)) return null;
  const out = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 1500) }))
    .slice(-10);
  while (out.length && out[0].role !== 'user') out.shift();
  return out.length && out[out.length - 1].role === 'user' ? out : null;
}

app.post('/api/chat', rateLimit, async (req, res) => {
  const messages = clean(req.body?.messages);
  if (!messages) return res.status(400).json({ error: 'Send a "messages" array ending with a user message.' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const ctrl = new AbortController();
  res.on('close', () => ctrl.abort());

  try {
    const found = await retrieve(buildSearchQuery(messages));
    const contents = buildContents(messages, found);
    for await (const chunk of streamAnswer({ system: SYSTEM_PROMPT, contents, signal: ctrl.signal })) {
      if (chunk.model) send('meta', { model: chunk.model });
      else if (chunk.text) send('token', { t: chunk.text });
    }
    send('done', {});
  } catch (err) {
    if (!ctrl.signal.aborted) {
      console.error('[chat]', err.message, err.details || '');
      send('error', { message: 'The sky-guide is having trouble right now. Please try again in a moment.' });
    }
  } finally {
    res.end();
  }
});

if (!process.env.VERCEL) app.listen(config.port, () => {
  const missing = requireEnv();
  console.log(`\n  Greedy Adventures RAG agent → http://localhost:${config.port}`);
  if (missing.length) console.warn(`  ⚠ Missing in .env: ${missing.join(', ')}`);
  else getCandidates().then((c) => console.log(`  Flash order: ${c.slice(0, 5).join(' → ')} …`)).catch(() => {});
  console.log('');
});

export default app;
