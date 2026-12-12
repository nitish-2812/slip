// Expense service: the single place that creates, edits and decides claims.
// Both the MCP tools (Claude) and the web UI (people) go through here,
// so policy checks and the audit trail are always applied.
import { id, one, query } from "./db";
import { canAutoApprove, evaluate } from "./rules";
import type { Expense, EventRow, LineItem, Policy, Status, Workspace } from "./types";
import { CATEGORIES } from "./types";

export type ExpenseInput = {
  employee_name: string;
  employee_email?: string | null;
  merchant: string;
  merchant_address?: string | null;
  tax_id?: string | null;
  expense_date: string;
  currency?: string | null;
  subtotal?: number | null;
  tax?: number | null;
  tip?: number | null;
  total: number;
  category: string;
  payment_method?: string | null;
  purpose?: string | null;
  items?: LineItem[];
};

const EDITABLE = [
  "employee_name",
  "employee_email",
  "merchant",
  "merchant_address",
  "tax_id",
  "expense_date",
  "currency",
  "subtotal",
  "tax",
  "tip",
  "total",
  "category",
  "payment_method",
  "purpose",
  "items",
] as const;

function normCategory(c: string) {
  const hit = CATEGORIES.find((x) => x.toLowerCase() === (c || "").trim().toLowerCase());
  return hit ?? "Other";
}

function normDate(s: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((s || "").trim());
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? (s || "").trim() : d.toISOString().slice(0, 10);
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.\-]/g, ""));
  return isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export async function getWorkspace(wid: string) {
  return one<Workspace>(`select * from workspaces where id = $1`, [wid]);
}

export async function getWorkspaceByKey(key: string) {
  return one<Workspace>(`select * from workspaces where mcp_key = $1`, [key]);
}

async function logEvent(wid: string, expenseId: string | null, actor: string, action: string, detail: object = {}) {
  await query(
    `insert into events (id, workspace_id, expense_id, actor, action, detail) values ($1,$2,$3,$4,$5,$6)`,
    [id("ev_"), wid, expenseId, actor, action, JSON.stringify(detail)],
  );
}

async function findDuplicates(wid: string, e: { merchant: string; expense_date: string; total: number }, excludeId?: string) {
  const rows = await query<{ ref: string }>(
    `select ref from expenses
     where workspace_id = $1 and lower(trim(merchant)) = lower(trim($2)) and expense_date = $3
       and abs(total - $4) < 0.01 and status <> 'rejected' and ($5::text is null or id <> $5)`,
    [wid, e.merchant, e.expense_date, e.total, excludeId ?? null],
  );
  return rows.map((r) => r.ref);
}

function clean(input: ExpenseInput, ws: Workspace) {
  const items = (input.items ?? [])
    .filter((i) => i && (i.description || i.amount))
    .map((i) => ({
      description: String(i.description ?? "").slice(0, 200),
      quantity: num(i.quantity) ?? undefined,
      amount: num(i.amount) ?? 0,
    }));
  return {
    employee_name: (input.employee_name || "Unknown").trim().slice(0, 120),
    employee_email: input.employee_email?.trim() || null,
    merchant: (input.merchant || "Unknown merchant").trim().slice(0, 160),
    merchant_address: input.merchant_address?.trim() || null,
    tax_id: input.tax_id?.trim() || null,
    expense_date: normDate(input.expense_date),
    currency: (input.currency || ws.currency).trim().toUpperCase().slice(0, 3),
    subtotal: num(input.subtotal),
    tax: num(input.tax),
    tip: num(input.tip),
    total: num(input.total) ?? 0,
    category: normCategory(input.category),
    payment_method: input.payment_method?.trim() || null,
    purpose: input.purpose?.trim() || null,
    items,
  };
}

