import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from './config.js';

let client;
export function qdrant() {
  if (!client) {
    client = new QdrantClient({
      url: config.qdrantUrl,
      apiKey: config.qdrantKey,
      checkCompatibility: false,
    });
  }
  return client;
}

export async function collectionInfo() {
  const c = qdrant();
  if (!(await c.collectionExists(config.collection)).exists) return null;
  const info = await c.getCollection(config.collection);
  return { points: info.points_count ?? 0, status: info.status };
}
