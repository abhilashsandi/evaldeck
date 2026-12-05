# EvalDeck: spec

## Problem

Teams ship RAG features by eyeballing a few answers. When someone changes the chunk size, the top-k, the prompt or the model, nobody can say which questions got worse. Regressions reach users first.

## Users

- **AI engineer:** changes the pipeline and needs to know, per question, what improved and what broke.
- **Reviewer:** looks at a pull request and wants a yes or no: did this regress the suite?

## Features

| ID | Feature | Acceptance |
| --- | --- | --- |
| F1 | Eval suite | JSON file of cases: question, expected facts, expected source documents, tags. Validated with Zod. Includes out-of-scope cases whose right answer is "the handbook doesn't cover that". |
| F2 | RAG pipeline | Chunk the corpus by paragraphs, embed, store in pgvector (or memory), retrieve top-k, generate an answer with citations. Generator is pluggable: Claude (structured output) or an offline extractive one. |
| F3 | Metrics | Per case: recall@k over documents, citation precision, fact coverage, latency. Per run: pass rate, means, median latency. |
| F4 | LLM judge | Claude grades correctness and faithfulness (1 to 5), lists missing facts and gives pass or fail through a Zod schema. An offline judge applies the same rubric with string matching for CI. |
| F5 | Runs | Saved with their config (k, chunk size, generator, judge, prompt version). Listed in a sortable table. |
| F6 | Run view | Stat cards, a filterable cases table, and a case dialog with the answer, judge reasoning and retrieved chunks. |
| F7 | Regression diff | Pick base and head. Every case is regressed, fixed, still failing, still passing, added or removed. Shows config changes, metric deltas, before and after answers, and whether retrieved documents changed. |
| F8 | CI gate | `npm run eval -- --base <run>` exits 1 when any case regresses or the pass rate drops past a tolerance. |

## Non-goals (v1)

- Hosting the corpus or uploading documents from the UI.
- Human labelling workflows.
- A hosted embedding model. The default embedder is a deterministic hashing embedder behind an interface, so a hosted one drops in.

## Constraints

- Next.js 16 with Cache Components (`'use cache'`, `cacheTag`, `updateTag`), React 19 (`ViewTransition`, `useActionState`), TanStack Table v9, Radix UI, Tailwind CSS 4.
- Postgres with pgvector through Prisma 7. Works without a database using JSON files and an in-memory index.
- Runs fully offline for demos and CI. Claude is used only when a run asks for it.
