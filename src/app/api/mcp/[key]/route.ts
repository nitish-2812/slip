import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { getWorkspaceByKey } from "@/lib/expenses";
import { buildServer } from "@/lib/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

function baseUrl(req: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

async function handle(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const ws = await getWorkspaceByKey(key);
  if (!ws) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Unknown Slip connector key" }, id: null },
      { status: 404, headers: CORS },
    );
  }
  // A person opened the link in a browser: explain instead of a protocol error.
  const accept = req.headers.get("accept") || "";
  if (req.method === "GET" && accept.includes("text/html") && !accept.includes("text/event-stream")) {
    return new Response(connectorPage(ws.name, `${baseUrl(req)}/api/mcp/${key}`, baseUrl(req)), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
  // Stateless: a fresh server + transport per request (works on serverless).
  const server = buildServer(ws, baseUrl(req));
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

export { handle as GET, handle as POST, handle as DELETE };

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function connectorPage(workspace: string, url: string, base: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Slip connector · ${esc(workspace)}</title>
<style>
body{margin:0;background:#f3eee2;color:#1b1a17;font:16px/1.55 ui-sans-serif,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}
.c{max-width:620px;background:#fffdf6;border:1.5px solid #1b1a17;border-radius:14px;box-shadow:4px 4px 0 #1b1a17;padding:32px}
h1{font:600 30px/1.15 Georgia,serif;margin:6px 0 8px}
.l{font:11px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#6b665b}
code{display:block;background:#e3e7f4;color:#2c3e7a;padding:12px;border-radius:8px;font:13px ui-monospace,monospace;word-break:break-all;margin:8px 0 18px}
ol{padding-left:20px}li{margin:6px 0}a{color:#1b1a17;font-weight:600}
</style></head><body><div class="c">
<div class="l">Slip · ${esc(workspace)}</div>
<h1>This link is for Claude, not your browser.</h1>
<p>It's working. It's the connector that lets Claude file expense claims into Slip. Add it to Claude like this:</p>
<code>${esc(url)}</code>
<ol>
<li>In claude.ai, open <b>Settings → Connectors</b>.</li>
<li>Click <b>Add custom connector</b>, name it <b>Slip</b> and paste the link above.</li>
<li>In a new chat, turn Slip on in the tools menu, attach a receipt and say <i>"File this receipt in Slip."</i></li>
</ol>
<p>Then watch it arrive in the <a href="${esc(base)}/app">Slip inbox</a> (demo login: demo@slip.test / slip-demo-2026).</p>
</div></body></html>`;
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
