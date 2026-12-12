// Deterministic policy engine. No AI: every flag is a plain, explainable rule.
import type { Flag, Policy } from "./types";

export type RuleInput = {
  merchant: string;
  expense_date: string; // YYYY-MM-DD
  currency: string;
  subtotal: number | null;
  tax: number | null;
  tip: number | null;
  total: number;
  category: string;
  tax_id: string | null;
  items: { amount: number; quantity?: number }[];
};

export type Context = {
  workspaceCurrency: string;
  /** Other non-rejected claims with the same merchant, date and total. */
  duplicateRefs: string[];
  today?: Date;
};

const money = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 2 }).format(n);

export function evaluate(e: RuleInput, policy: Policy, ctx: Context): Flag[] {
  const flags: Flag[] = [];
  const today = ctx.today ?? new Date();
  const sameCurrency = e.currency.toUpperCase() === ctx.workspaceCurrency.toUpperCase();

  // 1. Category limit
  const limit = policy.categoryLimits[e.category];
  if (sameCurrency && typeof limit === "number" && limit > 0 && e.total > limit) {
    flags.push({
      code: "OVER_LIMIT",
      severity: "block",
      message: `${money(e.total, e.currency)} is over the ${e.category} limit of ${money(limit, e.currency)}.`,
    });
  }
  if (!sameCurrency) {
    flags.push({
      code: "FOREIGN_CURRENCY",
      severity: "warn",
      message: `Paid in ${e.currency}; limits are in ${ctx.workspaceCurrency}. Check the conversion.`,
    });
  }

  // 2. Duplicate claim
  if (ctx.duplicateRefs.length) {
    flags.push({
      code: "DUPLICATE",
      severity: "block",
      message: `Looks like a duplicate of ${ctx.duplicateRefs.join(", ")} (same merchant, date and amount).`,
    });
  }

  // 3. Dates
  const d = new Date(e.expense_date + "T00:00:00Z");
  if (!isNaN(d.getTime())) {
    const ageDays = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
    if (ageDays < -1) {
      flags.push({ code: "FUTURE_DATE", severity: "block", message: "The receipt date is in the future." });
    } else if (policy.maxAgeDays > 0 && ageDays > policy.maxAgeDays) {
      flags.push({
        code: "STALE",
        severity: "warn",
        message: `Submitted ${ageDays} days after purchase (policy: ${policy.maxAgeDays} days).`,
      });
    }
    const dow = d.getUTCDay();
    if (policy.flagWeekends && (dow === 0 || dow === 6) && !["Travel", "Lodging"].includes(e.category)) {
      flags.push({ code: "WEEKEND", severity: "warn", message: "Weekend spend outside of travel." });
    }
  } else {
    flags.push({ code: "BAD_DATE", severity: "block", message: "The receipt date could not be read." });
  }

  // 4. Tax ID for larger claims
  if (sameCurrency && policy.taxIdRequiredOver > 0 && e.total > policy.taxIdRequiredOver && !e.tax_id?.trim()) {
    flags.push({
      code: "MISSING_TAX_ID",
      severity: "warn",
      message: `Claims over ${money(policy.taxIdRequiredOver, e.currency)} need the merchant's GSTIN / tax ID.`,
    });
  }

  // 5. Arithmetic check: catches misread receipts deterministically
  const round = (n: number) => Math.round(n * 100) / 100;
  if (e.items.length) {
    const itemsSum = round(e.items.reduce((s, i) => s + (Number(i.amount) || 0), 0));
    const base = e.subtotal ?? round(e.total - (e.tax ?? 0) - (e.tip ?? 0));
    if (Math.abs(itemsSum - base) > 1) {
      flags.push({
        code: "MATH_MISMATCH",
        severity: "warn",
        message: `Line items add up to ${money(itemsSum, e.currency)} but the subtotal is ${money(base, e.currency)}.`,
      });
    }
  }
  if (e.subtotal != null) {
    const expected = round(e.subtotal + (e.tax ?? 0) + (e.tip ?? 0));
    if (Math.abs(expected - e.total) > 1) {
      flags.push({
        code: "TOTAL_MISMATCH",
        severity: "warn",
        message: `Subtotal + tax + tip = ${money(expected, e.currency)}, but the total says ${money(e.total, e.currency)}.`,
      });
    }
  }

  if (e.total <= 0) {
    flags.push({ code: "ZERO_TOTAL", severity: "block", message: "The total must be more than zero." });
  }

  return flags;
}

export function canAutoApprove(total: number, flags: Flag[], policy: Policy) {
  return policy.autoApproveUnder > 0 && flags.length === 0 && total <= policy.autoApproveUnder;
}
