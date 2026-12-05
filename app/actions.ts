'use server';
import path from 'node:path';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { claudeGenerator, claudeJudge } from '@/lib/claude';
import { store } from '@/lib/data.server';
import { hashingEmbedder } from '@/lib/embed';
import { loadCorpus, loadSuite } from '@/lib/fs-data';
import { extractiveGenerator, heuristicJudge } from '@/lib/pipeline';
import { runSuite } from '@/lib/runner';

export type RunState = { error: string | null };

const Form = z.object({
  label: z.string().trim().min(1).max(40),
  k: z.coerce.number().int().min(1).max(10),
  chunkSize: z.coerce.number().int().min(15).max(400),
  mode: z.enum(['offline', 'claude']),
});

export async function startRun(_prev: RunState, form: FormData): Promise<RunState> {
  if (process.env.EVALDECK_READONLY === '1') return { error: 'This deployment is read-only.' };
  const parsed = Form.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
  const { label, k, chunkSize, mode } = parsed.data;
  if (mode === 'claude' && !process.env.ANTHROPIC_API_KEY) return { error: 'Set ANTHROPIC_API_KEY on the server to run with Claude.' };

  const root = process.cwd();
  const { repo, index } = await store();
  let id: string;
  try {
    const run = await runSuite(
      await loadSuite(path.join(/*turbopackIgnore: true*/ root, 'evals/handbook.suite.json')),
      await loadCorpus(path.join(/*turbopackIgnore: true*/ root, 'fixtures/corpus')),
      { label, k, chunkSize, promptVersion: 'v1' },
      {
        embedder: hashingEmbedder(256),
        generator: mode === 'claude' ? claudeGenerator() : extractiveGenerator(),
        judge: mode === 'claude' ? claudeJudge() : heuristicJudge(),
        index,
        newId: () => `run_${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'run'}_${Date.now().toString(36)}`,
      },
    );
    await repo.save(run);
    id = run.id;
  } catch (err) {
    return { error: `The run failed: ${(err as Error).message}` };
  }
  updateTag('runs');
  redirect(`/runs/${id}`);
}
