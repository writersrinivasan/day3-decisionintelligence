export const OPTIONS = {
  A: { name: "Predictive Maintenance", sub: "AI on 40 plants", color: "#22d3ee", emoji: "🛠️" },
  B: { name: "MES / ERP Integration", sub: "Digital thread", color: "#a78bfa", emoji: "🔗" },
  C: { name: "GenAI Field-Service", sub: "Copilot for 420 engineers", color: "#f472b6", emoji: "🤖" },
};

// Graph nodes. layer: orch | agent | rag | llm | mcp
export const NODES = {
  rag: { label: "RAG Knowledge Base", sub: "8 docs · BM25", x: 230, y: 70, layer: "rag", icon: "📚" },
  llm: { label: "Groq LLM", sub: "BYOK", x: 770, y: 70, layer: "llm", icon: "⚡" },
  advA: { label: "Reliability Adv.", sub: "Option A", x: 110, y: 215, layer: "agent", icon: "🛠️", color: "#22d3ee" },
  advB: { label: "Digital-Thread Adv.", sub: "Option B", x: 275, y: 215, layer: "agent", icon: "🔗", color: "#a78bfa" },
  advC: { label: "Service-AI Adv.", sub: "Option C", x: 440, y: 215, layer: "agent", icon: "🤖", color: "#f472b6" },
  cfo: { label: "CFO Agent", sub: "Finance", x: 600, y: 215, layer: "agent", icon: "💰", color: "#facc15" },
  risk: { label: "Risk Agent", sub: "Compliance", x: 760, y: 215, layer: "agent", icon: "🛡️", color: "#fb923c" },
  coo: { label: "COO Agent", sub: "Plant Ops", x: 900, y: 215, layer: "agent", icon: "🏭", color: "#4ade80" },
  orch: { label: "Orchestrator", sub: "Plans & routes", x: 360, y: 335, layer: "orch", icon: "🧭", color: "#60a5fa" },
  chair: { label: "Committee Chair", sub: "Decides", x: 640, y: 335, layer: "orch", icon: "⚖️", color: "#f43f5e" },
  "plant-historian": { label: "Plant Historian", sub: "MCP server", x: 150, y: 470, layer: "mcp", icon: "📈" },
  erp: { label: "SAP ERP", sub: "MCP server", x: 383, y: 470, layer: "mcp", icon: "🗄️" },
  "field-service": { label: "Field Service", sub: "MCP server", x: 617, y: 470, layer: "mcp", icon: "🧰" },
  finance: { label: "Finance Calc", sub: "MCP server", x: 850, y: 470, layer: "mcp", icon: "🧮" },
};

export const LAYER_COLORS = { orch: "#60a5fa", agent: "#facc15", rag: "#34d399", llm: "#f472b6", mcp: "#fb923c" };
export const LAYER_NAMES = { orch: "Orchestration", agent: "Agent↔Agent", rag: "RAG", llm: "LLM (Groq)", mcp: "MCP" };

export const ADVOCATES = [
  { id: "advA", opt: "A", rag: "predictive maintenance downtime sensors forging press failures pilot", mcp: "plant-historian.get_downtime_stats" },
  { id: "advB", opt: "B", rag: "MES ERP integration SAP interfaces inventory working capital", mcp: "erp.get_integration_health" },
  { id: "advC", opt: "C", rag: "GenAI field service assistant first-time-fix engineers manuals", mcp: "field-service.get_ticket_stats" },
];

const BRIEF = "Forgeline (Indian auto-components forger, 40 plants) has ₹15 Cr for ONE strategic tech bet: (A) predictive maintenance on 40 plants, (B) new MES/ERP integration, (C) GenAI field-service assistant.";

const ctx = (hits) => hits.map((h) => `[${h.id}] ${h.text}`).join("\n");

