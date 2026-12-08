/**
 * npm run ingest
 * Reads everything in /knowledge (.pdf, .md, .txt), chunks it, embeds it with
 * Gemini, and (re)builds the Qdrant collection.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { config, requireEnv } from '../server/config.js';
import { embedDocuments } from '../server/gemini.js';
import { qdrant } from '../server/qdrant.js';
import { chunkText } from './chunker.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js'); // direct path avoids pdf-parse's debug-mode bug
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'knowledge');
const DRY = process.argv.includes('--dry');

const uuid = (s) => {
  const h = crypto.createHash('sha1').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

async function readFile(file) {
  const ext = path.extname(file).toLowerCase();
  const buf = fs.readFileSync(file);
  if (ext === '.pdf') return (await pdfParse(buf)).text;
  return buf.toString('utf8');
}

async function main() {
  const missing = requireEnv();
  if (!DRY && missing.length) {
    console.error(`✖ Fill these in .env first: ${missing.join(', ')}`);
    process.exit(1);
  }

  const files = fs.readdirSync(dir).filter((f) => /\.(pdf|md|txt)$/i.test(f));
  if (!files.length) { console.error('✖ Put your knowledge files in /knowledge'); process.exit(1); }

  const points = [];
  for (const f of files) {
    const chunks = chunkText(await readFile(path.join(dir, f)));
    console.log(`• ${f}: ${chunks.length} chunks`);
    chunks.forEach((c, i) => points.push({ id: uuid(`${f}:${i}`), source: f, idx: i, ...c }));
  }
  if (DRY) {
    points.slice(0, 3).forEach((p) => console.log('\n---', p.section, `(${p.text.length} chars)\n${p.text.slice(0, 300)}…`));
    return console.log(`\nDry run OK: ${points.length} chunks, nothing sent.`);
  }

  const q = qdrant();
  if ((await q.collectionExists(config.collection)).exists) {
    console.log(`• Re-creating collection "${config.collection}"`);
    await q.deleteCollection(config.collection);
  }
  await q.createCollection(config.collection, { vectors: { size: config.embedDim, distance: 'Cosine' } });

  const B = 50;
  for (let i = 0; i < points.length; i += B) {
    const batch = points.slice(i, i + B);
    const vectors = await embedDocuments(batch.map((p) => p.text));
    await q.upsert(config.collection, {
      wait: true,
      points: batch.map((p, j) => ({
        id: p.id,
        vector: vectors[j],
        payload: { text: p.text, section: p.section, source: p.source, idx: p.idx },
      })),
    });
    console.log(`  embedded + stored ${Math.min(i + B, points.length)}/${points.length}`);
  }
  console.log(`\n✔ Done. ${points.length} chunks are live in Qdrant → "${config.collection}"`);
}

main().catch((e) => { console.error('✖', e.message); process.exit(1); });
