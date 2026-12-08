import { config, FALLBACK_FLASH_MODELS } from './config.js';

const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ───────────────────────── low-level REST ───────────────────────── */

async function api(path, { method = 'POST', body, signal } = {}) {
  const res = await fetch(`${BASE}/${path}`, {
    method,
    signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function apiJson(path, opts, { retries = 4 } = {}) {
  let attempt = 0;
  for (;;) {
    const res = await api(path, opts);
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) {
      const text = await res.text().catch(() => '');
      throw new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
    }
    await sleep(1000 * 2 ** attempt + Math.random() * 400);
    attempt++;
  }
}

/* ───────────────────────── embeddings ───────────────────────── */

export async function embedQuery(text) {
  const model = config.embedModel;
  const data = await apiJson(`models/${model}:embedContent`, {
    body: {
      model: `models/${model}`,
      content: { parts: [{ text }] },
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: config.embedDim,
    },
  });
  return data.embedding.values;
}

export async function embedDocuments(texts) {
  const model = config.embedModel;
  const data = await apiJson(`models/${model}:batchEmbedContents`, {
    body: {
      requests: texts.map((text) => ({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        taskType: 'RETRIEVAL_DOCUMENT',
        outputDimensionality: config.embedDim,
      })),
    },
  });
  return data.embeddings.map((e) => e.values);
}

/* ───────────────────────── Flash model selection ─────────────────────────
 * Order of attempts:
 *   1. GEMINI_MODELS from .env (if set)
 *   2. Live-discovered Flash models, newest version first, full Flash before Flash-Lite
 *   3. Hard-coded FALLBACK_FLASH_MODELS
 * A model that fails (404 / 403 / 429 / 5xx / empty) is put on a cooldown so
 * the next request goes straight to the next candidate.
 */

const DISCOVERY_TTL = 6 * 60 * 60 * 1000;
let discovered = { at: 0, models: [] };
const cooldown = new Map(); // model → timestamp until which it is skipped

const EXCLUDE = /(tts|image|live|audio|embedding|robotics|omni|transcribe|translate|computer|customtools|thinking)/i;

function versionOf(name) {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)-flash/);
  return m ? parseFloat(m[1]) : 0;
}

export async function discoverFlashModels(force = false) {
  if (!force && Date.now() - discovered.at < DISCOVERY_TTL) return discovered.models;
  try {
    let token = '';
    const names = [];
    do {
      const qs = `pageSize=200${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
      const res = await api(`models?${qs}`, { method: 'GET' });
      if (!res.ok) throw new Error(`list models ${res.status}`);
      const data = await res.json();
      for (const m of data.models || []) {
        const id = (m.name || '').replace(/^models\//, '');
        if (!/flash/i.test(id) || EXCLUDE.test(id)) continue;
        if (!(m.supportedGenerationMethods || []).includes('generateContent')) continue;
        names.push(id);
      }
      token = data.nextPageToken || '';
    } while (token);

    const rank = (n) => {
      const lite = /lite/.test(n) ? 1 : 0;
      const preview = /(preview|exp)/.test(n) ? 1 : 0;
      return [lite, -versionOf(n), preview];
    };
    names.sort((a, b) => {
      const ra = rank(a), rb = rank(b);
      for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
      return a.localeCompare(b);
    });
    discovered = { at: Date.now(), models: names };
  } catch (err) {
    console.warn('[gemini] model discovery failed, using fallback list:', err.message);
    discovered = { at: Date.now() - DISCOVERY_TTL + 5 * 60 * 1000, models: discovered.models }; // retry in 5 min
  }
  return discovered.models;
}

export async function getCandidates() {
  const found = await discoverFlashModels();
  const all = [...new Set([...config.modelOverride, ...found, ...FALLBACK_FLASH_MODELS])];
  const now = Date.now();
  const healthy = all.filter((m) => (cooldown.get(m) || 0) <= now);
  return healthy.length ? healthy : all; // if everything is cooling down, try them all anyway
}

function penalise(model, status) {
  const mins = status === 404 || status === 403 ? 360 : status === 429 ? 2 : 5;
  cooldown.set(model, Date.now() + mins * 60 * 1000);
}

/* ───────────────────────── streaming generation ───────────────────────── */

async function* sseLines(body) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.search(/\r?\n\r?\n/)) !== -1) {
      const block = buf.slice(0, idx);
      buf = buf.slice(idx).replace(/^\r?\n\r?\n/, '');
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('data:')) yield line.slice(5).trim();
      }
    }
  }
}

/**
 * Yields { model } once, then { text } chunks. Falls over to the next Flash
 * model if a model errors before producing its first token.
 */
export async function* streamAnswer({ system, contents, signal }) {
  const candidates = await getCandidates();
  const errors = [];

  for (const model of candidates) {
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort);
    const firstByteTimer = setTimeout(() => ctrl.abort(), 20000);
    let started = false;

    try {
      const res = await api(`models/${model}:streamGenerateContent?alt=sse`, {
        signal: ctrl.signal,
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
        },
      });

      if (!res.ok) {
        const t = await res.text().catch(() => '');
        errors.push(`${model}: ${res.status} ${t.slice(0, 120)}`);
        penalise(model, res.status);
        continue;
      }

      let blocked = '';
      for await (const raw of sseLines(res.body)) {
        clearTimeout(firstByteTimer);
        let json;
        try { json = JSON.parse(raw); } catch { continue; }
        if (json.promptFeedback?.blockReason) blocked = json.promptFeedback.blockReason;
        const parts = json.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (p.thought || !p.text) continue;
          if (!started) { started = true; yield { model }; }
          yield { text: p.text };
        }
      }

      if (started) return; // success
      errors.push(`${model}: empty response${blocked ? ` (blocked: ${blocked})` : ''}`);
      if (blocked) break; // prompt-level block: another model won't help
      penalise(model, 500);
    } catch (err) {
      if (started) throw err; // mid-stream failure: can't cleanly switch models
      if (signal?.aborted) throw err;
      errors.push(`${model}: ${err.name === 'AbortError' ? 'timeout' : err.message}`);
      penalise(model, 503);
    } finally {
      clearTimeout(firstByteTimer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  const e = new Error('All Gemini Flash models failed');
  e.details = errors;
  throw e;
}
