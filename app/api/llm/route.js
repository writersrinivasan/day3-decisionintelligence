// Groq proxy — BYOK: the key comes from the browser per request and is never stored server-side.
// Self-healing: if Groq's JSON mode rejects the model output (json_validate_failed),
// we salvage the "failed_generation" text, or retry once WITHOUT JSON mode and parse it ourselves.
function extractJSON(s) {
  if (!s) return null;
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let t = m[0];
  for (const fix of [(x) => x, (x) => x.replace(/,\s*([}\]])/g, "$1").replace(/[“”]/g, '"')]) {
    try { return JSON.stringify(JSON.parse(fix(t))); } catch {}
  }
  return null;
}

async function callGroq(key, body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.status === 429 && attempt < 2) {
      const wait = Math.min(parseFloat(r.headers.get("retry-after") || "4"), 15);
      await new Promise((res) => setTimeout(res, wait * 1000));
      continue;
    }
    return { r, data: await r.json() };
  }
}

export async function POST(req) {
  const key = req.headers.get("x-groq-key") || process.env.GROQ_API_KEY;
  if (!key) return Response.json({ error: "No Groq API key provided" }, { status: 401 });
  const { messages, model = "llama-3.3-70b-versatile", json = true, temperature = 0.3, max_tokens = 900 } = await req.json();
  const t0 = Date.now();
  const body = { model, messages, temperature, max_tokens };
  if (json) body.response_format = { type: "json_object" };

  let { r, data } = await callGroq(key, body);
  let repaired = null;

  if (!r.ok && json && (data?.error?.code === "json_validate_failed" || /failed to generate json/i.test(data?.error?.message || ""))) {
    // 1) try to salvage what the model actually wrote
    const salvaged = extractJSON(data?.error?.failed_generation);
    if (salvaged) {
      return Response.json({ content: salvaged, usage: null, model, latencyMs: Date.now() - t0, repaired: "salvaged failed_generation" });
    }
    // 2) retry once without strict JSON mode, then parse ourselves
    const retry = await callGroq(key, { ...body, response_format: undefined, temperature: 0.1,
      messages: [...messages, { role: "user", content: "Output ONLY the JSON object. No prose, no markdown fences." }] });
    r = retry.r; data = retry.data; repaired = "retried without JSON mode";
    if (r.ok) {
      const c = extractJSON(data.choices?.[0]?.message?.content);
      if (c) return Response.json({ content: c, usage: data.usage, model: data.model, latencyMs: Date.now() - t0, repaired });
      return Response.json({ error: "Model did not return valid JSON after retry" }, { status: 502 });
    }
  }
  if (!r.ok) return Response.json({ error: data?.error?.message || "Groq error" }, { status: r.status });
  return Response.json({ content: data.choices?.[0]?.message?.content || "", usage: data.usage, model: data.model, latencyMs: Date.now() - t0, repaired });
}
