/** npm run check — verifies keys, Qdrant, embeddings and Flash models before you start. */
import { config, requireEnv } from '../server/config.js';
import { embedQuery, getCandidates, discoverFlashModels } from '../server/gemini.js';
import { collectionInfo } from '../server/qdrant.js';

const ok = (m) => console.log(`  ✔ ${m}`);
const bad = (m) => console.log(`  ✖ ${m}`);

const missing = requireEnv();
if (missing.length) { bad(`Missing in .env: ${missing.join(', ')}`); process.exit(1); }
ok('.env has all required values');

try { const v = await embedQuery('test'); ok(`Gemini embeddings work (${v.length} dims, expected ${config.embedDim})`); }
catch (e) { bad(`Gemini embeddings failed → ${e.message}`); }

try {
  const found = await discoverFlashModels(true);
  ok(`Discovered ${found.length} Flash models: ${found.slice(0, 4).join(', ')}${found.length > 4 ? ' …' : ''}`);
  ok(`Try order: ${(await getCandidates()).slice(0, 5).join(' → ')}`);
} catch (e) { bad(`Model discovery failed → ${e.message}`); }

try {
  const info = await collectionInfo();
  if (!info) bad(`Collection "${config.collection}" not found → run: npm run ingest`);
  else ok(`Qdrant OK: "${config.collection}" holds ${info.points} chunks`);
} catch (e) { bad(`Qdrant failed → ${e.message}`); }
