# Forgeline · Agentic Investment Committee

Decision Intelligence demo: an AI committee picks ONE ₹15 Cr tech bet:
(A) Predictive maintenance on 40 plants · (B) MES/ERP integration · (C) GenAI field-service assistant.

Run: `npm run build && npm start`, then open http://localhost:3100.
Paste a Groq key (BYOK) in the header. It is kept only in your browser's localStorage and sent per request.
With no key, the app runs a scripted offline demo.

Layers you can show on screen
- RAG: `lib/knowledge.js` (8 enterprise docs) + `lib/rag.js` (BM25 retriever) → `/api/rag`
- MCP: `lib/mcp.js`, 4 simulated MCP servers speaking JSON-RPC 2.0 (`tools/list`, `tools/call`) → `/api/mcp`
- LLM: `/api/llm`, a Groq proxy (llama-3.3-70b-versatile by default, JSON mode)
- Orchestration: `app/page.js` `run()`. Orchestrator → 3 advocates → CFO / Risk / COO → rebuttal → Chair → broadcast
