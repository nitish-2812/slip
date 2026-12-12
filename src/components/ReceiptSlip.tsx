import { money, moneyPlain, prettyDate, stamp } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { Stamp } from "./Stamp";

/** Renders a claim as a thermal receipt, reconstructed from what Claude read. */
export function ReceiptSlip({ e, workspace, animateStamp = false }: { e: Expense; workspace: string; animateStamp?: boolean }) {
  const itemsTotal = e.items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  return (
    <div className="slip-shadow">
      <div className="slip relative px-7 font-mono text-[13px] leading-relaxed text-ink-2">
        <div className="text-center">
          <div className="text-[10px] tracking-[0.3em] text-ink-soft">{workspace.toUpperCase()} · EXPENSE SLIP</div>
          <div className="mt-2 font-display text-2xl font-semibold text-ink normal-case">{e.merchant}</div>
          {e.merchant_address && <div className="text-xs text-ink-soft">{e.merchant_address}</div>}
          {e.tax_id && <div className="text-xs text-ink-soft">GSTIN {e.tax_id}</div>}
        </div>

        <div className="dash my-4" />
        <div className="flex justify-between text-xs">
          <span>{e.ref}</span>
          <span>{prettyDate(e.expense_date)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span>{e.category.toUpperCase()}</span>
          <span>{e.currency}</span>
        </div>
        <div className="dash my-4" />

        {e.items.length ? (
          <div className="space-y-1">
            {e.items.map((i, k) => (
              <div key={k} className="flex items-end">
                <span className="max-w-[60%] truncate">
                  {i.quantity && i.quantity !== 1 ? `${i.quantity} × ` : ""}
                  {i.description || "Item"}
                </span>
                <span className="dots" />
                <span className="tabular">{moneyPlain(i.amount)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-xs text-ink-soft">No line items captured</div>
        )}

        <div className="dash my-4" />
        <div className="space-y-0.5 text-xs">
          <Row k="Subtotal" v={moneyPlain(e.subtotal ?? (e.items.length ? itemsTotal : null))} />
          {e.tax != null && <Row k="Tax (GST)" v={moneyPlain(e.tax)} />}
          {e.tip != null && e.tip > 0 && <Row k="Tip" v={moneyPlain(e.tip)} />}
        </div>
        <div className="mt-2 flex items-end text-lg font-bold text-ink">
          <span>TOTAL</span>
          <span className="dots" />
          <span className="tabular">{money(e.total, e.currency)}</span>
        </div>
        <div className="dash my-4" />

        <div className="space-y-0.5 text-xs">
          <Row k="Claimed by" v={e.employee_name} />
          {e.payment_method && <Row k="Paid with" v={e.payment_method} />}
          {e.purpose && (
            <div className="pt-1">
              <span className="text-ink-soft">Purpose: </span>
              {e.purpose}
            </div>
          )}
        </div>

        <div className="mt-5 text-center text-[10px] tracking-[0.25em] text-ink-soft">
          {e.source === "claude" ? "✦ READ BY YOUR CLAUDE · FILED IN SLIP ✦" : "✦ ENTERED BY HAND ✦"}
        </div>
        <div className="mt-2 flex justify-center">
          <Barcode seed={e.ref} />
        </div>

        {e.status !== "pending" && (
          <Stamp
            status={e.status}
            by={e.decided_by}
            at={stamp(e.decided_at)}
            animate={animateStamp}
            key={e.status + String(e.decided_at)}
          />
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-end">
      <span className="text-ink-soft">{k}</span>
      <span className="dots" />
      <span className="tabular">{v}</span>
    </div>
  );
}

function Barcode({ seed }: { seed: string }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < 46; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    bars.push(1 + (h % 3));
  }
  let x = 0;
  return (
    <svg width="190" height="34" viewBox="0 0 190 34" aria-hidden>
      {bars.map((w, i) => {
        const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={34} fill="#1b1a17" /> : null;
        x += w + 1;
        return r;
      })}
    </svg>
  );
}
