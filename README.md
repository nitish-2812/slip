# Slip: expense claims that file themselves from Claude

**Your team's Claude reads the receipt. Slip does everything after.**

[▶ Watch the demo (5 min)](https://www.loom.com/share/d674256403294882bcd6e409f240999a) · [Live app](https://slip-expenses.vercel.app) · [Connect to Claude](#connect-it-to-claude-about-1-minute)

An employee drops a receipt photo into Claude and says "file this in Slip". Claude reads it and calls
Slip's MCP connector. Slip checks the claim against the company's expense policy, puts it in front of a
manager, keeps an audit trail and exports a clean CSV for finance.

**Slip has no AI inside.** No OpenAI or Anthropic keys anywhere. All reading and writing happens in the
customer's own Claude; Slip only stores, checks, routes and serves.

| Claude does (customer's plan pays) | Slip does (we pay only hosting) |
|---|---|
| Reads the photo: merchant, items, tax, total | Policy engine: limits, duplicates, dates, tax ID, arithmetic |
| Asks the employee for the business purpose | Manager review: edit, approve, reject with a note |
| Fixes claims when asked | Auto-approves small clean claims |
| Answers "can I expense this?" from the policy | Audit trail, live inbox, CSV export |

---

## Demo

[![Watch the Slip demo](https://img.shields.io/badge/%E2%96%B6%20Watch%20the%20demo-Loom-625DF5?style=for-the-badge)](https://www.loom.com/share/d674256403294882bcd6e409f240999a)

A receipt photo goes into Claude, lands in Slip with a policy flag, gets corrected by a manager and approved,
all in under two minutes.

## Try it

- **Live app:** https://slip-expenses.vercel.app
- **Demo login:** `demo@slip.test` / `slip-demo-2026` (or click "Sign in as the demo company")
- **MCP link (demo company):** `https://slip-expenses.vercel.app/api/mcp/northwind-demo-k7f3q9`

### Connect it to Claude (about 1 minute)

1. Open **claude.ai → Settings → Connectors**.
2. Click **Add custom connector**. Name it `Slip`, paste the MCP link above, and click **Add**. Leave the advanced settings empty; no login is needed because the key is in the link.
3. Start a new chat, open the **+** menu → **Connectors**, and make sure **Slip** is on.
4. Attach a receipt photo and type:
   > File this receipt in Slip. It was a client lunch with Acme. I'm Arjun Mehta.
5. Open the live app. The claim is already in the inbox, with any policy flags. Edit it and approve it.

Other things to ask Claude:
- "What's our meal limit?" → `get_policy`
- "Show my pending claims in Slip" → `list_expenses`
- "On SLP-0009 change the category to Client Entertainment" → `update_expense`
- "This month's spend summary by category" → `spend_summary`

### MCP tools

| Tool | What it does |
|---|---|
| `submit_expense` | Files a claim (merchant, date, items, subtotal, tax, tip, total, category, purpose…). Returns the reference, status, flags and a link. |
| `list_expenses` | Lists claims by status, employee or search term. |
| `get_expense` | Full detail, flags and the manager's decision for one claim. |
| `update_expense` | Corrects a pending claim; policy checks re-run. |
| `get_policy` | Reads the company's expense policy. |
| `spend_summary` | Month totals by status, category and employee. |

Transport: Streamable HTTP, stateless (`/api/mcp/<workspace-key>`). Each company gets its own secret
key, shown on the **Connect Claude** page, and can rotate it there.

---

## Tech

- Next.js 16 (App Router, server actions) + TypeScript + Tailwind CSS 4
- `@modelcontextprotocol/sdk`: `WebStandardStreamableHTTPServerTransport` in a route handler
- Postgres on Neon in production; embedded PGlite on disk for local development (zero setup)
- Plain SQL, no ORM. Schema is created and the demo company seeded automatically on first request.
- Cookie sessions signed with `jose`, passwords hashed with `bcryptjs`

```
src/lib/rules.ts      deterministic policy engine (the "smart" part, no AI)
src/lib/expenses.ts   single service used by both MCP tools and the web UI
src/lib/mcp.ts        MCP server + tool definitions
src/app/api/mcp/[key] MCP endpoint
src/app/app/*         the web app (inbox, claim detail, policy, connect)
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000, data stored in ./.data
```

Local MCP link: `http://localhost:3000/api/mcp/northwind-demo-k7f3q9`

## Deploy

See [DEPLOY.md](DEPLOY.md).
