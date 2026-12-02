import { chunks } from "./knowledge";

const STOP = new Set("the a an of to and or in on for with is are was be by as at from that this it its can per vs".split(" "));
const tok = (s) =>
  s.toLowerCase().replace(/[^a-z0-9₹%.\s-]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));

const CHUNKS = chunks().map((c) => ({ ...c, toks: tok(c.title + " " + c.text) }));
const N = CHUNKS.length;
const avgdl = CHUNKS.reduce((s, c) => s + c.toks.length, 0) / N;
const df = {};
for (const c of CHUNKS) for (const w of new Set(c.toks)) df[w] = (df[w] || 0) + 1;

// BM25 retrieval (k1=1.4, b=0.75)
export function retrieve(query, k = 4) {
  const q = tok(query);
  const scored = CHUNKS.map((c) => {
    let s = 0;
    for (const w of q) {
      const f = c.toks.filter((t) => t === w || (w.length > 4 && t.startsWith(w.slice(0, 5)))).length;
      if (!f) continue;
      const idf = Math.log(1 + (N - (df[w] || 0) + 0.5) / ((df[w] || 0) + 0.5));
      s += idf * ((f * 2.4) / (f + 1.4 * (1 - 0.75 + (0.75 * c.toks.length) / avgdl)));
    }
    return { id: c.id, title: c.title, source: c.source, text: c.text, score: +s.toFixed(3) };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, k).filter((c) => c.score > 0);
}

export const corpusStats = () => ({ chunks: N, docs: new Set(CHUNKS.map((c) => c.doc)).size, avgTokens: Math.round(avgdl) });
