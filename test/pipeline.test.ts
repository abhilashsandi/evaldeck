import { describe, expect, it } from 'vitest';
import { NOT_COVERED, extractiveGenerator, heuristicJudge, judgePrompt } from '../lib/pipeline';
import type { Retrieved, SuiteCase } from '../lib/types';

const ctx: Retrieved[] = [
  { chunkId: 'benefits#0', docId: 'benefits', score: 0.9, text: 'Benefits. Parental leave is 16 weeks fully paid for all parents. The learning budget is $1,500 a year.' },
  { chunkId: 'pto#0', docId: 'pto', score: 0.2, text: 'Paid time off. There are 11 paid holidays a year.' },
];
const c: SuiteCase = { id: 'parental', question: 'How long is parental leave?', expected_facts: ['16 weeks'], expected_docs: ['benefits'], tags: [] };

describe('extractiveGenerator', () => {
  it('answers from the best matching sentence and cites its doc', async () => {
    const out = await extractiveGenerator().generate(c.question, ctx);
    expect(out.answer).toBe('Parental leave is 16 weeks fully paid for all parents.');
    expect(out.cited).toEqual(['benefits']);
  });

  it('abstains when nothing matches', async () => {
    expect(await extractiveGenerator().generate('What is the stock price?', ctx)).toEqual({ answer: NOT_COVERED, cited: [] });
  });
});

describe('heuristicJudge', () => {
  const judge = heuristicJudge();
  it('passes a complete, grounded answer', async () => {
    const v = await judge.judge({ testCase: c, answer: 'Parental leave is 16 weeks fully paid for all parents.', contexts: ctx });
    expect(v).toMatchObject({ verdict: 'pass', correctness: 5, faithfulness: 5 });
  });

  it('fails an answer that is not in the context, even if correct', async () => {
    const v = await judge.judge({ testCase: c, answer: 'It is 16 weeks, and you also get a bonus.', contexts: ctx });
    expect(v).toMatchObject({ verdict: 'fail', faithfulness: 3 });
  });

  it('fails a hallucinated answer to an out-of-scope question', async () => {
    const oos = { ...c, expected_facts: [], expected_docs: [] };
    expect((await judge.judge({ testCase: oos, answer: 'It is $42.', contexts: ctx })).verdict).toBe('fail');
    expect((await judge.judge({ testCase: oos, answer: NOT_COVERED, contexts: ctx })).verdict).toBe('pass');
  });
});

it('the judge prompt carries the question, facts, context and answer', () => {
  const p = judgePrompt(c, 'Sixteen weeks.', ctx);
  expect(p).toContain('<question>How long is parental leave?</question>');
  expect(p).toContain('- 16 weeks');
  expect(p).toContain('<context doc="benefits" chunk="benefits#0">');
  expect(p).toContain('<answer>Sixteen weeks.</answer>');
});
