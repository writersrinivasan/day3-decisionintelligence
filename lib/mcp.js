// Simulated MCP servers. Each exposes tools via JSON-RPC 2.0 (tools/list, tools/call),
// mirroring the Model Context Protocol message shape.
const npv = (rate, capex, flows) =>
  +(flows.reduce((s, f, i) => s + f / Math.pow(1 + rate, i + 1), 0) - capex).toFixed(2);

function payback(capex, flows) {
  let cum = 0;
  for (let i = 0; i < flows.length; i++) {
    if (cum + flows[i] >= capex) return +((i + (capex - cum) / flows[i]) * 12).toFixed(1);
    cum += flows[i];
  }
  return null;
}

// Net annual cash flows (₹ Cr) after run costs, years 1–5
const CASE = {
  A: { name: "Predictive Maintenance (40 plants)", capex: 15, flows: [3.4, 7.8, 9.6, 10.1, 10.1], sd: 0.18 },
  B: { name: "MES/ERP Integration", capex: 15, flows: [0.6, 3.9, 6.8, 7.4, 7.6], sd: 0.32 },
  C: { name: "GenAI Field-Service Assistant", capex: 15, flows: [1.9, 4.6, 5.8, 6.2, 6.2], sd: 0.38 },
};

export const SERVERS = {
  "plant-historian": {
    label: "Plant Historian MCP",
    tools: {
      get_downtime_stats: {
        description: "Unplanned downtime KPIs across plants",
        run: () => ({ plants: 40, sensorConnected: 14, unplannedDowntimePct: 6.4, benchmarkPct: 2.5, fy26DowntimeCostCr: 38, topFailureModes: { pressHydraulics: 0.31, inductionCoils: 0.22, spindleBearings: 0.18, utilities: 0.11 }, hosurPilotReduction: 0.41 }),
      },
    },
  },
  erp: {
    label: "SAP ERP MCP",
    tools: {
      get_integration_health: {
        description: "ERP/MES interface & inventory health",
        run: () => ({ erp: "SAP ECC 6.0", mesProducts: 3, spreadsheetPlants: 11, pointToPointInterfaces: 234, confirmationLagHrs: 18, inventoryInaccuracyPct: 7.2, workingCapitalLockedCr: 22, otifPct: 87, otifTargetPct: 95, otifPenaltiesCr: 6.4 }),
      },
    },
  },
  "field-service": {
    label: "Field Service MCP",
    tools: {
      get_ticket_stats: {
        description: "Service ticket KPIs",
        run: () => ({ engineers: 420, ticketsPerYear: 31000, firstTimeFixPct: 64, bestInClassFtfPct: 85, mttrDays: 3.1, searchTimeShare: 0.62, docs: 14000, languages: ["English", "Tamil", "Hindi"], valuePerFtfPointCr: 0.9 }),
      },
    },
  },
  finance: {
    label: "Finance Calc MCP",
    tools: {
      npv_calculator: {
        description: "NPV, IRR-proxy, payback & Monte-Carlo risk band for an option",
        run: ({ option = "A", rate = 0.12 }) => {
          const c = CASE[option];
          if (!c) return { error: "unknown option" };
          const base = npv(rate, c.capex, c.flows);
          const low = npv(rate, c.capex, c.flows.map((f) => f * (1 - 1.28 * c.sd)));
          const high = npv(rate, c.capex, c.flows.map((f) => f * (1 + 1.28 * c.sd)));
          return { option, name: c.name, capexCr: c.capex, netFlowsCr: c.flows, discountRate: rate, npvCr: base, p10Cr: low, p90Cr: high, paybackMonths: payback(c.capex, c.flows), uncertainty: c.sd };
        },
      },
    },
  },
};

export function handleRpc(msg) {
  const { id, method, params = {} } = msg;
  if (method === "tools/list") {
    const tools = [];
    for (const [srv, s] of Object.entries(SERVERS))
      for (const [name, t] of Object.entries(s.tools)) tools.push({ name: `${srv}.${name}`, description: t.description });
    return { jsonrpc: "2.0", id, result: { tools } };
  }
  if (method === "tools/call") {
    const [srv, tool] = String(params.name || "").split(".");
    const t = SERVERS[srv]?.tools?.[tool];
    if (!t) return { jsonrpc: "2.0", id, error: { code: -32601, message: `Tool not found: ${params.name}` } };
    return { jsonrpc: "2.0", id, result: { content: [{ type: "json", json: t.run(params.arguments || {}) }] } };
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } };
}
