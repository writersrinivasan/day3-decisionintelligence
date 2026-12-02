import { handleRpc } from "@/lib/mcp";
export async function POST(req) {
  const msg = await req.json();
  return Response.json(handleRpc(msg));
}
