import 'dotenv/config';

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 3000,
  geminiKey: process.env.GEMINI_API_KEY || '',
  qdrantUrl: process.env.QDRANT_URL || '',
  qdrantKey: process.env.QDRANT_API_KEY || '',
  collection: process.env.QDRANT_COLLECTION || 'greedy_adventures_kb',
  embedModel: process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001',
  embedDim: Number(process.env.EMBED_DIM) || 768,
  topK: Number(process.env.TOP_K) || 6,
  modelOverride: list(process.env.GEMINI_MODELS),
  trustProxy: process.env.TRUST_PROXY === '1',
};

/**
 * Hard-coded safety net, newest → oldest. Used only if live discovery
 * (GET /v1beta/models) fails, and always appended AFTER discovered models.
 * Flash-family only, as requested. Add new names at the top any time;
 * names that don't exist are simply skipped at runtime.
 */
export const FALLBACK_FLASH_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-flash-lite-latest',
];

export function requireEnv() {
  const missing = [];
  if (!config.geminiKey) missing.push('GEMINI_API_KEY');
  if (!config.qdrantUrl) missing.push('QDRANT_URL');
  if (!config.qdrantKey) missing.push('QDRANT_API_KEY');
  return missing;
}
