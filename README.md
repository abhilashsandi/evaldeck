# EvalDeck

Eval suites for a RAG pipeline. Each run answers a question suite, scores retrieval and citations, asks a judge to grade every answer, and saves the result. Pick two runs to see exactly which questions regressed and why.

Built with Next.js 16 (Cache Components), React 19, TanStack Table, Radix UI, Tailwind CSS 4, Postgres with pgvector through Prisma, and the Claude API.

## What it shows

- **Runs table:** pass rate, recall@k and judge scores for every run, sortable, with base and head pickers.
- **Run view:** stat cards and a filterable table of cases. Open a case to see the answer, the judge's reasoning and the retrieved chunks with scores.
- **Compare view:** a ship or don't-ship line, what changed in the config, metric deltas, and every case marked regressed, fixed or unchanged, with before and after answers and a flag when retrieval changed.
- **CI gate:** `npm run eval -- --base run_baseline` exits 1 on any regression.

Two demo runs are committed: `baseline` (k=4, 60-word chunks) and `k=1, small chunks`, which regresses three cases. Open the compare page to see why.

## Run it

```bash
npm install
npm run dev                      # http://localhost:3000, uses the committed demo runs
npm test                         # 25 tests, incl. real Postgres + pgvector + Prisma in-process (PGlite)
npm run eval -- --label try-k2 --k 2
```

### With Claude

Set `ANTHROPIC_API_KEY` (see `.env.example`), then pick "Claude" in the new-run form, or:

```bash
npm run eval -- --label claude --mode claude
```

Claude answers with structured output (answer plus cited document ids) and a second call grades the answer against the expected facts and the retrieved context.

### With Postgres and pgvector

```bash
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=evaldeck pgvector/pgvector:pg17
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/evaldeck
npm run db:migrate
npm run eval -- --label pg
npm run dev
```

## How it works

| Step | Where |
| --- | --- |
| Chunk by paragraphs with overlap | `lib/corpus.ts` |
| Embed (deterministic hashing embedder; swap in a hosted one via `Embedder`) | `lib/embed.ts` |
| Store and search vectors (memory or pgvector, cosine distance, HNSW index) | `lib/vector.ts`, `prisma/migrations` |
| Generate (offline extractive or Claude) and judge (heuristic or Claude) | `lib/pipeline.ts`, `lib/claude.ts` |
| Metrics and summary | `lib/metrics.ts` |
| Regression diff and gate | `lib/diff.ts` |
| Storage (JSON files or Prisma) | `lib/repo.ts` |
| Cached reads with `'use cache'` and `cacheTag` | `lib/data.server.ts` |

The hashing embedder is lexical on purpose: it makes vocabulary mismatches visible. "Which countries can I work from?" fails because "countries" and "country" do not match after stemming, and the suite catches it. That is the kind of thing a hosted embedder fixes, and EvalDeck lets you prove it with a diff.

## Docs

[SPEC.md](SPEC.md) · [PLAN.md](PLAN.md) · [TASKS.md](TASKS.md) · [REVIEW.md](REVIEW.md)

## License

MIT
