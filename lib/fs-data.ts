import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { titleOf, type Doc } from './corpus';
import { SuiteSchema, type Suite } from './types';

export async function loadCorpus(dir: string): Promise<Doc[]> {
  const files = (await readdir(/*turbopackIgnore: true*/ dir)).filter((f) => f.endsWith('.md')).sort();
  return Promise.all(
    files.map(async (f) => {
      const body = await readFile(/*turbopackIgnore: true*/ path.join(dir, f), 'utf8');
      const id = f.replace(/\.md$/, '');
      return { id, title: titleOf(body, id), body };
    }),
  );
}

export async function loadSuite(file: string): Promise<Suite> {
  return SuiteSchema.parse(JSON.parse(await readFile(/*turbopackIgnore: true*/ file, 'utf8')));
}
