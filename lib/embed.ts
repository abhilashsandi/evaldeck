/** Turns text into a fixed-length unit vector. Swap in a hosted embedding model by implementing this. */
export type Embedder = { name: string; dim: number; embed: (text: string) => number[] };

const STOP = new Set(
  'a an and are as at be by can do does for from get has have how i in is it its my of on or that the this to up was what when which who will with you your'.split(' '),
);

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '').replace(/[^a-z0-9$#]/g, '');

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9$#]+/)
    .filter((w) => w && !STOP.has(w))
    .map(stem)
    .filter((w) => w.length > 1);
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Feature-hashing embedder over word unigrams and bigrams. Deterministic, offline and good enough
 * to exercise retrieval metrics; it is lexical, so synonyms ("vacation" vs "PTO") are a known weakness
 * that the eval suite surfaces.
 */
export function hashingEmbedder(dim = 256): Embedder {
  return {
    name: `hashing-${dim}`,
    dim,
    embed(text) {
      const v = new Array<number>(dim).fill(0);
      const t = tokens(text);
      const feats = [...t, ...t.slice(1).map((w, i) => `${t[i]}_${w}`)];
      for (const f of feats) {
        const h = fnv1a(f);
        v[h % dim]! += h & 0x80000000 ? -1 : 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    },
  };
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i]! * b[i]!;
  return dot;
}
