import Link from "next/link";
import { AutoRefresh } from "@/components/bits";
import { StatusChip } from "@/components/Stamp";
import { requireSession } from "@/lib/auth";
import { counts, listExpenses, recentActivity } from "@/lib/expenses";
import { ago, money, prettyDate } from "@/lib/format";
import type { Status } from "@/lib/types";

export const dynamic = "force-dynamic";

const TABS: { key: Status | "all" | "flagged"; label: string }[] = [
  { key: "pending", label: "To review" },
  { key: "flagged", label: "Flagged" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

const ACTION_TEXT: Record<string, string> = {
  filed_via_claude: "filed via Claude",
  created: "entered by hand",
  flagged: "flagged",
  approved: "approved",
  rejected: "rejected",
  reopened: "reopened",
  edited: "edited",
  policy_updated: "updated the policy",
};

export default async function Inbox({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const { workspace } = await requireSession();
  const tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "pending") as (typeof TABS)[number]["key"];
  const all = await listExpenses(workspace.id, {
    status: tab === "flagged" ? "pending" : tab,
    q: sp.q,
    limit: 300,
  });
  const rows = tab === "flagged" ? all.filter((e) => e.flags.length) : all;
  const c = await counts(workspace.id);
  const activity = await recentActivity(workspace.id, 9);
  const flaggedPending = (await listExpenses(workspace.id, { status: "pending", limit: 500 })).filter((e) => e.flags.length).length;
  const cur = workspace.currency;

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_300px]">
      <AutoRefresh />
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="label">The ledger</div>
            <h1 className="font-display text-4xl font-semibold">Expense claims</h1>
          </div>
          <div className="flex gap-2">
            <a href="/api/export" className="btn btn-paper !py-2 !text-[13px]">Export CSV ↓</a>
            <Link href="/app/new" className="btn btn-ink !py-2 !text-[13px]">+ Add by hand</Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Waiting on you" value={String(c.pending.n)} sub={money(c.pending.amount, cur)} tone="ink" />
          <Stat label="Need a closer look" value={String(flaggedPending)} sub="policy flags" tone="stamp" />
          <Stat label="Approved" value={String(c.approved.n)} sub={money(c.approved.amount, cur)} tone="ledger" />
          <Stat label="Rejected" value={String(c.rejected.n)} sub={money(c.rejected.amount, cur)} tone="soft" />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={`/app?tab=${t.key}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
                className={`rounded-full border-[1.5px] px-3 py-1 text-sm font-medium ${
                  tab === t.key ? "border-ink bg-ink text-paper" : "border-transparent hover:border-ink/30"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </div>
          <form className="flex items-center gap-2">
            <input type="hidden" name="tab" value={tab} />
            <input name="q" defaultValue={sp.q} placeholder="Search merchant, person, SLP-…" className="field !w-64 !py-1 text-sm" />
          </form>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border-[1.5px] border-ink bg-slip">
          <div className="grid grid-cols-[92px_1fr_120px_130px_110px] gap-3 border-b-[1.5px] border-ink bg-paper-2 px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-soft max-md:hidden">
            <span>Ref</span>
            <span>Merchant · claimant</span>
            <span>Date</span>
            <span className="text-right">Amount</span>
            <span className="text-right">Status</span>
          </div>
          {rows.length === 0 ? (
            <Empty tab={tab} />
          ) : (
            <div className="ledger">
              {rows.map((e) => {
                const fresh = Date.now() - new Date(e.created_at).getTime() < 90_000;
                return (
                  <Link
                    key={e.id}
                    href={`/app/e/${e.ref}`}
                    className={`grid grid-cols-[92px_1fr_120px_130px_110px] items-center gap-3 px-4 py-3 transition hover:!bg-marker/40 max-md:grid-cols-[1fr_auto] ${fresh ? "animate-drop-in" : ""}`}
                  >
                    <span className="font-mono text-xs text-ink-soft max-md:hidden">{e.ref}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{e.merchant}</span>
                        {e.source === "claude" && (
                          <span className="shrink-0 rounded bg-carbon-tint px-1.5 py-px font-mono text-[9.5px] font-bold tracking-wider text-carbon">
                            ✦ CLAUDE
                          </span>
                        )}
                        {fresh && <span className="shrink-0 font-mono text-[10px] font-bold text-stamp">NEW</span>}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
                        {e.employee_name} · {e.category}
                        {e.flags.map((f) => (
                          <span
                            key={f.code}
                            title={f.message}
                            className={`rounded px-1 font-mono text-[9.5px] font-bold ${
                              f.severity === "block" ? "bg-stamp/15 text-stamp" : "bg-marker/70 text-ink"
                            }`}
                          >
                            {f.code.replace(/_/g, " ")}
                          </span>
                        ))}
                      </span>
                    </span>
                    <span className="text-sm text-ink-2 max-md:hidden">{prettyDate(e.expense_date)}</span>
                    <span className="tabular text-right font-mono text-[15px] font-semibold">{money(e.total, e.currency)}</span>
                    <span className="text-right max-md:col-span-2 max-md:text-left">
                      <StatusChip status={e.status} />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside className="space-y-6">
        <div className="card p-5">
          <div className="flex items-center gap-2">
            <span className="live-dot" />
            <span className="label !text-ink">Live wire</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">Claims land here the moment someone files them from Claude.</p>
          <ol className="mt-4 space-y-3">
            {activity.map((a) => (
              <li key={a.id} className="border-l-2 border-rule pl-3 text-[13px] leading-snug">
                <span className="font-semibold">{a.actor}</span> {ACTION_TEXT[a.action] ?? a.action}
                {a.ref && (
                  <>
                    {" "}
                    <Link href={`/app/e/${a.ref}`} className="font-mono text-xs underline decoration-dotted">
                      {a.ref}
                    </Link>
                  </>
                )}
                {a.merchant && (
                  <span className="text-ink-soft">
                    {" "}
                    · {a.merchant} {a.total != null && money(a.total, a.currency || cur)}
                  </span>
                )}
                <div className="font-mono text-[10.5px] text-ink-soft">{ago(a.created_at)}</div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border-[1.5px] border-dashed border-ink/40 p-5 text-sm">
          <div className="font-display text-lg font-semibold">Try it from Claude</div>
          <p className="mt-1 text-ink-soft">Drop a receipt photo into Claude and say:</p>
          <p className="mt-2 rounded-lg bg-carbon-tint p-3 font-mono text-[12.5px] text-carbon">
            “File this receipt in Slip. It was a client lunch with Acme, I'm Arjun Mehta.”
          </p>
          <Link href="/app/connect" className="mt-3 inline-block font-semibold underline">
            Connect Claude →
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: "ink" | "stamp" | "ledger" | "soft" }) {
  const color = { ink: "text-ink", stamp: "text-stamp", ledger: "text-ledger", soft: "text-ink-soft" }[tone];
  return (
    <div className="rounded-xl border-[1.5px] border-ink bg-slip px-4 py-3">
      <div className="label">{label}</div>
      <div className={`font-display text-4xl font-semibold ${color}`}>{value}</div>
      <div className="tabular font-mono text-xs text-ink-soft">{sub}</div>
    </div>
  );
}

function Empty({ tab }: { tab: string }) {
  return (
    <div className="px-6 py-16 text-center">
      <div className="font-display text-2xl font-semibold">{tab === "pending" ? "All caught up." : "Nothing here yet."}</div>
      <p className="mt-1 text-sm text-ink-soft">
        {tab === "pending" ? "Every claim has been decided. Go have a coffee (and file the receipt)." : "Claims filed from Claude will show up here."}
      </p>
    </div>
  );
}
