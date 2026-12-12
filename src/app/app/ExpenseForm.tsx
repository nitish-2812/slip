"use client";
import { useActionState, useState } from "react";
import { createManualAction, saveExpenseAction } from "@/app/actions";
import { CATEGORIES, type Expense, type LineItem } from "@/lib/types";

export function ExpenseForm({ expense, mode }: { expense?: Expense; mode: "edit" | "new" }) {
  const [state, action, pending] = useActionState(mode === "edit" ? saveExpenseAction : createManualAction, undefined);
  const [items, setItems] = useState<LineItem[]>(expense?.items?.length ? expense.items : [{ description: "", amount: 0 }]);
  const e = expense;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="mt-5">
      {e && <input type="hidden" name="id" value={e.id} />}
      {e && <input type="hidden" name="ref" value={e.ref} />}

      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <F label="Merchant" name="merchant" v={e?.merchant} required />
        <F label="Category" name="category">
          <select name="category" defaultValue={e?.category ?? "Meals"} className="field">
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </F>
        <F label="Claimed by" name="employee_name" v={e?.employee_name} required={mode === "edit"} />
        <F label="Employee email" name="employee_email" v={e?.employee_email} type="email" />
        <F label="Receipt date" name="expense_date" v={e?.expense_date ?? today} type="date" required />
        <F label="Currency" name="currency" v={e?.currency ?? "INR"} />
        <F label="Merchant GSTIN / tax ID" name="tax_id" v={e?.tax_id} />
        <F label="Merchant address" name="merchant_address" v={e?.merchant_address} />
        <F label="Paid with" name="payment_method" v={e?.payment_method} />
        <F label="Business purpose" name="purpose" v={e?.purpose} />
      </div>

      <div className="mt-8">
        <div className="label">Line items</div>
        <div className="mt-2 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_70px_120px_28px] items-center gap-3">
              <input
                name="item_description"
                className="field"
                placeholder="Item"
                value={it.description}
                onChange={(ev) => setItems(items.map((x, k) => (k === i ? { ...x, description: ev.target.value } : x)))}
              />
              <input
                name="item_quantity"
                className="field text-right font-mono"
                placeholder="Qty"
                value={it.quantity ?? ""}
                onChange={(ev) => setItems(items.map((x, k) => (k === i ? { ...x, quantity: Number(ev.target.value) || undefined } : x)))}
              />
              <input
                name="item_amount"
                className="field text-right font-mono"
                placeholder="0.00"
                value={it.amount === 0 && !it.description ? "" : it.amount}
                onChange={(ev) => setItems(items.map((x, k) => (k === i ? { ...x, amount: ev.target.value as unknown as number } : x)))}
              />
              <button
                type="button"
                aria-label="Remove item"
                className="text-lg text-ink-soft hover:text-stamp"
                onClick={() => setItems(items.filter((_, k) => k !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems([...items, { description: "", amount: 0 }])}
          className="mt-2 text-sm font-semibold underline decoration-dotted"
        >
          + Add line
        </button>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        <F label="Subtotal" name="subtotal" v={e?.subtotal} mono />
        <F label="Tax" name="tax" v={e?.tax} mono />
        <F label="Tip" name="tip" v={e?.tip} mono />
        <F label="Total" name="total" v={e?.total} mono required />
      </div>

      <div className="mt-8 flex items-center gap-4">
        <button disabled={pending} className="btn btn-ink">
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "File claim"}
        </button>
        {state?.ok && <span className="marker text-sm">{state.ok}</span>}
        {state?.error && <span className="text-sm font-semibold text-stamp">{state.error}</span>}
      </div>
    </form>
  );
}

function F({
  label,
  name,
  v,
  type = "text",
  required,
  mono,
  children,
}: {
  label: string;
  name: string;
  v?: string | number | null;
  type?: string;
  required?: boolean;
  mono?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children ?? (
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={v ?? ""}
          className={`field ${mono ? "text-right font-mono tabular" : ""}`}
        />
      )}
    </label>
  );
}
