import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ReceiptSlip } from "@/components/ReceiptSlip";
import { getSession } from "@/lib/auth";
import type { Expense } from "@/lib/types";

const sample: Expense = {
  id: "x", workspace_id: "x", ref: "SLP-0042", employee_name: "Arjun Mehta", employee_email: null,
  merchant: "Toit Brewpub", merchant_address: "Indiranagar, Bengaluru", tax_id: "29AABCT1332L1ZV",
  expense_date: "2026-12-11", currency: "INR", subtotal: 1840, tax: 92, tip: null, total: 1932,
  category: "Meals", payment_method: "Corporate card •• 4421", purpose: "Lunch with Acme procurement",
  items: [
    { description: "Veg thali", quantity: 2, amount: 960 },
    { description: "Paneer tikka", quantity: 1, amount: 420 },
    { description: "Fresh lime soda", quantity: 4, amount: 460 },
  ],
  flags: [], status: "approved", source: "claude", decision_note: null, decided_by: "Priya · Finance",
  decided_at: "2026-12-11T10:42:00Z", created_at: "2026-12-11T10:40:00Z", updated_at: "2026-12-11T10:42:00Z",
};

export default async function Landing() {
  const session = await getSession();
  return (
    <main className="overflow-x-clip">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <a href="#how" className="hidden rounded-full px-3 py-1.5 hover:bg-paper-2 sm:inline">How it works</a>
          <a href="#pricing" className="hidden rounded-full px-3 py-1.5 hover:bg-paper-2 sm:inline">Pricing</a>
          {session ? (
            <Link href="/app" className="btn btn-ink !py-2">Open Slip →</Link>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-3 py-1.5 font-semibold hover:bg-paper-2">Sign in</Link>
              <Link href="/signup" className="btn btn-ink !py-2">Start free</Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-slip px-3 py-1 text-xs font-semibold">
            <span className="text-carbon">✦</span> Works inside the Claude your team already pays for
          </div>
          <h1 className="font-display mt-6 text-[clamp(44px,6.6vw,92px)] font-semibold leading-[0.95]">
            Receipts in.
            <br />
            Approvals out.
            <br />
            <span className="relative inline-block">
              No typing.
              <svg className="absolute -bottom-3 left-0 w-full" viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden>
                <path d="M2 12 C 60 2, 120 18, 180 8 S 270 6, 298 10" stroke="#c2362b" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-ink-2">
            Your people drop a receipt photo into Claude. Claude reads it. <b>Slip</b> checks it against your expense policy, puts it in
            front of the right manager and keeps a clean, exportable ledger for finance. All after the chat window closes.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-ink">Set up your company, free</Link>
            <Link href="/login" className="btn btn-paper">See the live demo →</Link>
          </div>
          <p className="mt-4 font-mono text-xs text-ink-soft">No AI keys inside. No AI bills passed on to you. Ever.</p>
        </div>

        <div className="relative mx-auto w-full max-w-[460px]">
          {/* chat bubble */}
          <div className="relative z-10 -mb-4 ml-auto w-[88%] rotate-[1.5deg] rounded-2xl border-[1.5px] border-ink bg-white p-4 shadow-[4px_4px_0_var(--color-ink)]">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-carbon text-[10px] text-white">✦</span> In your Claude
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="grid h-12 w-10 shrink-0 place-items-center rounded border border-ink/30 bg-paper text-lg">🧾</div>
              <p className="text-[15px]">“File this in Slip. Lunch with Acme, I’m Arjun.”</p>
            </div>
            <div className="mt-3 rounded-lg bg-carbon-tint px-3 py-2 font-mono text-[11.5px] text-carbon">
              → slip · submit_expense ✓ SLP-0042 filed, within policy
            </div>
          </div>
          <div className="relative -rotate-[2deg] px-6">
            <ReceiptSlip e={sample} workspace="Northwind Labs" animateStamp />
          </div>
        </div>
      </section>

      {/* Split */}
      <section className="border-y-[1.5px] border-ink bg-ink text-paper">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-2">
          <div>
            <div className="font-mono text-xs tracking-[0.2em] text-paper/60">YOUR CLAUDE DOES</div>
            <h2 className="font-display mt-3 text-4xl font-semibold">The reading.</h2>
            <p className="mt-3 max-w-md text-paper/80">
              Crumpled bills, hotel folios, GST invoices, foreign receipts. Claude reads the merchant, items, tax and total, and asks
              the employee what it was for. Paid for by the Claude plan they already have.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs tracking-[0.2em] text-paper/60">SLIP DOES</div>
            <h2 className="font-display mt-3 text-4xl font-semibold">Everything after.</h2>
            <p className="mt-3 max-w-md text-paper/80">
              Policy checks, duplicate catching, manager approvals, a paper trail for audit and a CSV your accountant will actually
              like. Live, shared, and still there tomorrow.
            </p>
          </div>
        </div>
      </section>

      {/* How */}
      <section id="how" className="mx-auto max-w-7xl px-6 py-20">
        <div className="label">How it works</div>
        <h2 className="font-display text-5xl font-semibold">Four steps. One of them is yours.</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-4">
          {[
            { t: "Snap", d: "An employee drops the receipt photo into Claude and says “file this in Slip”." },
            { t: "Read", d: "Claude reads every line and files it through Slip’s connector. No forms." },
            { t: "Check", d: "Slip runs your policy: limits, duplicates, weekends, GSTIN, and does the receipt even add up." },
            { t: "Stamp", d: "The manager fixes anything off, then approves in one click. Small clean claims approve themselves." },
          ].map((s, i) => (
            <li key={s.t} className={`rounded-2xl border-[1.5px] border-ink p-6 ${i === 3 ? "bg-marker" : "bg-slip"}`}>
              <div className="font-mono text-xs text-ink-soft">0{i + 1}</div>
              <div className="font-display mt-2 text-3xl font-semibold">{s.t}</div>
              <p className="mt-2 text-[15px] text-ink-2">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Why not just Claude */}
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="card grid gap-10 p-8 md:grid-cols-[1fr_1.4fr] md:p-12">
          <div>
            <div className="label">The obvious question</div>
            <h2 className="font-display text-4xl font-semibold">“Why not just ask Claude?”</h2>
            <p className="mt-3 text-ink-soft">Claude is brilliant at reading a receipt. It just forgets it the moment the chat ends.</p>
          </div>
          <ul className="grid gap-5 sm:grid-cols-2">
            {[
              ["It remembers", "Every claim, every edit and every decision, with a paper trail for audit."],
              ["It’s shared", "The employee files in their Claude; the manager approves in Slip; finance exports."],
              ["It enforces", "Your limits and rules, applied the same way every time, no matter who asks."],
              ["It catches", "Duplicates across people and months, which a single chat can never see."],
            ].map(([t, d]) => (
              <li key={t}>
                <div className="font-display text-xl font-semibold">
                  <span className="text-stamp">✓</span> {t}
                </div>
                <p className="mt-1 text-[15px] text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-6 pb-24">
        <div className="label">Pricing</div>
        <h2 className="font-display text-5xl font-semibold">Cheap, because we don’t pay for AI.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            { n: "Starter", p: "₹0", s: "up to 3 people", f: ["Unlimited claims", "Policy checks", "CSV export"] },
            { n: "Team", p: "₹199", s: "per person / month", f: ["Everything in Starter", "Auto-approve rules", "Audit trail & reopen"], hot: true },
            { n: "Finance", p: "Talk to us", s: "100+ people", f: ["Tally & Zoho exports", "Multi-level approvals", "Card feed matching"] },
          ].map((t) => (
            <div key={t.n} className={`rounded-2xl border-[1.5px] border-ink p-7 ${t.hot ? "bg-ink text-paper shadow-[6px_6px_0_var(--color-stamp)]" : "bg-slip"}`}>
              <div className="font-mono text-xs tracking-[0.2em] opacity-70">{t.n.toUpperCase()}</div>
              <div className="font-display mt-3 text-5xl font-semibold">{t.p}</div>
              <div className="text-sm opacity-70">{t.s}</div>
              <ul className="mt-6 space-y-2 text-[15px]">
                {t.f.map((x) => (
                  <li key={x}>✓ {x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t-[1.5px] border-ink">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm">
          <Logo />
          <span className="font-mono text-xs text-ink-soft">Slip runs no AI models. Claude does the thinking; Slip keeps the books.</span>
        </div>
      </footer>
    </main>
  );
}
