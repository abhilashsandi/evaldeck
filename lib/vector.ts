import { cosine } from './embed';
import type { Chunk, Retrieved } from './types';

export type VectorIndex = {
  /** Removes every chunk, so a run with a new chunk size does not search stale chunks. */
  clear: () => Promise<void>;
  upsert: (rows: { chunk: Chunk; embedding: number[] }[]) => Promise<void>;
  search: (embedding: number[], k: number) => Promise<Retrieved[]>;
};

export function memoryIndex(): VectorIndex {
  const rows = new Map<string, { chunk: Chunk; embedding: number[] }>();
  return {
    async clear() {
      rows.clear();
    },
    async upsert(items) {
      for (const r of items) rows.set(r.chunk.id, r);
    },
    async search(embedding, k) {
      return [...rows.values()]
        .map(({ chunk, embedding: e }) => ({ chunkId: chunk.id, docId: chunk.docId, text: chunk.text, score: cosine(embedding, e) }))
        .sort((a, b) => b.score - a.score || a.chunkId.localeCompare(b.chunkId))
        .slice(0, k);
    },
  };
}

/** The minimal SQL surface pgvector needs. Prisma's $queryRawUnsafe and PGlite's query both fit it. */
export type Sql = { query: <T>(text: string, params: unknown[]) => Promise<T[]> };

export const toVectorLiteral = (v: number[]) => `[${v.map((x) => Number(x.toFixed(6))).join(',')}]`;

/** pgvector-backed index over the "Chunk" table created by the Prisma migration. */
export function pgvectorIndex(sql: Sql): VectorIndex {
  return {
    async clear() {
      await sql.query('DELETE FROM "Chunk"', []);
    },
    async upsert(items) {
      for (const { chunk, embedding } of items) {
        await sql.query(
          `INSERT INTO "Chunk" ("id", "documentId", "ordinal", "text", "embedding") VALUES ($1, $2, $3, $4, $5::vector)
           ON CONFLICT ("id") DO UPDATE SET "text" = EXCLUDED."text", "embedding" = EXCLUDED."embedding"`,
          [chunk.id, chunk.docId, chunk.ordinal, chunk.text, toVectorLiteral(embedding)],
        );
      }
    },
    async search(embedding, k) {
      const rows = await sql.query<{ id: string; documentId: string; text: string; score: number }>(
        `SELECT "id", "documentId", "text", 1 - ("embedding" <=> $1::vector) AS score
         FROM "Chunk" WHERE "embedding" IS NOT NULL
         ORDER BY "embedding" <=> $1::vector, "id" LIMIT $2`,
        [toVectorLiteral(embedding), k],
      );
      return rows.map((r) => ({ chunkId: r.id, docId: r.documentId, text: r.text, score: Number(r.score) }));
    },
  };
}