export const prompts = {
  advocate: (opt, hits, tool) => [
    { role: "system", content: `You are the advocate agent for Option ${opt} (${OPTIONS[opt].name}) on Forgeline's investment committee. ${BRIEF} Argue honestly using ONLY the evidence given; cite chunk ids like [KB-02#3]. Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `RAG evidence:\n${ctx(hits)}\n\nMCP tool data:\n${JSON.stringify(tool)}\n\nReturn JSON: {"headline": "<=12 words", "thesis": "2-3 sentences with citations", "valueDrivers": ["3 short bullets"], "biggestWeakness": "1 sentence", "confidence": 75}` },
  ],
  cfo: (fin) => [
    { role: "system", content: `You are the CFO agent. ${BRIEF} Hurdle rate 12%, board wants payback < 30 months. Be crisp and numerical. Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `Finance MCP results (₹ Cr):\n${JSON.stringify(fin)}\n\nReturn JSON: {"ranking": ["A", "B", "C"], "verdict": "2 sentences", "perOption": {"A": "1 sentence", "B": "1 sentence", "C": "1 sentence"}, "challenge": "one hard question for the leading option"}\n(ranking = best to worst)` },
  ],
  risk: (hits) => [
    { role: "system", content: `You are the Enterprise Risk & Compliance agent. ${BRIEF} Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `RAG evidence:\n${ctx(hits)}\n\nReturn JSON: {"riskLevel": {"A": "Medium", "B": "High", "C": "Low"}, "topRisks": {"A": "1 sentence", "B": "1 sentence", "C": "1 sentence"}, "mandatoryControls": ["3 short bullets"]}` },
  ],
  coo: (hits, tool) => [
    { role: "system", content: `You are the COO / Plant Operations agent. ${BRIEF} Focus on execution readiness, people and OTIF. Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `RAG evidence:\n${ctx(hits)}\n\nPlant MCP data:\n${JSON.stringify(tool)}\n\nReturn JSON: {"readiness": {"A": 7, "B": 4, "C": 8}, "view": "2 sentences with citations", "sequencingAdvice": "1 sentence"}` },
  ],
  rebuttal: (opt, cfo, risk) => [
    { role: "system", content: `You are the advocate for Option ${opt} (${OPTIONS[opt].name}). ${BRIEF} Respond to committee critique in <=2 sentences. Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `CFO: ${JSON.stringify(cfo)}\nRisk: ${JSON.stringify(risk?.topRisks?.[opt])}\nReturn JSON: {"rebuttal": "<=2 sentences", "concession": "1 short phrase"}` },
  ],
  chair: (dossier) => [
    { role: "system", content: `You are the Committee Chair agent making the final Decision Intelligence call. ${BRIEF} Score each option 1-10 on: roi, risk (10 = lowest risk), timeToValue, strategicFit, readiness. Weights: roi 30, risk 20, timeToValue 20, strategicFit 20, readiness 10. Reply with ONE valid JSON object only: double-quoted keys and strings, plain numbers, no comments, no markdown.` },
    { role: "user", content: `Committee dossier:\n${JSON.stringify(dossier)}\n\nReturn JSON: {"scores": {"A": {"roi": 8, "risk": 6, "timeToValue": 7, "strategicFit": 8, "readiness": 6}, "B": {"roi": 5, "risk": 4, "timeToValue": 3, "strategicFit": 8, "readiness": 4}, "C": {"roi": 6, "risk": 5, "timeToValue": 8, "strategicFit": 7, "readiness": 8}}, "decision": "A", "headline": "<=14 words", "rationale": "3 sentences", "conditions": ["3 go-live conditions"], "dissent": "1 sentence minority view", "nextBet": "what to fund next year, 1 sentence"}\nThe numbers above are placeholders: replace every score (integers 1-10) and the decision letter with your own judgement.` },
  ],
};

// ---------- Offline fallbacks (used if no key / API failure) ----------
export const FALLBACK = {
  advA: { headline: "Cut ₹38 Cr downtime bleed and fix OTIF penalties", thesis: "Unplanned downtime runs at 6.4% vs 2.5% benchmark, costing ₹38 Cr in FY26 [KB-02#1]. The Hosur pilot already cut press downtime 41% [KB-02#4], and breakdowns are the root cause of ₹6.4 Cr OTIF penalties [KB-07#1].", valueDrivers: ["30–50% downtime reduction on proven pilot", "Recover OTIF from 87% toward 95%", "Payback in ~2 years"], biggestWeakness: "26 of 40 plants lack sensors — ₹4.2 Cr retrofit eats into budget [KB-02#3].", confidence: 82 },
  advB: { headline: "Build the digital thread every future AI bet needs", thesis: "18-hour confirmation lag drives 7.2% inventory inaccuracy and ₹22 Cr locked working capital [KB-03#2]. Integration is the foundation PdM and GenAI will eventually need [KB-03#3], and OEMs demand real-time visibility by FY28 [KB-07#2].", valueDrivers: ["Release ₹22 Cr working capital", "Retire 230+ brittle interfaces", "Meets OEM FY28 visibility demand"], biggestWeakness: "Benefits start only after month 9; past ERP projects overran 35% [KB-03#4].", confidence: 61 },
  advC: { headline: "Lift first-time-fix 64%→80% with a multilingual copilot", thesis: "Engineers spend 62% of time searching 14,000 PDFs [KB-04#2]; each FTF point is worth ₹0.9 Cr/yr [KB-04#3]. Field engineers have the highest digital readiness (4.2/5) [KB-06#2] and a competitor already launched one [KB-07#3].", valueDrivers: ["Pilot live in 4 months", "Highest workforce readiness", "Defends ₹310 Cr service revenue"], biggestWeakness: "₹2.5 Cr/yr run cost and hallucination safety risk [KB-05#3].", confidence: 68 },
  cfo: { ranking: ["A", "C", "B"], verdict: "Only A clears the 12% hurdle with comfortable margin and pays back inside 30 months. B and C carry wide P10–P90 bands and slower payback.", perOption: { A: "Highest NPV and tightest risk band; payback ~29 months.", B: "Enabler value, payback ~42 months — fails the 30-month test.", C: "Positive NPV but run costs and uncertainty widen downside." }, challenge: "Option A: how do you fund the ₹4.2 Cr sensor retrofit without cutting plant coverage?" },
  risk: { riskLevel: { A: "Medium", B: "High", C: "High" }, topRisks: { A: "OT cybersecurity when connecting PLCs; needs IEC 62443 edge gateways.", B: "Scope creep and S/4HANA rework — highest-variance programme type.", C: "Hallucinated repair steps could cause safety incidents; OEM IP leakage." }, mandatoryControls: ["IEC 62443 OT security zoning", "Human-in-the-loop for safety-critical actions", "Stage-gate funding with kill criteria"] },
  coo: { readiness: { A: 7, B: 4, C: 8 }, view: "Breakdowns are the #1 OTIF killer [KB-07#1]; 71% of technicians will trust explained predictions [KB-06#1]. The IT/OT team of 9 cannot run a full MES programme [KB-06#3].", sequencingAdvice: "Start PdM on the 14 sensor-ready plants, then wave-roll; let integration follow." },
  rebutA: { rebuttal: "Phase it: 14 connected plants first funds the retrofit from early savings. Hosur already proved the model.", concession: "Retrofit adds execution risk" },
  rebutB: { rebuttal: "Without the digital thread, A and C become islands; we can phase to reduce variance.", concession: "Payback is beyond 30 months" },
  rebutC: { rebuttal: "Human sign-off on safety steps and a private LLM deployment address both risks.", concession: "Run costs need tight governance" },
  chair: { scores: { A: { roi: 9, risk: 7, timeToValue: 8, strategicFit: 9, readiness: 7 }, B: { roi: 5, risk: 4, timeToValue: 3, strategicFit: 8, readiness: 4 }, C: { roi: 6, risk: 5, timeToValue: 8, strategicFit: 7, readiness: 8 } }, decision: "A", headline: "Fund Predictive Maintenance — phased, starting with 14 sensor-ready plants", rationale: "A has the highest NPV, the tightest risk band and a proven Hosur pilot. It attacks the ₹38 Cr downtime cost and ₹6.4 Cr OTIF penalties directly. Phasing lets early savings fund the 26-plant sensor retrofit.", conditions: ["Wave 1: 14 connected plants live in 6 months", "IEC 62443 edge security before any PLC connects", "Stage-gate: ≥25% downtime cut in wave 1 to release wave 2"], dissent: "Digital-Thread advocate warns PdM data will stay siloed without MES/ERP integration.", nextBet: "Fund a scoped GenAI field-service pilot in FY28 using PdM savings." },
};

export const WEIGHTS = { roi: 30, risk: 20, timeToValue: 20, strategicFit: 20, readiness: 10 };
export const weighted = (s) => +(Object.entries(WEIGHTS).reduce((t, [k, w]) => t + (Number(s?.[k]) || 0) * w, 0) / 100).toFixed(2);
