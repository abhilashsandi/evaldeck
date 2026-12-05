import { chunkDoc, type Doc } from './corpus';
import type { Embedder } from './embed';
import { caseMetrics, summarize } from './metrics';
import type { Generator, Judge } from './pipeline';
import type { CaseResult, Run, RunConfig, Suite } from './types';
import { memoryIndex, type VectorIndex } from './vector';

export type RunDeps = {
  embedder: Embedder;
  generator: Generator;
  judge: Judge;
  /** Defaults to a fresh in-memory index. Pass a pgvector index to evaluate against Postgres. */
  index?: VectorIndex;
  clock?: () => number;
  newId?: () => string;
  concurrency?: number;
};

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

export async function ingest(docs: Doc[], chunkSize: number, embedder: Embedder, index: VectorIndex) {
  const chunks = docs.flatMap((d) => chunkDoc(d, chunkSize));
  await index.clear();
  await index.upsert(chunks.map((chunk) => ({ chunk, embedding: embedder.embed(chunk.text) })));
  return chunks.length;
}

export async function runSuite(
  suite: Suite,
  docs: Doc[],
  config: Omit<RunConfig, 'generator' | 'judge'>,
  deps: RunDeps,
): Promise<Run> {
  const clock = deps.clock ?? (() => performance.now());
  const index = deps.index ?? memoryIndex();
  await ingest(docs, config.chunkSize, deps.embedder, index);
  const results = await mapLimit(suite.cases, deps.concurrency ?? 4, async (c): Promise<CaseResult> => {
    const start = clock();
    const retrieved = await index.search(deps.embedder.embed(c.question), config.k);
    const { answer, cited } = await deps.generator.generate(c.question, retrieved);
    const latencyMs = Math.round(clock() - start);
    const judge = await deps.judge.judge({ testCase: c, answer, contexts: retrieved });
    return {
      caseId: c.id,
      question: c.question,
      tags: c.tags,
      answer,
      cited,
      retrieved: retrieved.map((r) => ({ ...r, score: Math.round(r.score * 1000) / 1000 })),
      metrics: caseMetrics(c, answer, cited, retrieved),
      judge,
      passed: judge.verdict === 'pass',
      latencyMs,
    };
  });
  return {
    id: deps.newId?.() ?? `run_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    suite: suite.name,
    config: { ...config, generator: deps.generator.name, judge: deps.judge.name },
    summary: summarize(results),
    results,
  };
}
