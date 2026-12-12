"use client";
import { useState, useTransition } from "react";
import { decideAction, deleteAction } from "@/app/actions";

export function DecisionPanel({
  id,
  refId,
  status,
  note,
  decidedBy,
}: {
  id: string;
  refId: string;
  status: string;
  note: string | null;
  decidedBy: string | null;
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  const decide = (s: string) =>
    start(async () => {
      const fd = new FormData();
      fd.set("id", id);
      fd.set("ref", refId);
      fd.set("status", s);
      fd.set("note", text);
      await decideAction(fd);
      setText("");
    });

  if (status !== "pending") {
    return (
      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-display text-xl font-semibold">
            {status === "approved" ? "Approved" : "Rejected"}
            {decidedBy && <span className="text-ink-soft"> by {decidedBy}</span>}
          </h2>
          {note && <p className="mt-1 text-[15px] text-ink-2">“{note}”</p>}
        </div>
        <div className="flex gap-2">
          <button disabled={pending} onClick={() => decide("pending")} className="btn btn-paper">
            Reopen
          </button>
          <form action={deleteAction}>
            <input type="hidden" name="id" value={id} />
            <button
              className="btn btn-paper !text-stamp"
              onClick={(ev) => {
                if (!confirm(`Delete ${refId} permanently?`)) ev.preventDefault();
              }}
            >
              Delete
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="card p-6">
      <h2 className="font-display text-xl font-semibold">Your call</h2>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="Optional note to the employee (shown to them in Claude)"
        className="field mt-3 resize-none"
      />
      <div className="mt-4 flex flex-wrap gap-3">
        <button disabled={pending} onClick={() => decide("approved")} className="btn btn-ledger min-w-36">
          {pending ? "Stamping…" : "✓ Approve"}
        </button>
        <button disabled={pending} onClick={() => decide("rejected")} className="btn btn-stamp min-w-36">
          ✕ Reject
        </button>
      </div>
    </section>
  );
}
