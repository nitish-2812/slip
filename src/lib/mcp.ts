// The MCP server: the "plug" between the customer's Claude and Slip.
// Claude does the reading and writing; these tools only save, check and fetch.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createExpense,
  getExpenseByRef,
  listExpenses,
  summary,
  updateExpense,
} from "./expenses";
import { CATEGORIES, type Expense, type Workspace } from "./types";

const fmt = (n: number | null | undefined, c: string) =>
  n == null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: c }).format(n);

function describe(e: Expense, base: string) {
  const lines = [
    `${e.ref} · ${e.merchant} · ${fmt(e.total, e.currency)} · ${e.category} · ${e.expense_date}`,
    `Employee: ${e.employee_name}`,
    `Status: ${e.status.toUpperCase()}${e.decided_by ? ` (by ${e.decided_by})` : ""}${e.decision_note ? ` · Note: ${e.decision_note}` : ""}`,
  ];
  if (e.flags.length) {
    lines.push(`Policy flags:`);
    for (const f of e.flags) lines.push(`  - [${f.severity}] ${f.message}`);
  } else lines.push(`Policy flags: none`);
  lines.push(`Open in Slip: ${base}/app/e/${e.ref}`);
  return lines.join("\n");
}

const lineItem = z.object({
  description: z.string().describe("Item name as printed on the receipt"),
  quantity: z.number().optional(),
  amount: z.number().describe("Line amount (quantity × unit price), before tax"),
});

const expenseFields = {
  employee_name: z.string().describe("Full name of the person claiming. Ask the user if you don't know it."),
  employee_email: z.string().optional(),
  merchant: z.string().describe("Merchant / business name on the receipt"),
  merchant_address: z.string().optional(),
  tax_id: z.string().optional().describe("Merchant GSTIN / VAT / tax ID if printed"),
  expense_date: z.string().describe("Purchase date as YYYY-MM-DD"),
  currency: z.string().optional().describe("ISO currency code, e.g. INR, USD. Defaults to the workspace currency."),
  subtotal: z.number().optional().describe("Amount before tax and tip"),
  tax: z.number().optional().describe("Total tax (GST/VAT)"),
  tip: z.number().optional(),
  total: z.number().describe("Grand total paid"),
  category: z.enum(CATEGORIES).describe("Best-fitting expense category"),
  payment_method: z.string().optional().describe("e.g. 'Corporate card •• 4421', 'Personal UPI'"),
  purpose: z.string().optional().describe("Business purpose in a short sentence. Ask the user if unclear."),
  items: z.array(lineItem).optional().describe("Line items from the receipt"),
};

