import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { formatContexts, GENERATOR_SYSTEM, JUDGE_SYSTEM, judgePrompt, NOT_COVERED, type Generator, type Judge } from './pipeline';
import { JudgeSchema } from './types';

export const MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-opus-5-5';

const AnswerSchema = z.object({ answer: z.string(), cited_doc_ids: z.array(z.string()) });

const common = { betas: ['server-side-fallback-2026-07-01'] as Anthropic.Beta.AnthropicBeta[], fallbacks: 'default' as const };

/** RAG generator backed by Claude structured outputs. Credentials: ANTHROPIC_API_KEY or `ant auth login`. */
export function claudeGenerator(client = new Anthropic()): Generator {
  return {
    name: `claude:${MODEL}`,
    async generate(question, contexts) {
      const res = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 1024,
        system: GENERATOR_SYSTEM,
        messages: [{ role: 'user', content: `${formatContexts(contexts)}\n\n<question>${question}</question>` }],
        output_config: { effort: 'low', format: betaZodOutputFormat(AnswerSchema) },
        ...common,
      });
      if (res.stop_reason === 'refusal' || !res.parsed_output) return { answer: NOT_COVERED, cited: [] };
      const known = new Set(contexts.map((c) => c.docId));
      return { answer: res.parsed_output.answer, cited: res.parsed_output.cited_doc_ids.filter((d) => known.has(d)) };
    },
  };
}

/** LLM judge backed by Claude structured outputs. */
export function claudeJudge(client = new Anthropic()): Judge {
  return {
    name: `claude-judge:${MODEL}`,
    async judge({ testCase, answer, contexts }) {
      const res = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 2048,
        system: JUDGE_SYSTEM,
        messages: [{ role: 'user', content: judgePrompt(testCase, answer, contexts) }],
        output_config: { effort: 'medium', format: betaZodOutputFormat(JudgeSchema) },
        ...common,
      });
      if (!res.parsed_output) throw new Error(`Judge returned no verdict (stop_reason: ${res.stop_reason})`);
      return res.parsed_output;
    },
  };
}
