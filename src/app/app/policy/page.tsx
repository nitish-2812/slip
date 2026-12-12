import { requireSession } from "@/lib/auth";
import { PolicyForm } from "./PolicyForm";

export const dynamic = "force-dynamic";

export default async function PolicyPage() {
  const { workspace } = await requireSession();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="label">The rulebook</div>
      <h1 className="font-display text-4xl font-semibold">Expense policy</h1>
      <p className="mt-1 max-w-xl text-ink-soft">
        Every claim Claude files is checked against these rules the instant it arrives. Plain rules, so every flag can be explained.
        Claude can also read this policy to answer “can I expense this?”
      </p>
      <PolicyForm policy={workspace.policy} currency={workspace.currency} />
    </div>
  );
}
