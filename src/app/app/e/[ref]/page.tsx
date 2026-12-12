import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptSlip } from "@/components/ReceiptSlip";
import { requireSession } from "@/lib/auth";
import { eventsFor, getExpenseByRef } from "@/lib/expenses";
import { money, stamp } from "@/lib/format";
import { DecisionPanel } from "./DecisionPanel";
import { ExpenseForm } from "../../ExpenseForm";

export const dynamic = "force-dynamic";

const ACTION_TEXT: Record<string, string> = {
  filed_via_claude: "filed this from Claude",
  created: "entered this by hand",
  flagged: "raised flags",
  approved: "approved",
  rejected: "rejected",
  reopened: "reopened",
  edited: "edited",
};

export default async function ClaimPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const { workspace } = await requireSession();
  const e = await getExpenseByRef(workspace.id, decodeURIComponent(ref));
  if (!e) notFound();
  const events = await eventsFor(workspace.id, e.id);
  const justDecided = !!e.decided_at && Date.now() - new Date(e.decided_at).getTime() < 8000;

  return (
    <div>
      <Link href="/app" className="text-sm text-ink-soft hover:text-ink">← All claims</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">{e.ref} · {e.source === "claude" ? "filed via Claude" : "entered by hand"}</div>
          <h1 className="font-display text-4xl font-semibold">
            {e.merchant} <span className="text-ink-soft">·</span> <span className="tabular">{money(e.total, e.currency)}</span>
          </h1>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[400px_1fr]">
        <div className="lg:sticky lg:top-24">
          <ReceiptSlip e={e} workspace={workspace.name} animateStamp={justDecided} />
        </div>

        <div className="space-y-8">
          {/* Policy check */}
          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Policy check</h2>
              <span className="label">deterministic rules, no AI</span>
            </div>
            {e.flags.length ? (
              <ul className="mt-4 space-y-2">
                {e.flags.map((f) => (
                  <li key={f.code} className="flex items-start gap-3 text-[15px]">
                    <span
                      className={`mt-0.5 shrink-0 rounded px-1.5 py-px font-mono text-[10px] font-bold ${
                        f.severity === "block" ? "bg-stamp text-white" : "bg-marker text-ink"
                      }`}
                    >
                      {f.severity === "block" ? "STOP" : "CHECK"}
                    </span>
                    <span>{f.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[15px]">
                <span className="font-semibold text-ledger">✓ Clean.</span> Within limits, no duplicates, dates and totals add up.
              </p>
            )}
          </section>

          <DecisionPanel id={e.id} refId={e.ref} status={e.status} note={e.decision_note} decidedBy={e.decided_by} />

          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Details</h2>
              <span className="label">edit anything Claude got wrong</span>
            </div>
            <ExpenseForm expense={e} mode="edit" key={String(e.updated_at)} />
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">Paper trail</h2>
            <ol className="mt-3 space-y-3 border-l-2 border-ink/20 pl-5">
              {events.map((ev) => (
                <li key={ev.id} className="relative text-sm">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-ink bg-paper" />
                  <span className="font-mono text-xs text-ink-soft">{stamp(ev.created_at)}</span>{" "}
                  <span className="font-semibold">{ev.actor}</span> {ACTION_TEXT[ev.action] ?? ev.action}
                  {ev.action === "edited" && ev.detail && "changed" in ev.detail && (
                    <span className="text-ink-soft">
                      {": "}
                      {Object.entries(ev.detail.changed as Record<string, { from: unknown; to: unknown }>)
                        .map(([k, v]) => (k === "items" ? "line items" : `${k.replace(/_/g, " ")} ${fmtVal(v.from)} → ${fmtVal(v.to)}`))
                        .join("; ")}
                    </span>
                  )}
                  {ev.action === "flagged" && Array.isArray((ev.detail as any)?.codes) && (
                    <span className="text-ink-soft">: {(ev.detail as any).codes.join(", ").replace(/_/g, " ").toLowerCase()}</span>
                  )}
                  {(ev.detail as any)?.note && <span className="text-ink-soft">: “{(ev.detail as any).note}”</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

function fmtVal(v: unknown) {
  if (v === null || v === undefined || v === "") return "∅";
  return String(v);
}