export async function createExpense(wid: string, input: ExpenseInput, actor: string, source: "claude" | "manual") {
  const ws = await getWorkspace(wid);
  if (!ws) throw new Error("Workspace not found");
  const e = clean(input, ws);
  const dups = await findDuplicates(wid, e);
  const flags = evaluate(e, ws.policy, { workspaceCurrency: ws.currency, duplicateRefs: dups });
  const seqRow = await one<{ seq: number }>(`update workspaces set seq = seq + 1 where id = $1 returning seq`, [wid]);
  const ref = `SLP-${String(seqRow!.seq).padStart(4, "0")}`;
  const auto = canAutoApprove(e.total, flags, ws.policy);
  const expenseId = id("ex_");
  await query(
    `insert into expenses (id, workspace_id, ref, employee_name, employee_email, merchant, merchant_address, tax_id,
       expense_date, currency, subtotal, tax, tip, total, category, payment_method, purpose, items, flags, status, source,
       decided_by, decided_at, decision_note)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
    [
      expenseId, wid, ref, e.employee_name, e.employee_email, e.merchant, e.merchant_address, e.tax_id,
      e.expense_date, e.currency, e.subtotal, e.tax, e.tip, e.total, e.category, e.payment_method, e.purpose,
      JSON.stringify(e.items), JSON.stringify(flags), auto ? "approved" : "pending", source,
      auto ? "Policy autopilot" : null, auto ? new Date().toISOString() : null,
      auto ? `Clean claim under the auto-approve limit.` : null,
    ],
  );
  await logEvent(wid, expenseId, actor, source === "claude" ? "filed_via_claude" : "created", { total: e.total });
  if (flags.length) await logEvent(wid, expenseId, "Policy engine", "flagged", { codes: flags.map((f) => f.code) });
  if (auto) await logEvent(wid, expenseId, "Policy autopilot", "approved", {});
  return (await getExpenseById(wid, expenseId))!;
}

export async function getExpenseById(wid: string, expenseId: string) {
  return one<Expense>(`select * from expenses where workspace_id = $1 and id = $2`, [wid, expenseId]);
}

export async function getExpenseByRef(wid: string, ref: string) {
  return one<Expense>(`select * from expenses where workspace_id = $1 and upper(ref) = upper($2)`, [wid, ref.trim()]);
}

export async function listExpenses(
  wid: string,
  opts: { status?: Status | "all"; employee?: string; q?: string; limit?: number } = {},
) {
  const where = ["workspace_id = $1"];
  const params: unknown[] = [wid];
  if (opts.status && opts.status !== "all") {
    params.push(opts.status);
    where.push(`status = $${params.length}`);
  }
  if (opts.employee) {
    params.push(`%${opts.employee.toLowerCase()}%`);
    where.push(`(lower(employee_name) like $${params.length} or lower(coalesce(employee_email,'')) like $${params.length})`);
  }
  if (opts.q) {
    params.push(`%${opts.q.toLowerCase()}%`);
    where.push(`(lower(merchant) like $${params.length} or lower(ref) like $${params.length} or lower(employee_name) like $${params.length} or lower(category) like $${params.length})`);
  }
  params.push(Math.min(opts.limit ?? 200, 500));
  return query<Expense>(
    `select * from expenses where ${where.join(" and ")} order by created_at desc limit $${params.length}`,
    params,
  );
}

export async function updateExpense(
  wid: string,
  expenseId: string,
  patch: Partial<ExpenseInput>,
  actor: string,
) {
  const ws = await getWorkspace(wid);
  const cur = await getExpenseById(wid, expenseId);
  if (!ws || !cur) throw new Error("Expense not found");
  const merged: ExpenseInput = { ...cur, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as ExpenseInput;
  const e = clean(merged, ws);
  const changed: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of EDITABLE) {
    const a = JSON.stringify((cur as any)[k] ?? null);
    const b = JSON.stringify((e as any)[k] ?? null);
    if (a !== b) changed[k] = { from: (cur as any)[k], to: (e as any)[k] };
  }
  if (!Object.keys(changed).length) return cur;
  const dups = await findDuplicates(wid, e, expenseId);
  const flags = evaluate(e, ws.policy, { workspaceCurrency: ws.currency, duplicateRefs: dups });
  await query(
    `update expenses set employee_name=$3, employee_email=$4, merchant=$5, merchant_address=$6, tax_id=$7,
       expense_date=$8, currency=$9, subtotal=$10, tax=$11, tip=$12, total=$13, category=$14, payment_method=$15,
       purpose=$16, items=$17, flags=$18, updated_at=now()
     where workspace_id=$1 and id=$2`,
    [
      wid, expenseId, e.employee_name, e.employee_email, e.merchant, e.merchant_address, e.tax_id, e.expense_date,
      e.currency, e.subtotal, e.tax, e.tip, e.total, e.category, e.payment_method, e.purpose,
      JSON.stringify(e.items), JSON.stringify(flags),
    ],
  );
  const summary = Object.fromEntries(
    Object.entries(changed).map(([k, v]) => [k, k === "items" ? { from: "…", to: `${e.items.length} items` } : v]),
  );
  await logEvent(wid, expenseId, actor, "edited", { changed: summary });
  return (await getExpenseById(wid, expenseId))!;
}

export async function decideExpense(
  wid: string,
  expenseId: string,
  status: Status,
  actor: string,
  note?: string | null,
) {
  const cur = await getExpenseById(wid, expenseId);
  if (!cur) throw new Error("Expense not found");
  await query(
    `update expenses set status=$3, decided_by=$4, decided_at=$5, decision_note=$6, updated_at=now()
     where workspace_id=$1 and id=$2`,
    [wid, expenseId, status, status === "pending" ? null : actor, status === "pending" ? null : new Date().toISOString(), note?.trim() || null],
  );
  await logEvent(wid, expenseId, actor, status === "pending" ? "reopened" : status, note ? { note } : {});
  return (await getExpenseById(wid, expenseId))!;
}

export async function deleteExpense(wid: string, expenseId: string) {
  await query(`delete from expenses where workspace_id=$1 and id=$2`, [wid, expenseId]);
}

export async function eventsFor(wid: string, expenseId: string) {
  return query<EventRow>(
    `select * from events where workspace_id=$1 and expense_id=$2 order by created_at asc`,
    [wid, expenseId],
  );
}

export async function recentActivity(wid: string, limit = 8) {
  return query<EventRow & { ref: string | null; merchant: string | null; total: number | null; currency: string | null }>(
    `select ev.*, ex.ref, ex.merchant, ex.total, ex.currency from events ev
     left join expenses ex on ex.id = ev.expense_id
     where ev.workspace_id=$1 order by ev.created_at desc limit $2`,
    [wid, limit],
  );
}

export async function summary(wid: string, month?: string) {
  const m = month && /^\d{4}-\d{2}$/.test(month) ? month : new Date().toISOString().slice(0, 7);
  const byStatus = await query<{ status: string; n: number; amount: number }>(
    `select status, count(*)::int as n, coalesce(sum(total),0)::float as amount
     from expenses where workspace_id=$1 and expense_date like $2 group by status`,
    [wid, m + "%"],
  );
  const byCategory = await query<{ category: string; n: number; amount: number }>(
    `select category, count(*)::int as n, coalesce(sum(total),0)::float as amount
     from expenses where workspace_id=$1 and expense_date like $2 and status <> 'rejected'
     group by category order by amount desc`,
    [wid, m + "%"],
  );
  const byEmployee = await query<{ employee_name: string; n: number; amount: number }>(
    `select employee_name, count(*)::int as n, coalesce(sum(total),0)::float as amount
     from expenses where workspace_id=$1 and expense_date like $2 and status <> 'rejected'
     group by employee_name order by amount desc limit 10`,
    [wid, m + "%"],
  );
  return { month: m, byStatus, byCategory, byEmployee };
}

export async function counts(wid: string) {
  const rows = await query<{ status: string; n: number; amount: number }>(
    `select status, count(*)::int as n, coalesce(sum(total),0)::float as amount from expenses where workspace_id=$1 group by status`,
    [wid],
  );
  const out = { pending: { n: 0, amount: 0 }, approved: { n: 0, amount: 0 }, rejected: { n: 0, amount: 0 } } as Record<
    Status,
    { n: number; amount: number }
  >;
  for (const r of rows) if (r.status in out) out[r.status as Status] = { n: r.n, amount: r.amount };
  return out;
}

export async function updatePolicy(wid: string, policy: Policy, actor: string) {
  await query(`update workspaces set policy=$2 where id=$1`, [wid, JSON.stringify(policy)]);
  await logEvent(wid, null, actor, "policy_updated", {});
}

/** Re-run the policy engine over pending claims (after a policy change). */
export async function recheckPending(wid: string) {
  const ws = await getWorkspace(wid);
  if (!ws) return;
  const pending = await listExpenses(wid, { status: "pending", limit: 500 });
  for (const e of pending) {
    const dups = await findDuplicates(wid, e, e.id);
    const flags = evaluate(e, ws.policy, { workspaceCurrency: ws.currency, duplicateRefs: dups });
    await query(`update expenses set flags=$3 where workspace_id=$1 and id=$2`, [wid, e.id, JSON.stringify(flags)]);
  }
}
