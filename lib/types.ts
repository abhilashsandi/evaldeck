import { z } from 'zod';

export const SuiteCaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  question: z.string().min(3),
  /** Short facts a correct answer must state. Empty means the right answer is "the handbook doesn't say". */
  expected_facts: z.array(z.string()),
  /** Document ids the answer should be grounded in. */
  expected_docs: z.array(z.string()),
  tags: z.array(z.string()).default([]),
});
export type SuiteCase = z.infer<typeof SuiteCaseSchema>;

export const SuiteSchema = z.object({ name: z.string(), description: z.string().default(''), cases: z.array(SuiteCaseSchema).min(1) });
export type Suite = z.infer<typeof SuiteSchema>;

export type Chunk = { id: string; docId: string; ordinal: number; text: string };
export type Retrieved = { chunkId: string; docId: string; score: number; text: string };

export const JudgeSchema = z.object({
  correctness: z.number().int().min(1).max(5).describe('1 = wrong, 5 = fully correct against the expected facts'),
  faithfulness: z.number().int().min(1).max(5).describe('1 = claims not in the context, 5 = every claim supported by the context'),
  missing_facts: z.array(z.string()).describe('Expected facts the answer does not state'),
  verdict: z.enum(['pass', 'fail']),
  reason: z.string().describe('One or two sentences'),
});
export type JudgeVerdict = z.infer<typeof JudgeSchema>;

export type RunConfig = {
  label: string;
  k: number;
  chunkSize: number;
  generator: string;
  judge: string;
  promptVersion: string;
};

export type CaseMetrics = {
  recallAtK: number;
  citationPrecision: number;
  factCoverage: number;
};

export type CaseResult = {
  caseId: string;
  question: string;
  tags: string[];
  answer: string;
  cited: string[];
  retrieved: Retrieved[];
  metrics: CaseMetrics;
  judge: JudgeVerdict;
  passed: boolean;
  latencyMs: number;
};

export type RunSummary = {
  cases: number;
  passed: number;
  passRate: number;
  meanRecall: number;
  meanCitationPrecision: number;
  meanCorrectness: number;
  meanFaithfulness: number;
  p50LatencyMs: number;
};

export type Run = { id: string; createdAt: string; suite: string; config: RunConfig; summary: RunSummary; results: CaseResult[] };
