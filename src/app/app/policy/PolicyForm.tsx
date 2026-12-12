"use client";
import { useActionState } from "react";
import { savePolicyAction } from "@/app/actions";
import { CATEGORIES, type Policy } from "@/lib/types";

export function PolicyForm({ policy, currency }: { policy: Policy; currency: string }) {
  const [state, action, pending] = useActionState(savePolicyAction, undefined);
  return (
    <form action={action} className="mt-8 space-y-8">
      <section className="card p-6">
        <h2 className="font-display text-xl font-semibold">Limit per claim</h2>
        <div className="ledger mt-4 overflow-hidden rounded-lg border-[1.5px] border-ink/70">
          {CATEGORIES.map((c) => (
            <label key={c} className="flex items-center justify-between px-4 py-2">
              <span className="font-medium">{c}</span>
              <span className="flex items-center gap-2 font-mono text-sm">
                <span className="text-ink-soft">{currency}</span>
                <input
                  name={`limit_${c}`}
                  defaultValue={policy.categoryLimits[c] ?? 0}
                  inputMode="decimal"
                  className="field !w-28 text-right"
                />
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="card grid gap-6 p-6 sm:grid-cols-2">
        <label className="block">
          <span className="label">Require merchant tax ID above ({currency})</span>
          <input name="taxIdRequiredOver" defaultValue={policy.taxIdRequiredOver} className="field font-mono" />
        </label>
        <label className="block">
          <span className="label">Submit within (days)</span>
          <input name="maxAgeDays" defaultValue={policy.maxAgeDays} className="field font-mono" />
        </label>
        <label className="block">
          <span className="label">Auto-approve clean claims up to ({currency}, 0 = off)</span>
          <input name="autoApproveUnder" defaultValue={policy.autoApproveUnder} className="field font-mono" />
        </label>
        <label className="flex items-center gap-3 pt-4">
          <input type="checkbox" name="flagWeekends" defaultChecked={policy.flagWeekends} className="h-5 w-5 accent-[var(--color-ink)]" />
          <span>Flag weekend spend (outside travel and lodging)</span>
        </label>
      </section>

      <section className="rounded-xl border-[1.5px] border-dashed border-ink/40 p-5 text-sm text-ink-2">
        <div className="font-display text-lg font-semibold">Always on</div>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Duplicate detection: same merchant, date and amount as another open claim.</li>
          <li>Arithmetic check: line items, subtotal, tax and tip must add up to the total. Catches misread receipts.</li>
          <li>Future-dated receipts and zero totals are blocked.</li>
        </ul>
      </section>

      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn btn-ink">{pending ? "Saving…" : "Save policy"}</button>
        {state?.ok && <span className="marker text-sm">{state.ok}</span>}
      </div>
    </form>
  );
}
