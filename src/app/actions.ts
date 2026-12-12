"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destroySession, login, requireSession, rotateKey, signup } from "@/lib/auth";
import {
  createExpense,
  decideExpense,
  deleteExpense,
  recheckPending,
  updateExpense,
  updatePolicy,
  type ExpenseInput,
} from "@/lib/expenses";
import { CATEGORIES, type LineItem, type Policy, type Status } from "@/lib/types";

export type FormState = { error?: string; ok?: string } | undefined;

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const s = await login(String(fd.get("email") || ""), String(fd.get("password") || ""));
  if (!s) return { error: "That email and password don't match." };
  redirect("/app");
}

export async function signupAction(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") || "");
  const email = String(fd.get("email") || "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid work email." };
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };
  const r = await signup({
    name: String(fd.get("name") || ""),
    email,
    password,
    company: String(fd.get("company") || ""),
    currency: String(fd.get("currency") || "INR"),
  });
  if ("error" in r && r.error) return { error: r.error };
  redirect("/app/connect?welcome=1");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

function parseExpenseForm(fd: FormData): Partial<ExpenseInput> {
  const s = (k: string) => {
    const v = fd.get(k);
    return v === null ? undefined : String(v);
  };
  const n = (k: string) => {
    const v = s(k);
    if (v === undefined) return undefined;
    if (v.trim() === "") return null;
    const x = Number(v.replace(/[^0-9.\-]/g, ""));
    return isFinite(x) ? x : null;
  };
  const desc = fd.getAll("item_description").map(String);
  const qty = fd.getAll("item_quantity").map(String);
  const amt = fd.getAll("item_amount").map(String);
  const items: LineItem[] = desc
    .map((d, i) => ({
      description: d,
      quantity: qty[i] && Number(qty[i]) ? Number(qty[i]) : undefined,
      amount: Number((amt[i] || "0").replace(/[^0-9.\-]/g, "")) || 0,
    }))
    .filter((i) => i.description.trim() || i.amount);
  return {
    employee_name: s("employee_name"),
    employee_email: s("employee_email"),
    merchant: s("merchant"),
    merchant_address: s("merchant_address"),
    tax_id: s("tax_id"),
    expense_date: s("expense_date"),
    currency: s("currency"),
    subtotal: n("subtotal"),
    tax: n("tax"),
    tip: n("tip"),
    total: n("total") ?? undefined,
    category: s("category"),
    payment_method: s("payment_method"),
    purpose: s("purpose"),
    items,
  };
}

export async function saveExpenseAction(_: FormState, fd: FormData): Promise<FormState> {
  const { session, workspace } = await requireSession();
  const expenseId = String(fd.get("id"));
  const ref = String(fd.get("ref"));
  await updateExpense(workspace.id, expenseId, parseExpenseForm(fd), session.name);
  revalidatePath(`/app/e/${ref}`);
  revalidatePath("/app");
  return { ok: "Saved. Policy checks re-ran." };
}

export async function createManualAction(_: FormState, fd: FormData): Promise<FormState> {
  const { session, workspace } = await requireSession();
  const p = parseExpenseForm(fd);
  if (!p.merchant?.trim() || !p.total) return { error: "Merchant and total are required." };
  const e = await createExpense(
    workspace.id,
    {
      ...p,
      employee_name: p.employee_name || session.name,
      merchant: p.merchant!,
      total: p.total!,
      expense_date: p.expense_date || new Date().toISOString().slice(0, 10),
      category: p.category || "Other",
    } as ExpenseInput,
    session.name,
    "manual",
  );
  redirect(`/app/e/${e.ref}`);
}

export async function decideAction(fd: FormData) {
  const { session, workspace } = await requireSession();
  const status = String(fd.get("status")) as Status;
  if (!["approved", "rejected", "pending"].includes(status)) return;
  await decideExpense(workspace.id, String(fd.get("id")), status, session.name, String(fd.get("note") || "") || null);
  revalidatePath(`/app/e/${fd.get("ref")}`);
  revalidatePath("/app");
}

export async function deleteAction(fd: FormData) {
  const { workspace } = await requireSession();
  await deleteExpense(workspace.id, String(fd.get("id")));
  revalidatePath("/app");
  redirect("/app");
}

export async function savePolicyAction(_: FormState, fd: FormData): Promise<FormState> {
  const { session, workspace } = await requireSession();
  const num = (k: string, d: number) => {
    const x = Number(String(fd.get(k) ?? "").replace(/[^0-9.]/g, ""));
    return isFinite(x) && String(fd.get(k) ?? "").trim() !== "" ? x : d;
  };
  const limits: Record<string, number> = {};
  for (const c of CATEGORIES) limits[c] = num(`limit_${c}`, workspace.policy.categoryLimits[c] ?? 0);
  const policy: Policy = {
    categoryLimits: limits,
    taxIdRequiredOver: num("taxIdRequiredOver", workspace.policy.taxIdRequiredOver),
    flagWeekends: fd.get("flagWeekends") === "on",
    maxAgeDays: num("maxAgeDays", workspace.policy.maxAgeDays),
    autoApproveUnder: num("autoApproveUnder", workspace.policy.autoApproveUnder),
  };
  await updatePolicy(workspace.id, policy, session.name);
  await recheckPending(workspace.id);
  revalidatePath("/app", "layout");
  return { ok: "Policy saved. Pending claims were re-checked." };
}

export async function rotateKeyAction() {
  const { workspace } = await requireSession();
  await rotateKey(workspace.id);
  revalidatePath("/app/connect");
}
