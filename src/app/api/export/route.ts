import { getSession } from "@/lib/auth";
import { listExpenses } from "@/lib/expenses";

export const dynamic = "force-dynamic";

const COLS = [
  "ref", "status", "expense_date", "employee_name", "employee_email", "merchant", "tax_id", "category",
  "currency", "subtotal", "tax", "tip", "total", "payment_method", "purpose", "flags", "decided_by", "decision_note", "source",
] as const;

function cell(v: unknown) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new Response("Sign in first", { status: 401 });
  const status = new URL(req.url).searchParams.get("status") as any;
  const rows = await listExpenses(s.wid, { status: status || "all", limit: 500 });
  const lines = [COLS.join(",")];
  for (const e of rows) {
    lines.push(
      COLS.map((c) => (c === "flags" ? cell(e.flags.map((f) => f.code).join(" ")) : cell((e as any)[c]))).join(","),
    );
  }
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="slip-claims-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
