import { retrieve, corpusStats } from "@/lib/rag";
export async function POST(req) {
  const { query, k = 4 } = await req.json();
  const t0 = Date.now();
  const hits = retrieve(query || "", k);
  return Response.json({ query, hits, stats: corpusStats(), latencyMs: Date.now() - t0, retriever: "BM25 (k1=1.4,b=0.75)" });
}
