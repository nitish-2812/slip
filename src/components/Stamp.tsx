export function Stamp({
  status,
  by,
  at,
  animate,
}: {
  status: "approved" | "rejected" | "pending";
  by?: string | null;
  at?: string;
  animate?: boolean;
}) {
  if (status === "pending") return null;
  const approved = status === "approved";
  return (
    <div
      className={`stamp ${approved ? "text-ledger" : "text-stamp"} ${animate ? "animate-stamp" : ""}`}
      style={{ ["--r" as string]: approved ? "-11deg" : "8deg", top: "42%" }}
    >
      <div className="text-center text-4xl leading-none">{approved ? "Approved" : "Rejected"}</div>
      {(by || at) && (
        <div className="mt-1 text-center font-mono text-[10px] font-bold tracking-[0.15em]">
          {by}
          {by && at ? " · " : ""}
          {at}
        </div>
      )}
    </div>
  );
}

export function StatusChip({ status }: { status: string }) {
  if (status === "approved") return <span className="stamp-sm text-ledger">Approved</span>;
  if (status === "rejected") return <span className="stamp-sm text-stamp">Rejected</span>;
  return <span className="stamp-sm text-ink-soft" style={{ transform: "none", borderStyle: "dashed" }}>Pending</span>;
}
