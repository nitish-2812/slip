import { ExpenseForm } from "../ExpenseForm";

export default function NewClaim() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="label">No Claude handy?</div>
      <h1 className="font-display text-4xl font-semibold">Add a claim by hand</h1>
      <p className="mt-1 text-ink-soft">Same policy checks, same approval flow. Claude is just faster at the typing.</p>
      <div className="card mt-6 p-6">
        <ExpenseForm mode="new" />
      </div>
    </div>
  );
}
