"use client";
import { useEffect, useRef, useState } from "react";
import { NODES, OPTIONS, LAYER_COLORS, LAYER_NAMES, ADVOCATES, prompts, FALLBACK, WEIGHTS, weighted } from "@/lib/committee";

const SPEEDS = { Fast: 450, Normal: 850, Presenter: 1300 };
const MODELS = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
const STEPS = [
  { t: "Kickoff · MCP tool discovery", who: "Orchestrator" },
  { t: "Option A case — RAG + MCP + LLM", who: "Reliability Advocate" },
  { t: "Option B case — RAG + MCP + LLM", who: "Digital-Thread Advocate" },
  { t: "Option C case — RAG + MCP + LLM", who: "Service-AI Advocate" },
  { t: "Financial review — NPV / payback", who: "CFO Agent" },
  { t: "Risk & compliance review", who: "Risk Agent" },
  { t: "Operational readiness review", who: "COO Agent" },
  { t: "Rebuttal & peer debate", who: "Advocates" },
  { t: "Weighted scoring & decision", who: "Committee Chair" },
  { t: "Broadcast decision", who: "Orchestrator" },
];
const AGENTS = ["advA", "advB", "advC", "cfo", "risk", "coo"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const empty = () => ({ cases: {}, fin: {}, cfo: null, risk: null, coo: null, reb: {}, chair: null });
const emptyStats = () => ({ msgs: { orch: 0, agent: 0, rag: 0, llm: 0, mcp: 0 }, tokens: 0, llmCalls: 0, fallbacks: 0 });

function curve(a, b) {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1, off = Math.min(55, len * 0.16);
  return { cx: mx - (dy / len) * off, cy: my + (dx / len) * off };
}
const pathD = (a, b) => { const c = curve(a, b); return `M${a.x},${a.y} Q${c.cx},${c.cy} ${b.x},${b.y}`; };

function parseJSON(s) {
  try { return JSON.parse(s); } catch {}
  const m = s?.match(/\{[\s\S]*\}/);
  if (m) try { return JSON.parse(m[0]); } catch {}
  return null;
}
const validScores = (s) => s && ["A", "B", "C"].every((o) => s[o] && Object.keys(WEIGHTS).every((k) => !isNaN(Number(s[o][k]))));

function Packet({ f, onDone }) {
  const a = NODES[f.from], b = NODES[f.to];
  const [p, setP] = useState({ x: a.x, y: a.y });
  useEffect(() => {
    const c = curve(a, b); let raf; const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / f.dur);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, u = 1 - e;
      setP({ x: u * u * a.x + 2 * u * e * c.cx + e * e * b.x, y: u * u * a.y + 2 * u * e * c.cy + e * e * b.y });
      if (t < 1) raf = requestAnimationFrame(tick); else setTimeout(() => onDone(f.id), 250);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <g>
      <path d={pathD(a, b)} className="flight-path" stroke={f.color} />
      <circle cx={p.x} cy={p.y} r={13} fill={f.color} opacity={0.22} />
      <circle cx={p.x} cy={p.y} r={6} fill={f.color} stroke="#fff" strokeWidth={1.6} />
    </g>
  );
}

export default function Home() {
  const [key, setKey] = useState("");
  const [model, setModel] = useState(MODELS[0]);
  const [speed, setSpeed] = useState("Normal");
  const cfg = useRef({});
  cfg.current = { key, model, delay: SPEEDS[speed] };
  useEffect(() => { setKey(localStorage.getItem("groqKey") || ""); const m = localStorage.getItem("groqModel"); if (m) setModel(m); }, []);
  useEffect(() => { localStorage.setItem("groqKey", key); }, [key]);
  useEffect(() => { localStorage.setItem("groqModel", model); }, [model]);

  const [log, setLog] = useState([]);
  const [flights, setFlights] = useState([]);
  const [active, setActive] = useState({});
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const [insp, setInsp] = useState({ rag: null, mcp: null, llm: null });
  const [tab, setTab] = useState("orch");
  const [R, setR] = useState(empty());
  const [stats, setStats] = useState(emptyStats());
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const runRef = useRef(0), t0Ref = useRef(0), rpcId = useRef(0);

  useEffect(() => {
    if (!running) return;
    const i = setInterval(() => setElapsed((Date.now() - t0Ref.current) / 1000), 200);
    return () => clearInterval(i);
  }, [running]);

  const send = async (from, to, layer, label, payload, guard = true) => {
    const rid = runRef.current, d = cfg.current.delay;
    const id = Math.random().toString(36).slice(2);
    setLog((l) => [{ id, from, to, layer, label, payload, t: ((Date.now() - (t0Ref.current || Date.now())) / 1000).toFixed(1) }, ...l].slice(0, 400));
    setFlights((f) => [...f, { id, from, to, color: LAYER_COLORS[layer], dur: d * 0.85 }]);
    setActive((a) => ({ ...a, [from]: (a[from] || 0) + 1, [to]: (a[to] || 0) + 1 }));
    setTimeout(() => setActive((a) => ({ ...a, [from]: Math.max(0, (a[from] || 1) - 1), [to]: Math.max(0, (a[to] || 1) - 1) })), d * 1.4);
    setStats((s) => ({ ...s, msgs: { ...s.msgs, [layer]: s.msgs[layer] + 1 } }));
    await sleep(d);
    if (guard && rid !== runRef.current) throw new Error("aborted");
  };

  const rag = async (agent, query, k = 4) => {
    await send(agent, "rag", "rag", `retrieve("${query.slice(0, 38)}…")`, { query, k });
    const r = await fetch("/api/rag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, k }) }).then((r) => r.json());
    setInsp((i) => ({ ...i, rag: { agent, ...r } }));
    await send("rag", agent, "rag", `${r.hits.length} chunks · top ${r.hits[0]?.id || "-"}`, r.hits.map((h) => ({ id: h.id, score: h.score, text: h.text })));
    return r.hits;
  };

  const mcp = async (agent, name, args = {}) => {
    const server = name.split(".")[0];
    const req = { jsonrpc: "2.0", id: ++rpcId.current, method: "tools/call", params: { name, arguments: args } };
    await send(agent, server, "mcp", `tools/call ${name.split(".")[1]}${args.option ? `(${args.option})` : ""}`, req);
    const res = await fetch("/api/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) }).then((r) => r.json());
    setInsp((i) => ({ ...i, mcp: { agent, req, res } }));
    await send(server, agent, "mcp", "result ✓", res);
    return res.result?.content?.[0]?.json;
  };

  const llm = async (agent, messages, fb, purpose) => {
    await send(agent, "llm", "llm", `prompt · ${purpose}`, { model: cfg.current.model, messages });
    let out = null, meta = { fallback: true };
    if (cfg.current.key) {
      try {
        const r = await fetch("/api/llm", { method: "POST", headers: { "Content-Type": "application/json", "x-groq-key": cfg.current.key }, body: JSON.stringify({ messages, model: cfg.current.model }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
        out = parseJSON(j.content);
        meta = { fallback: !out, usage: j.usage, latencyMs: j.latencyMs, model: j.model, raw: j.content, repaired: j.repaired };
        setStats((s) => ({ ...s, tokens: s.tokens + (j.usage?.total_tokens || 0) }));
      } catch (e) { meta.error = e.message; setErr(`Groq: ${e.message} — using offline answer for this step`); }
    } else await sleep(500);
    if (!out) { out = fb; setStats((s) => ({ ...s, fallbacks: s.fallbacks + 1 })); } else out = { ...fb, ...out };
    setStats((s) => ({ ...s, llmCalls: s.llmCalls + 1 }));
    setInsp((i) => ({ ...i, llm: { agent, purpose, messages, out, meta } }));
    await send("llm", agent, "llm", meta.fallback ? "completion (offline demo)" : `completion · ${meta.usage?.total_tokens ?? "?"} tok · ${meta.latencyMs}ms`, out);
    return out;
  };

  const reset = () => {
    runRef.current++;
    setLog([]); setFlights([]); setActive({}); setStep(-1); setRunning(false); setR(empty());
    setStats(emptyStats()); setErr(""); setInsp({ rag: null, mcp: null, llm: null }); setElapsed(0); setOpen(null);
  };

  const run = async () => {
    reset();
    const rid = runRef.current;
    setRunning(true); t0Ref.current = Date.now();
    try {
      // 0 — Kickoff
      setStep(0); setTab("orch");
      await Promise.all(AGENTS.map((a) => send("orch", a, "orch", "task: evaluate ₹15 Cr bet", { brief: "Pick ONE of A/B/C", budgetCr: 15, hurdle: "12%", payback: "<30 months" })));
      const tl = await fetch("/api/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "tools/list" }) }).then((r) => r.json());
      setInsp((i) => ({ ...i, mcp: { agent: "orch", req: { jsonrpc: "2.0", id: 0, method: "tools/list" }, res: tl } }));
      await Promise.all(["plant-historian", "erp", "field-service", "finance"].map((s) => send("orch", s, "mcp", "tools/list", { jsonrpc: "2.0", method: "tools/list" })));
      await send("orch", "chair", "orch", "plan: cases → reviews → debate → decision", STEPS.map((s) => s.t));

      // 1–3 — Advocates
      const cases = {};
      for (let i = 0; i < 3; i++) {
        const a = ADVOCATES[i]; setStep(1 + i);
        setTab("rag"); const hits = await rag(a.id, a.rag);
        setTab("mcp"); const tool = await mcp(a.id, a.mcp);
        setTab("llm"); const out = await llm(a.id, prompts.advocate(a.opt, hits, tool), FALLBACK[a.id], `Option ${a.opt} case`);
        cases[a.opt] = out; setR((r) => ({ ...r, cases: { ...r.cases, [a.opt]: out } }));
        await send(a.id, "orch", "agent", `case: ${out.headline}`, out);
      }

      // 4 — CFO
      setStep(4); setTab("mcp");
      const fin = {};
      for (const o of ["A", "B", "C"]) { fin[o] = await mcp("cfo", "finance.npv_calculator", { option: o, rate: 0.12 }); setR((r) => ({ ...r, fin: { ...r.fin, [o]: fin[o] } })); }
      setTab("llm");
      const cfo = await llm("cfo", prompts.cfo(fin), FALLBACK.cfo, "financial review");
      setR((r) => ({ ...r, cfo }));
      await send("cfo", "orch", "agent", `ranking: ${(cfo.ranking || []).join(" > ")}`, cfo);

      // 5 — Risk
      setStep(5); setTab("rag");
      const rh = await rag("risk", "risks cybersecurity hallucination safety scope creep compliance DPDP overran", 5);
      setTab("llm");
      const risk = await llm("risk", prompts.risk(rh), FALLBACK.risk, "risk review");
      setR((r) => ({ ...r, risk }));
      await send("risk", "orch", "agent", `risk A:${risk.riskLevel?.A} B:${risk.riskLevel?.B} C:${risk.riskLevel?.C}`, risk);

      // 6 — COO
      setStep(6); setTab("rag");
      const ch = await rag("coo", "workforce readiness technicians trust field engineers OTIF breakdowns team", 5);
      setTab("mcp"); const pt = await mcp("coo", "plant-historian.get_downtime_stats");
      setTab("llm"); const coo = await llm("coo", prompts.coo(ch, pt), FALLBACK.coo, "readiness review");
      setR((r) => ({ ...r, coo }));
      await send("coo", "orch", "agent", `readiness A:${coo.readiness?.A} B:${coo.readiness?.B} C:${coo.readiness?.C}`, coo);

      // 7 — Rebuttal & peer debate
      setStep(7);
      await Promise.all(ADVOCATES.map((a) => send("orch", a.id, "orch", "challenge: answer CFO & Risk", { challenge: cfo.challenge })));
      const reb = {};
      for (const a of ADVOCATES) {
        reb[a.opt] = await llm(a.id, prompts.rebuttal(a.opt, cfo, risk), FALLBACK["rebut" + a.opt], "rebuttal");
        setR((r) => ({ ...r, reb: { ...r.reb, [a.opt]: reb[a.opt] } }));
      }
      await Promise.all([
        send("advA", "advB", "agent", "peer: “we can start on 14 plants now”", reb.A),
        send("advB", "advC", "agent", "peer: “without data thread you’re an island”", reb.B),
        send("advC", "advA", "agent", "peer: “we go live in 4 months”", reb.C),
        send("cfo", "risk", "agent", "align on downside bands", { cfo: cfo.ranking }),
      ]);
      await Promise.all(ADVOCATES.map((a) => send(a.id, "orch", "agent", "rebuttal submitted", reb[a.opt])));

      // 8 — Chair
      setStep(8);
      const dossier = {
        cases,
        finance: Object.fromEntries(Object.entries(fin).map(([k, v]) => [k, { npvCr: v.npvCr, p10Cr: v.p10Cr, p90Cr: v.p90Cr, paybackMonths: v.paybackMonths }])),
        cfo, risk, coo, rebuttals: reb,
      };
      await send("orch", "chair", "orch", "dossier hand-off", dossier);
      setTab("llm");
      let chair = await llm("chair", prompts.chair(dossier), FALLBACK.chair, "score & decide");
      if (!validScores(chair.scores)) chair = { ...chair, scores: FALLBACK.chair.scores };
      if (!["A", "B", "C"].includes(chair.decision)) chair.decision = ["A", "B", "C"].sort((x, y) => weighted(chair.scores[y]) - weighted(chair.scores[x]))[0];
      setR((r) => ({ ...r, chair }));
      await send("chair", "orch", "orch", `DECISION → Option ${chair.decision}`, chair);

      // 9 — Broadcast
      setStep(9); setTab("orch");
      await Promise.all(AGENTS.map((a) => send("orch", a, "orch", `decision: Option ${chair.decision}`, { decision: chair.decision, conditions: chair.conditions })));
      setStep(10);
      setTimeout(() => document.getElementById("decision")?.scrollIntoView({ behavior: "smooth" }), 300);
    } catch (e) {
      if (e.message !== "aborted") setErr(e.message);
    } finally {
      if (rid === runRef.current) setRunning(false);
    }
  };

  // ---------- Assistant ----------
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState([{ role: "assistant", content: "Hi! I'm the Forgeline Decision Intelligence assistant. Ask me anything about the three options or the committee's decision — I answer with RAG citations." }]);
  const [q, setQ] = useState("");
  const [thinking, setThinking] = useState(false);
  const ask = async (question) => {
    if (!question.trim() || thinking) return;
    setQ(""); setThinking(true);
    const hist = [...chat, { role: "user", content: question }];
    setChat(hist);
    try {
      send("orch", "rag", "rag", `assistant retrieve("${question.slice(0, 30)}…")`, { question }, false);
      const r = await fetch("/api/rag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: question, k: 5 }) }).then((r) => r.json());
      setInsp((i) => ({ ...i, rag: { agent: "assistant", ...r } }));
      const summary = R.chair ? { decision: R.chair.decision, headline: R.chair.headline, rationale: R.chair.rationale, conditions: R.chair.conditions, weightedScores: Object.fromEntries(["A", "B", "C"].map((o) => [o, weighted(R.chair.scores[o])])), finance: R.fin, cfo: R.cfo?.verdict } : "Committee has not decided yet.";
      let answer;
      if (key) {
        send("orch", "llm", "llm", "assistant prompt", { question }, false);
        const res = await fetch("/api/llm", {
          method: "POST", headers: { "Content-Type": "application/json", "x-groq-key": key },
          body: JSON.stringify({
            model, json: false, max_tokens: 450, messages: [
              { role: "system", content: `You are Forgeline's Decision Intelligence assistant for a ₹15 Cr tech bet (A: predictive maintenance on 40 plants, B: MES/ERP integration, C: GenAI field-service assistant). Answer in <=120 words, use bullet points when useful, cite chunk ids like [KB-02#1]. Use ONLY this context.\n\nRAG context:\n${r.hits.map((h) => `[${h.id}] ${h.text}`).join("\n")}\n\nCommittee results:\n${JSON.stringify(summary)}` },
              ...hist.slice(-6).map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        answer = j.content;
      } else {
        answer = "🔌 Offline mode (add a Groq key for generative answers). Most relevant evidence:\n\n" + r.hits.slice(0, 3).map((h) => `• ${h.text} [${h.id}]`).join("\n");
      }
      setChat((c) => [...c, { role: "assistant", content: answer, cites: r.hits.slice(0, 4).map((h) => h.id) }]);
    } catch (e) {
      setChat((c) => [...c, { role: "assistant", content: `⚠️ ${e.message}` }]);
    }
    setThinking(false);
  };

  const scoreOf = (o) => (R.chair ? weighted(R.chair.scores[o]) : null);
  const done = step === 10;
  const live = !!key;

  return (
    <div className="wrap">
      <header className="hero">
        <div>
          <div className="eyebrow">Decision Intelligence · Manufacturing · Agentic AI</div>
          <h1><span className="grad">Forgeline</span> Agentic Investment Committee</h1>
          <p className="lede">₹15 Cr for <b>one</b> strategic tech bet — watch AI agents debate it through <b className="c-rag">RAG</b>, <b className="c-mcp">MCP</b> and an <b className="c-orch">orchestration</b> layer, reasoning on <b className="c-llm">Groq</b>.</p>
        </div>
        <div className="controls">
          <label className="field">
            <span>Groq API key (BYOK)</span>
            <input type="password" placeholder="gsk_…" value={key} onChange={(e) => setKey(e.target.value.trim())} />
          </label>
          <div className="row">
            <label className="field"><span>Model</span>
              <select value={model} onChange={(e) => setModel(e.target.value)}>{MODELS.map((m) => <option key={m}>{m}</option>)}</select>
            </label>
            <label className="field"><span>Pace</span>
              <select value={speed} onChange={(e) => setSpeed(e.target.value)}>{Object.keys(SPEEDS).map((s) => <option key={s}>{s}</option>)}</select>
            </label>
          </div>
          <div className="row">
            <button className="btn primary" onClick={run} disabled={running}>{running ? "Committee in session…" : done ? "↻ Run again" : "▶ Convene committee"}</button>
            <button className="btn ghost" onClick={reset}>Reset</button>
          </div>
          <div className={`mode ${live ? "on" : ""}`}>{live ? "● Live · Groq" : "● Offline demo (no key)"} <span className="muted">· key stays in your browser</span></div>
        </div>
      </header>

      {/* Option cards */}
      <section className="options">
        {["A", "B", "C"].map((o) => {
          const op = OPTIONS[o], c = R.cases[o], f = R.fin[o], win = R.chair?.decision === o;
          return (
            <div key={o} className={`opt ${win ? "win" : ""} ${R.chair && !win ? "lose" : ""}`} style={{ "--c": op.color }}>
              <div className="opt-top">
                <div className="opt-badge">{o}</div>
                <div><div className="opt-name">{op.emoji} {op.name}</div><div className="muted small">{op.sub}</div></div>
                {win && <div className="crown">🏆 Chosen</div>}
              </div>
              <div className="opt-head">{c ? `“${c.headline}”` : <span className="muted">Awaiting advocate…</span>}</div>
              <div className="kpis">
                <Kpi l="NPV @12%" v={f ? `₹${f.npvCr} Cr` : "—"} />
                <Kpi l="Payback" v={f ? (f.paybackMonths ? `${f.paybackMonths} mo` : ">60 mo") : "—"} />
                <Kpi l="Risk" v={R.risk?.riskLevel?.[o] || "—"} />
                <Kpi l="Readiness" v={R.coo?.readiness?.[o] ? `${R.coo.readiness[o]}/10` : "—"} />
                <Kpi l="Confidence" v={c ? `${c.confidence}%` : "—"} />
                <Kpi l="Score" v={scoreOf(o) ?? "—"} hi />
              </div>
              {f && <div className="band"><span>P10 ₹{f.p10Cr}</span><div className="band-bar"><i style={{ left: `${Math.max(0, Math.min(100, ((f.p10Cr + 15) / 50) * 100))}%`, right: `${100 - Math.max(0, Math.min(100, ((f.p90Cr + 15) / 50) * 100))}%` }} /></div><span>P90 ₹{f.p90Cr}</span></div>}
            </div>
          );
        })}
      </section>

      {/* Graph + bus */}
      <section className="main">
        <div className="panel graph">
          <div className="panel-h">
            <h2>Live agent network</h2>
            <div className="legend">{Object.entries(LAYER_NAMES).map(([k, n]) => <span key={k}><i style={{ background: LAYER_COLORS[k] }} />{n} <b>{stats.msgs[k]}</b></span>)}</div>
          </div>
          <svg viewBox="0 0 1010 540" className="net">
            <defs>
              <filter id="glow"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            <rect x="8" y="12" width="490" height="112" rx="16" className="band-rag" />
            <rect x="512" y="12" width="490" height="112" rx="16" className="band-llm" />
            <rect x="8" y="138" width="994" height="258" rx="16" className="band-orch" />
            <rect x="8" y="410" width="994" height="120" rx="16" className="band-mcp" />
            <text x="22" y="32" className="band-t" fill={LAYER_COLORS.rag}>RAG LAYER · retrieval-augmented grounding</text>
            <text x="526" y="32" className="band-t" fill={LAYER_COLORS.llm}>LLM LAYER · Groq inference (BYOK)</text>
            <text x="22" y="158" className="band-t" fill={LAYER_COLORS.orch}>AI ORCHESTRATION LAYER · agents, routing, debate</text>
            <text x="22" y="428" className="band-t" fill={LAYER_COLORS.mcp}>MCP LAYER · JSON-RPC tools over enterprise systems</text>
            {AGENTS.map((a) => <path key={a} d={pathD(NODES[a], NODES.orch)} className="static-edge" />)}
            <path d={pathD(NODES.orch, NODES.chair)} className="static-edge" />
            {flights.map((f) => <Packet key={f.id} f={f} onDone={(id) => setFlights((fl) => fl.filter((x) => x.id !== id))} />)}
            {Object.entries(NODES).map(([id, n]) => {
              const on = active[id] > 0, col = n.color || LAYER_COLORS[n.layer], w = n.layer === "agent" ? 134 : 150;
              return (
                <g key={id} transform={`translate(${n.x - w / 2},${n.y - 26})`} className={`node ${on ? "on" : ""}`}>
                  {on && <rect width={w} height={52} rx={14} fill={col} opacity={0.45} filter="url(#glow)" />}
                  <rect width={w} height={52} rx={14} className="node-bg" stroke={col} strokeWidth={on ? 2.5 : 1.3} />
                  <text x={14} y={33} fontSize={20}>{n.icon}</text>
                  <text x={42} y={23} className="node-l">{n.label}</text>
                  <text x={42} y={39} className="node-s" fill={col}>{n.sub}</text>
                </g>
              );
            })}
          </svg>
          <div className="stats">
            <Stat l="Messages" v={log.length} />
            <Stat l="LLM calls" v={stats.llmCalls} />
            <Stat l="Tokens" v={stats.tokens.toLocaleString()} />
            <Stat l="Elapsed" v={`${elapsed.toFixed(1)}s`} />
            <Stat l="Offline answers" v={stats.fallbacks} />
          </div>
        </div>

        <div className="panel bus">
          <div className="panel-h"><h2>Message bus</h2><span className="muted small">click to inspect payload</span></div>
          <div className="bus-list">
            {log.length === 0 && <div className="muted empty">Press <b>Convene committee</b> — every agent message will stream here.</div>}
            {log.map((m) => (
              <div key={m.id} className="msg" onClick={() => setOpen(open === m.id ? null : m.id)} style={{ "--lc": LAYER_COLORS[m.layer] }}>
                <div className="msg-top">
                  <span className="pill">{LAYER_NAMES[m.layer]}</span>
                  <span className="route">{NODES[m.from]?.icon} {NODES[m.from]?.label} <b>→</b> {NODES[m.to]?.icon} {NODES[m.to]?.label}</span>
                  <span className="muted small t">{m.t}s</span>
                </div>
                <div className="msg-l">{m.label}</div>
                {open === m.id && <pre className="json">{JSON.stringify(m.payload, null, 2)?.slice(0, 3000)}</pre>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Layer inspector */}
      <section className="panel insp">
        <div className="tabs">
          {[["orch", "🧭 Orchestration", "orch"], ["rag", "📚 RAG", "rag"], ["mcp", "🔌 MCP", "mcp"], ["llm", "⚡ LLM (Groq)", "llm"]].map(([k, l, c]) => (
            <button key={k} className={`tab ${tab === k ? "on" : ""}`} style={{ "--tc": LAYER_COLORS[c] }} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === "orch" && (
          <div className="steps">
            {STEPS.map((s, i) => (
              <div key={i} className={`step ${i < step ? "done" : i === step ? "now" : ""}`}>
                <div className="dot">{i < step ? "✓" : i + 1}</div>
                <div><div className="step-t">{s.t}</div><div className="muted small">{s.who}</div></div>
              </div>
            ))}
          </div>
        )}
        {tab === "rag" && (
          <div>
            {!insp.rag ? <div className="muted empty">No retrieval yet.</div> : (
              <>
                <div className="insp-h"><b>{NODES[insp.rag.agent]?.label || "Assistant"}</b> queried: <code>{insp.rag.query}</code> <span className="muted small">· {insp.rag.retriever} · {insp.rag.stats?.chunks} chunks / {insp.rag.stats?.docs} docs</span></div>
                {insp.rag.hits.map((h) => (
                  <div key={h.id} className="chunk">
                    <div className="chunk-h"><code>{h.id}</code> <span className="muted small">{h.title} · {h.source}</span><span className="score"><i style={{ width: `${Math.min(100, (h.score / insp.rag.hits[0].score) * 100)}%` }} />{h.score}</span></div>
                    <div className="chunk-t">{h.text}</div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
        {tab === "mcp" && (
          <div>
            {!insp.mcp ? <div className="muted empty">No MCP traffic yet.</div> : (
              <div className="two">
                <div><div className="insp-h">→ Request from <b>{NODES[insp.mcp.agent]?.label}</b></div><pre className="json">{JSON.stringify(insp.mcp.req, null, 2)}</pre></div>
                <div><div className="insp-h">← Response</div><pre className="json">{JSON.stringify(insp.mcp.res, null, 2)}</pre></div>
              </div>
            )}
          </div>
        )}
        {tab === "llm" && (
          <div>
            {!insp.llm ? <div className="muted empty">No LLM calls yet.</div> : (
              <>
                <div className="insp-h"><b>{NODES[insp.llm.agent]?.label}</b> · {insp.llm.purpose} · {insp.llm.meta.fallback ? <span className="warn">offline answer{insp.llm.meta.error ? ` (${insp.llm.meta.error})` : ""}</span> : <span className="ok">{insp.llm.meta.model} · {insp.llm.meta.usage?.total_tokens} tokens · {insp.llm.meta.latencyMs} ms{insp.llm.meta.repaired ? ` · 🔧 ${insp.llm.meta.repaired}` : ""}</span>}</div>
                <div className="two">
                  <div><div className="muted small">Prompt (system + grounded user message)</div><pre className="json">{insp.llm.messages.map((m) => `[${m.role}]\n${m.content}`).join("\n\n")}</pre></div>
                  <div><div className="muted small">Structured completion</div><pre className="json">{JSON.stringify(insp.llm.out, null, 2)}</pre></div>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Committee notes */}
      {(R.cfo || R.risk || R.coo) && (
        <section className="reviews">
          {R.cfo && <Review icon="💰" t="CFO Agent" c="#facc15"><p>{R.cfo.verdict}</p><p className="muted small">Ranking: <b>{(R.cfo.ranking || []).join(" > ")}</b></p><p className="q">❓ {R.cfo.challenge}</p></Review>}
          {R.risk && <Review icon="🛡️" t="Risk Agent" c="#fb923c">{["A", "B", "C"].map((o) => <p key={o}><b style={{ color: OPTIONS[o].color }}>{o} · {R.risk.riskLevel?.[o]}</b> — {R.risk.topRisks?.[o]}</p>)}</Review>}
          {R.coo && <Review icon="🏭" t="COO Agent" c="#4ade80"><p>{R.coo.view}</p><p className="q">➡ {R.coo.sequencingAdvice}</p></Review>}
          {Object.keys(R.reb).length > 0 && <Review icon="🗣️" t="Rebuttals" c="#60a5fa">{Object.entries(R.reb).map(([o, r]) => <p key={o}><b style={{ color: OPTIONS[o].color }}>{o}:</b> {r.rebuttal} <span className="muted small">(concedes: {r.concession})</span></p>)}</Review>}
        </section>
      )}

      {/* Decision */}
      {R.chair && (
        <section id="decision" className="decision" style={{ "--c": OPTIONS[R.chair.decision].color }}>
          <div className="dec-top">
            <div className="dec-badge">⚖️ Committee decision</div>
            <h2>Option {R.chair.decision}: {OPTIONS[R.chair.decision].name}</h2>
            <p className="dec-head">{R.chair.headline}</p>
            <p>{R.chair.rationale}</p>
          </div>
          <div className="dec-grid">
            <div className="panel">
              <h3>Weighted scorecard</h3>
              <table className="score">
                <thead><tr><th>Criterion</th><th>Weight</th>{["A", "B", "C"].map((o) => <th key={o} style={{ color: OPTIONS[o].color }}>{o}</th>)}</tr></thead>
                <tbody>
                  {Object.entries(WEIGHTS).map(([k, w]) => (
                    <tr key={k}><td>{{ roi: "ROI / NPV", risk: "Risk (10 = low)", timeToValue: "Time to value", strategicFit: "Strategic fit", readiness: "Readiness" }[k]}</td><td className="muted">{w}%</td>
                      {["A", "B", "C"].map((o) => { const v = Number(R.chair.scores[o][k]); return <td key={o}><div className="cell"><i style={{ width: `${v * 10}%`, background: OPTIONS[o].color }} /><span>{v}</span></div></td>; })}
                    </tr>
                  ))}
                  <tr className="tot"><td>Weighted total</td><td></td>{["A", "B", "C"].map((o) => <td key={o} style={{ color: OPTIONS[o].color }}>{weighted(R.chair.scores[o])}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <div className="panel">
              <h3>Go-live conditions</h3>
              <ol>{(R.chair.conditions || []).map((c, i) => <li key={i}>{c}</li>)}</ol>
              <h3>Minority view</h3><p className="muted">{R.chair.dissent}</p>
              <h3>Next year&apos;s bet</h3><p>{R.chair.nextBet}</p>
            </div>
          </div>
        </section>
      )}

      {err && <div className="err" onClick={() => setErr("")}>{err} ✕</div>}

      {/* Assistant */}
      <button className="fab" onClick={() => setChatOpen(!chatOpen)}>{chatOpen ? "✕" : "💬 Ask the AI assistant"}</button>
      {chatOpen && (
        <div className="chat">
          <div className="chat-h">⚡ Decision Assistant <span className="muted small">RAG + Groq</span></div>
          <div className="chat-b">
            {chat.map((m, i) => <div key={i} className={`bubble ${m.role}`}>{m.content}{m.cites && <div className="cites">{m.cites.map((c) => <code key={c}>{c}</code>)}</div>}</div>)}
            {thinking && <div className="bubble assistant typing">retrieving · reasoning…</div>}
          </div>
          <div className="chips">
            {["Why did the committee pick this option?", "What is the biggest risk of Option C?", "How do we fund the sensor retrofit?", "Compare payback of A, B and C"].map((s) => <button key={s} onClick={() => ask(s)}>{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="chat-f">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about the ₹15 Cr decision…" />
            <button className="btn primary">Send</button>
          </form>
        </div>
      )}
      <footer className="muted small">Simulated enterprise data for teaching purposes · Forgeline is a fictional company.</footer>
    </div>
  );
}

const Kpi = ({ l, v, hi }) => <div className={`kpi ${hi ? "hi" : ""}`}><div className="kpi-v">{v}</div><div className="kpi-l">{l}</div></div>;
const Stat = ({ l, v }) => <div className="stat"><b>{v}</b><span>{l}</span></div>;
const Review = ({ icon, t, c, children }) => <div className="panel review" style={{ "--c": c }}><h3>{icon} {t}</h3>{children}</div>;
