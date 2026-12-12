import Link from "next/link";

export function Logo({ href = "/", size = "md" }: { href?: string; size?: "md" | "lg" }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2">
      <span
        className={`relative grid place-items-center rounded-[4px] bg-ink text-paper ${size === "lg" ? "h-9 w-7" : "h-7 w-[22px]"}`}
        style={{
          mask: "conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) bottom/6px 51% repeat-x, linear-gradient(#000 0 0) top/100% 50% no-repeat",
        }}
      >
        <span className="font-display text-[13px] font-bold leading-none">S</span>
      </span>
      <span className={`font-display font-semibold tracking-tight ${size === "lg" ? "text-3xl" : "text-2xl"}`}>
        Slip<span className="text-stamp">.</span>
      </span>
    </Link>
  );
}
