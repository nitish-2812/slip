"use client";
import Link from "next/link";
import { useActionState, useRef } from "react";
import { loginAction, signupAction } from "../actions";

export function AuthForm({ mode, demo }: { mode: "login" | "signup"; demo?: { email: string; password: string } }) {
  const [state, action, pending] = useActionState(mode === "login" ? loginAction : signupAction, undefined);
  const form = useRef<HTMLFormElement>(null);

  return (
    <div className="card p-8">
      <h1 className="font-display text-3xl font-semibold">{mode === "login" ? "Welcome back." : "Open your books."}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {mode === "login"
          ? "Sign in to review the claims your team filed from Claude."
          : "Set up your company. You'll get a private Claude connector link next."}
      </p>

      <form ref={form} action={action} className="mt-6 space-y-5">
        {mode === "signup" && (
          <>
            <label className="block">
              <span className="label">Your name</span>
              <input name="name" required className="field" placeholder="Priya Raman" />
            </label>
            <label className="block">
              <span className="label">Company</span>
              <input name="company" required className="field" placeholder="Northwind Labs" />
            </label>
          </>
        )}
        <label className="block">
          <span className="label">Work email</span>
          <input name="email" type="email" required className="field" placeholder="you@company.com" />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input name="password" type="password" required className="field" minLength={mode === "signup" ? 8 : undefined} />
        </label>
        {mode === "signup" && (
          <label className="block">
            <span className="label">Company currency</span>
            <select name="currency" className="field" defaultValue="INR">
              {["INR", "USD", "SGD", "AED", "EUR", "GBP", "AUD"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}

        {state?.error && <p className="marker inline-block text-sm">{state.error}</p>}

        <button disabled={pending} className="btn btn-ink w-full">
          {pending ? "One moment…" : mode === "login" ? "Sign in" : "Create workspace"}
        </button>
      </form>

      {demo && (
        <div className="mt-6 rounded-lg border-[1.5px] border-dashed border-ink/40 bg-paper p-4">
          <div className="label">Reviewer demo account</div>
          <div className="mt-1 font-mono text-sm">
            {demo.email}
            <br />
            {demo.password}
          </div>
          <button
            type="button"
            className="btn btn-paper mt-3 w-full !py-2"
            onClick={() => {
              const f = form.current!;
              (f.elements.namedItem("email") as HTMLInputElement).value = demo.email;
              (f.elements.namedItem("password") as HTMLInputElement).value = demo.password;
              f.requestSubmit();
            }}
          >
            Sign in as the demo company →
          </button>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-ink-soft">
        {mode === "login" ? (
          <>
            New here? <Link className="font-semibold text-ink underline" href="/signup">Create a workspace</Link>
          </>
        ) : (
          <>
            Have an account? <Link className="font-semibold text-ink underline" href="/login">Sign in</Link>
          </>
        )}
      </p>
    </div>
  );
}
