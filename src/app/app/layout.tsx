import { Logo } from "@/components/Logo";
import { requireSession } from "@/lib/auth";
import { counts } from "@/lib/expenses";
import { logoutAction } from "../actions";
import { NavLinks } from "./NavLinks";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { session, workspace } = await requireSession();
  const c = await counts(workspace.id);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b-[1.5px] border-ink bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-6 py-3">
          <Logo href="/app" />
          <span className="hidden rounded-full border-[1.5px] border-ink px-3 py-0.5 text-xs font-semibold md:inline">
            {workspace.name}
          </span>
          <NavLinks pending={c.pending.n} />
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right text-xs leading-tight sm:block">
              <div className="font-semibold">{session.name}</div>
              <div className="text-ink-soft">{session.email}</div>
            </div>
            <form action={logoutAction}>
              <button className="btn btn-paper !px-3 !py-1.5 !text-xs">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-8">{children}</div>
    </div>
  );
}
