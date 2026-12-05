# EvalDeck: plan

## Architecture

```
evals/*.suite.json   fixtures/corpus/*.md
        │                    │
        └──── lib/runner ────┤ chunk (lib/corpus) → embed (lib/embed) → index (lib/vector: memory | pgvector)
                  │          └ generate (lib/pipeline | lib/claude) → judge (heuristic | Claude) → metrics (lib/metrics)
                  ▼
          lib/repo: file JSON | Prisma (Run, CaseResult)
                  │
   lib/data.server ('use cache' + cacheTag) ──► app/ pages ──► lib/diff (regressions, gate)
```

## Decisions

| Decision | Why |
| --- | --- |
| Every model-facing piece is an interface (Embedder, VectorIndex, Generator, Judge) | Tests and CI run offline and deterministic; Claude and pgvector swap in without touching the runner. |
| pgvector through a two-method `Sql` interface | Prisma's `$queryRawUnsafe` and PGlite both fit it, so the same SQL is tested in-process on real Postgres with pgvector. |
| Prisma migration committed by hand from `prisma migrate diff`, plus `CREATE EXTENSION vector` and an HNSW index | Prisma doesn't model vector indexes. Tests apply this exact file to PGlite. |
| Case results stored as JSON rows keyed by run and case | Cross-run queries stay possible without a wide schema that changes with every new metric. |
| Runs are immutable, cached with `'use cache'`, invalidated by tag | Reads are instant; the UI's action calls `updateTag('runs')` so a new run shows at once. |
| The judge must pass both correctness and faithfulness | A correct answer the context doesn't support is a lucky guess, and it will fail later. |
| Committed demo runs that tests regenerate | The UI has a real regression to show, and a test proves the pipeline is deterministic. |
