"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ pending }: { pending: number }) {
  const path = usePathname();
  const links = [
    { href: "/app", label: "Claims", badge: pending, active: path === "/app" || path.startsWith("/app/e") },
    { href: "/app/new", label: "New claim", active: path === "/app/new" },
    { href: "/app/policy", label: "Policy", active: path === "/app/policy" },
    { href: "/app/connect", label: "Connect Claude", active: path === "/app/connect" },
  ];
  return (
    <nav className="flex items-center gap-1 text-sm">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`relative rounded-full px-3 py-1.5 font-medium transition ${
            l.active ? "bg-ink text-paper" : "hover:bg-paper-2"
          }`}
        >
          {l.label}
          {!!l.badge && (
            <span className="ml-1.5 rounded-full bg-stamp px-1.5 py-px font-mono text-[10px] font-bold text-white">
              {l.badge}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
