import { headers } from "next/headers";
import { CopyButton } from "@/components/bits";
import { requireSession } from "@/lib/auth";
import { rotateKeyAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const sp = await searchParams;
  const { workspace } = await requireSession();
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  const base = process.env.APP_URL?.replace(/\/$/, "") || `${proto}://${host}`;
  const url = `${base}/api/mcp/${workspace.mcp_key}`;

  const steps = [
    { t: "Open Claude settings", d: "In claude.ai (or the Claude desktop app) go to Settings → Connectors." },
    { t: "Add a custom connector", d: "Click “Add custom connector”. Name it Slip and paste the link below. Leave the advanced settings empty." },
    { t: "Turn it on in a chat", d: "In a new chat, open the tools menu and make sure Slip is enabled. Then drop in a receipt." },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      {sp.welcome && (
        <div className="mb-6 rounded-xl bg-marker px-5 py-3 font-semibold">
          Your workspace is ready. One last step: plug Slip into your Claude.
        </div>
      )}
      <div className="label">The plug</div>
      <h1 className="font-display text-4xl font-semibold">Connect Slip to Claude</h1>
      <p className="mt-1 max-w-xl text-ink-soft">
        Your team's own Claude reads the receipts. Slip stores, checks and routes them. Slip never calls an AI and never sees an AI bill.
      </p>

      <section className="card mt-8 p-6">
        <div className="label">Your private connector link</div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 break-all rounded-lg bg-carbon-tint px-3 py-2.5 font-mono text-[13px] text-carbon">{url}</code>
          <CopyButton text={url} label="Copy link" />
        </div>
        <p className="mt-3 text-xs text-ink-soft">
          Anyone with this link can file claims into {workspace.name}. Share it with your team only.
        </p>
      </section>

      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="rounded-xl border-[1.5px] border-ink bg-slip p-5">
            <div className="font-display text-4xl font-semibold text-stamp">{i + 1}</div>
            <div className="mt-1 font-semibold">{s.t}</div>
            <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
          </li>
        ))}
      </ol>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold">Things to say to Claude</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            "File this receipt in Slip. Client lunch with Acme. I'm Arjun Mehta.",
            "What's the meal limit in our expense policy?",
            "Show me my pending claims in Slip.",
            "On SLP-0012, change the category to Client Entertainment and add GSTIN 29ABCDE1234F1Z5.",
            "Give me this month's spend summary by category.",
            "Was my Uber claim approved? Why was the bowling one flagged?",
          ].map((p) => (
            <div key={p} className="rounded-xl bg-carbon-tint p-4 font-mono text-[12.5px] leading-relaxed text-carbon">
              “{p}”
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-xl border-[1.5px] border-dashed border-ink/40 p-5 text-sm">
        <div className="font-semibold">Link leaked?</div>
        <p className="mt-1 text-ink-soft">Rotate it. The old link stops working immediately, and everyone reconnects with the new one.</p>
        <form action={rotateKeyAction} className="mt-3">
          <button className="btn btn-paper !py-1.5 !text-xs">Rotate connector link</button>
        </form>
      </section>
    </div>
  );
}