export function buildServer(ws: Workspace, base: string) {
  const server = new McpServer(
    { name: "slip", title: `Slip · ${ws.name}`, version: "1.0.0" },
    {
      instructions: `Slip is the expense-claims system for ${ws.name}. When the user shares a receipt or invoice (photo, PDF or text), read it carefully and call submit_expense with every field you can see, including line items. Ask for the employee's name and the business purpose if you don't know them. After filing, tell the user the reference number, any policy flags Slip raised, and the link. Use update_expense to fix a claim while it is still pending. Workspace currency: ${ws.currency}.`,
    },
  );

  server.registerTool(
    "submit_expense",
    {
      title: "File an expense claim",
      description:
        "File one expense claim from a receipt into Slip. Slip checks it against company policy (limits, duplicates, dates, tax ID, arithmetic) and returns the claim reference, status, any flags and a link for the manager.",
      inputSchema: expenseFields,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      const e = await createExpense(ws.id, args, `${args.employee_name} via Claude`, "claude");
      const head =
        e.status === "approved"
          ? `Filed and auto-approved by policy autopilot.`
          : e.flags.length
            ? `Filed. Slip raised ${e.flags.length} policy flag(s); a manager will review.`
            : `Filed and waiting for manager approval.`;
      return {
        content: [{ type: "text" as const, text: `${head}\n\n${describe(e, base)}` }],
        structuredContent: { ref: e.ref, status: e.status, flags: e.flags, url: `${base}/app/e/${e.ref}` },
      };
    },
  );

  server.registerTool(
    "list_expenses",
    {
      title: "List expense claims",
      description: "List recent expense claims in Slip, optionally filtered by status, employee or a search term.",
      inputSchema: {
        status: z.enum(["pending", "approved", "rejected", "all"]).optional(),
        employee: z.string().optional().describe("Part of the employee's name or email"),
        search: z.string().optional().describe("Merchant, reference or category"),
        limit: z.number().int().min(1).max(50).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ status, employee, search, limit }) => {
      const rows = await listExpenses(ws.id, { status: status ?? "all", employee, q: search, limit: limit ?? 15 });
      const text = rows.length
        ? rows
            .map(
              (e) =>
                `${e.ref} · ${e.expense_date} · ${e.employee_name} · ${e.merchant} · ${fmt(e.total, e.currency)} · ${e.status}${e.flags.length ? ` · ${e.flags.length} flag(s)` : ""}`,
            )
            .join("\n")
        : "No matching claims.";
      return { content: [{ type: "text" as const, text: `${text}\n\nInbox: ${base}/app` }] };
    },
  );

  server.registerTool(
    "get_expense",
    {
      title: "Get one expense claim",
      description: "Get the full details, status, policy flags and manager decision for one claim by its reference (e.g. SLP-0012).",
      inputSchema: { ref: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ ref }) => {
      const e = await getExpenseByRef(ws.id, ref);
      if (!e) return { isError: true, content: [{ type: "text" as const, text: `No claim ${ref} in Slip.` }] };
      const items = e.items.length
        ? "\nItems:\n" + e.items.map((i) => `  - ${i.description}${i.quantity ? ` ×${i.quantity}` : ""}: ${fmt(i.amount, e.currency)}`).join("\n")
        : "";
      return { content: [{ type: "text" as const, text: describe(e, base) + items }] };
    },
  );

  server.registerTool(
    "update_expense",
    {
      title: "Correct a pending claim",
      description:
        "Correct fields on a claim that is still pending (e.g. fix the category or add the tax ID). Only send the fields that change. Policy checks re-run automatically.",
      inputSchema: {
        ref: z.string(),
        ...Object.fromEntries(Object.entries(expenseFields).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])),
      } as any,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async (args: any) => {
      const { ref, ...patch } = args;
      const e = await getExpenseByRef(ws.id, ref);
      if (!e) return { isError: true, content: [{ type: "text" as const, text: `No claim ${ref} in Slip.` }] };
      if (e.status !== "pending")
        return {
          isError: true,
          content: [{ type: "text" as const, text: `${e.ref} is already ${e.status}. Ask a manager to reopen it in Slip first.` }],
        };
      const u = await updateExpense(ws.id, e.id, patch, `${e.employee_name} via Claude`);
      return { content: [{ type: "text" as const, text: `Updated.\n\n${describe(u, base)}` }] };
    },
  );

  server.registerTool(
    "get_policy",
    {
      title: "Read the expense policy",
      description: "Read the company's expense policy: per-claim limits by category, tax-ID rule, weekend rule, submission window and auto-approve limit.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const p = ws.policy;
      const lim = Object.entries(p.categoryLimits)
        .map(([k, v]) => `  - ${k}: ${fmt(v, ws.currency)} per claim`)
        .join("\n");
      return {
        content: [
          {
            type: "text",
            text: `Expense policy for ${ws.name}\nLimits:\n${lim}\nTax ID required over: ${fmt(p.taxIdRequiredOver, ws.currency)}\nWeekend spend flagged (outside travel): ${p.flagWeekends ? "yes" : "no"}\nSubmit within: ${p.maxAgeDays} days\nAuto-approve clean claims up to: ${p.autoApproveUnder ? fmt(p.autoApproveUnder, ws.currency) : "off"}`,
          },
        ],
      };
    },
  );

  server.registerTool(
    "spend_summary",
    {
      title: "Monthly spend summary",
      description: "Totals for a month (YYYY-MM, default this month) by status, category and employee.",
      inputSchema: { month: z.string().optional().describe("YYYY-MM") },
      annotations: { readOnlyHint: true },
    },
    async ({ month }) => {
      const s = await summary(ws.id, month);
      const t = [
        `Spend summary for ${s.month}`,
        `By status: ${s.byStatus.map((r) => `${r.status} ${r.n} (${fmt(r.amount, ws.currency)})`).join(", ") || "none"}`,
        `By category:`,
        ...s.byCategory.map((r) => `  - ${r.category}: ${fmt(r.amount, ws.currency)} (${r.n})`),
        `Top spenders:`,
        ...s.byEmployee.map((r) => `  - ${r.employee_name}: ${fmt(r.amount, ws.currency)} (${r.n})`),
        `Dashboard: ${base}/app`,
      ];
      return { content: [{ type: "text" as const, text: t.join("\n") }] };
    },
  );

  return server;
}
