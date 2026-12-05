import type { Chunk } from './types';

export type Doc = { id: string; title: string; body: string };

/** Splits a document into chunks of about `size` words along paragraph boundaries, with one paragraph of overlap when a chunk fills. */
export function chunkDoc(doc: Doc, size: number): Chunk[] {
  const paras = doc.body
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^#.*$/m, '').trim())
    .filter(Boolean);
  const chunks: Chunk[] = [];
  let current: string[] = [];
  let words = 0;
  const flush = () => {
    if (current.length === 0) return;
    chunks.push({ id: `${doc.id}#${chunks.length}`, docId: doc.id, ordinal: chunks.length, text: `${doc.title}. ${current.join('\n\n')}` });
  };
  for (const p of paras) {
    const n = p.split(/\s+/).length;
    if (words > 0 && words + n > size) {
      flush();
      const last = current[current.length - 1]!;
      current = size >= 2 * last.split(/\s+/).length ? [last] : [];
      words = current.reduce((s, x) => s + x.split(/\s+/).length, 0);
    }
    current.push(p);
    words += n;
  }
  flush();
  return chunks;
}

export function titleOf(markdown: string, fallback: string): string {
  return /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim() ?? fallback;
}
