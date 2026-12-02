// Forgeline enterprise knowledge base — the RAG corpus.
// Each document is chunked by paragraph; retrieval uses BM25 over chunks.
export const DOCS = [
  {
    id: "KB-01",
    title: "Forgeline Company Profile FY26",
    source: "Strategy Office",
    text: `Forgeline Industries is an Indian auto-components and precision forging manufacturer with 40 plants across Tamil Nadu, Maharashtra, Gujarat, Haryana and Karnataka. FY26 revenue was ₹4,850 Cr with EBITDA margin of 13.8%.
The board has approved ₹15 Cr for one strategic technology bet in FY27. The capital must show measurable P&L impact within 24 months and align with the "Forge 2030" plan: zero unplanned downtime, digital thread from order to dispatch, and service-led revenue.
Hurdle rate for technology investments is 12% (WACC 10.5% + 1.5% risk premium). Board prefers payback under 30 months.`,
  },
  {
    id: "KB-02",
    title: "Plant Reliability & Downtime Report Q2 FY27",
    source: "Central Maintenance Excellence",
    text: `Average unplanned downtime across the 40 plants is 6.4% of planned production time, versus a global benchmark of 2.5%. Unplanned downtime cost Forgeline an estimated ₹38 Cr in FY26 (lost contribution, overtime, expedited freight, penalties).
Top failure modes: forging press hydraulic failures (31%), induction heater coil failures (22%), spindle bearing failures on CNC lines (18%), and compressor/utility trips (11%).
Only 14 of 40 plants currently have vibration/temperature sensors connected to a historian. 26 plants rely on manual rounds and paper logs. Sensor retrofit for the remaining 26 plants is estimated at ₹4.2 Cr.
Pilot at Hosur plant (2025): predictive maintenance on 6 forging presses cut unplanned press downtime by 41% in 9 months.`,
  },
  {
    id: "KB-03",
    title: "IT Landscape: MES & ERP Assessment",
    source: "CIO Office",
    text: `Forgeline runs SAP ECC 6.0 (end of mainstream maintenance 2027) and three different MES products across plants plus spreadsheets in 11 plants. There is no unified integration layer; 230+ point-to-point interfaces exist.
Production order confirmation reaches ERP with an average 18-hour lag, causing inventory inaccuracy of 7.2% and working-capital lock-up estimated at ₹22 Cr.
A full MES/ERP integration via an integration platform (iPaaS + ISA-95 data model) is estimated at ₹15 Cr over 18 months; benefits begin after month 9 as plants go live in waves. It is the data foundation that predictive maintenance and GenAI would eventually need.
Risk: past ERP projects at Forgeline overran budget by 35% on average. SAP S/4HANA migration decision is pending and could cause rework of integrations.`,
  },
  {
    id: "KB-04",
    title: "Field Service Operations Review",
    source: "Aftermarket & Service BU",
    text: `Forgeline's service BU supports 1,900 installed machining cells and press lines at OEM customers. 420 field engineers handle ~31,000 tickets per year. First-time-fix rate is 64% (industry best: 85%). Mean time to resolve is 3.1 days.
62% of engineer time is spent searching manuals, past tickets and drawings across 14,000 PDF documents in English, Tamil and Hindi.
Service revenue is ₹310 Cr with 28% margin. Each 1-point improvement in first-time-fix is worth about ₹0.9 Cr/year in avoided repeat visits and penalty credits.
A GenAI field-service assistant (RAG over manuals + ticket history, voice in regional languages) can be piloted in 4 months. Vendor estimates: ₹6 Cr build, ₹2.5 Cr/yr run cost (LLM, licences, MLOps).`,
  },
  {
    id: "KB-05",
    title: "Enterprise Risk Register — Technology",
    source: "Risk & Compliance",
    text: `Predictive maintenance risks: sensor data quality, change management with maintenance crews, OT cybersecurity when connecting PLCs to cloud (IEC 62443 compliance needed). Mitigation: edge gateways and phased rollout.
MES/ERP integration risks: scope creep, S/4HANA dependency, long time-to-value, plant disruption during go-live. Historically the highest-variance programme type at Forgeline.
GenAI assistant risks: hallucinated repair steps could cause safety incidents; data leakage of customer drawings (IP clauses with OEMs); DPDP Act 2023 compliance for engineer voice data; LLM cost volatility. Requires human-in-the-loop sign-off for safety-critical procedures.`,
  },
  {
    id: "KB-06",
    title: "Workforce & Change Readiness Survey 2026",
    source: "HR / Organisation Development",
    text: `Maintenance teams in 40 plants: 1,150 technicians, median age 44. 71% say they would trust a system that predicts failures if it is explained with clear reasons. Digital skills readiness score: 3.1/5.
Field engineers: median age 31, 88% already use smartphones for work. 79% want a "talk to the manual" assistant. Highest readiness score in the company at 4.2/5.
IT/OT integration team has 9 people; would need 25+ for a full MES/ERP programme — system integrator dependency is high.`,
  },
  {
    id: "KB-07",
    title: "Customer & OEM Voice — Key Account Feedback",
    source: "Sales",
    text: `Top 5 OEM customers (58% of revenue) list on-time-in-full (OTIF) delivery as their #1 criterion. Forgeline OTIF is 87% vs contractual 95%; penalties paid in FY26: ₹6.4 Cr. Main root cause: unplanned breakdowns at forging lines.
Two OEMs have asked for real-time production visibility (digital twin of order status) by FY28 as part of supplier scorecards.
Aftermarket customers rate service responsiveness 3.4/5; a competitor launched an AI service assistant in 2026.`,
  },
  {
    id: "KB-08",
    title: "Benchmark Case Studies",
    source: "Analyst Research (synthesised)",
    text: `Predictive maintenance in discrete/forging industries typically delivers 30–50% reduction in unplanned downtime and 10–20% lower maintenance cost, with payback of 12–24 months when sensors exist.
MES/ERP integration programmes deliver 3–6% inventory reduction and 15–25% faster order-to-cash, but typical payback is 30–48 months and they are enablers rather than direct value drivers.
GenAI field-service copilots report 10–20 point first-time-fix improvements in early adopters, but only 30% of pilots scaled to production in 2025 due to trust, cost and data-readiness issues.`,
  },
];

export function chunks() {
  const out = [];
  for (const d of DOCS) {
    d.text.split("\n").forEach((p, i) => {
      const t = p.trim();
      if (t) out.push({ id: `${d.id}#${i + 1}`, doc: d.id, title: d.title, source: d.source, text: t });
    });
  }
  return out;
}
