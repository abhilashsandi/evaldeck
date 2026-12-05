# EvalDeck: review checklist

## Evals

- [ ] A pipeline change comes with a run, and the compare page against `run_baseline` has no unexplained regressions.
- [ ] New suite cases have expected facts that are short and checkable, and expected docs that really contain them.
- [ ] If the offline pipeline changed, regenerate the demo runs with `npm run seed` and read the diff.
- [ ] Judge prompt changes are checked against labelled answers (T13) before they change pass rates.

## Security

- [ ] Corpus text and answers are data to the judge and generator. Prompts say so; nothing from them is executed.
- [ ] Run ids are validated with `RUN_ID` before any file or database access.
- [ ] No API key or `DATABASE_URL` in code, logs or the client bundle.
- [ ] `EVALDECK_READONLY=1` on any public deployment.

## Code

- [ ] `npm run typecheck`, `npm test`, `npm run build` and the CI eval gate pass.
- [ ] Database changes come with a migration, and `test/db.test.ts` still applies it cleanly.
- [ ] Client components get plain data; no Prisma types cross the server boundary.
- [ ] Tables work with the keyboard and the case dialog traps focus (Radix does this; keep it).
