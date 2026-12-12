// Seeds a demo workspace on first boot so reviewers can log in immediately.
import bcrypt from "bcryptjs";
import { id, rawQuery } from "./db";
import { canAutoApprove, evaluate } from "./rules";
import { DEFAULT_POLICY, type LineItem } from "./types";

export const DEMO = {
  email: "demo@slip.test",
  password: "slip-demo-2026",
  workspace: "Northwind Labs",
  mcpKey: process.env.DEMO_MCP_KEY || "northwind-demo-k7f3q9",
};

function daysAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Most recent weekday (Mon–Fri) at least n days ago, so demo data only trips the flags we intend. */
function weekdayAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function saturdayAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

type SeedExpense = {
  employee_name: string;
  employee_email: string;
  merchant: string;
  merchant_address?: string;
  tax_id?: string;
  expense_date: string;
  subtotal?: number;
  tax?: number;
  tip?: number;
  total: number;
  category: string;
  payment_method?: string;
  purpose?: string;
  items: LineItem[];
  status?: "approved" | "rejected";
  decided_by?: string;
  decision_note?: string;
  hoursAgo: number;
};

export async function seedDemo() {
  const existing = await rawQuery(`select id from users where email = $1`, [DEMO.email]);
  if (existing.length) return;

  const wid = id("ws_");
  await rawQuery(
    `insert into workspaces (id, name, currency, mcp_key, policy) values ($1,$2,'INR',$3,$4)`,
    [wid, DEMO.workspace, DEMO.mcpKey, JSON.stringify(DEFAULT_POLICY)],
  );
  await rawQuery(
    `insert into users (id, workspace_id, email, name, password_hash, role) values ($1,$2,$3,$4,$5,'admin')`,
    [id("us_"), wid, DEMO.email, "Priya Raman (Finance)", await bcrypt.hash(DEMO.password, 10)],
  );

  const seeds: SeedExpense[] = [
    {
      employee_name: "Arjun Mehta", employee_email: "arjun@northwind.example",
      merchant: "Toit Brewpub", merchant_address: "Indiranagar, Bengaluru", tax_id: "29AABCT1332L1ZV",
      expense_date: weekdayAgo(2), subtotal: 3240, tax: 162, tip: 0, total: 3402, category: "Meals",
      payment_method: "Corporate card •• 4421", purpose: "Team dinner after Q4 launch",
      items: [
        { description: "Veg platter", quantity: 2, amount: 1180 },
        { description: "Paneer tikka", quantity: 1, amount: 420 },
        { description: "Mocktails", quantity: 4, amount: 1040 },
        { description: "Dessert sampler", quantity: 2, amount: 600 },
      ],
      hoursAgo: 3,
    },
    {
      employee_name: "Sara Iyer", employee_email: "sara@northwind.example",
      merchant: "Uber India", merchant_address: "Bengaluru", expense_date: weekdayAgo(1),
      subtotal: 412, tax: 21, total: 433, category: "Local Transport", payment_method: "Personal UPI",
      purpose: "Client visit, HSR Layout to Whitefield",
      items: [{ description: "Trip fare", amount: 412 }], hoursAgo: 20,
    },
    {
      employee_name: "Sara Iyer", employee_email: "sara@northwind.example",
      merchant: "Taj MG Road", merchant_address: "MG Road, Bengaluru", tax_id: "29AAACT3092N1ZS",
      expense_date: weekdayAgo(6), subtotal: 9800, tax: 1764, total: 11564, category: "Lodging",
      payment_method: "Corporate card •• 4421", purpose: "Offsite with Acme procurement team",
      items: [{ description: "Deluxe room, 1 night", quantity: 1, amount: 9800 }], hoursAgo: 30,
    },
    {
      employee_name: "Kabir Shah", employee_email: "kabir@northwind.example",
      merchant: "Figma", expense_date: weekdayAgo(9), subtotal: 3780, tax: 680.4, total: 4460.4,
      category: "Software", payment_method: "Corporate card •• 9013", purpose: "Design seat, December",
      items: [{ description: "Figma Professional, 1 seat", quantity: 1, amount: 3780 }],
      status: "approved", decided_by: "Priya Raman (Finance)", hoursAgo: 70,
    },
    {
      employee_name: "Kabir Shah", employee_email: "kabir@northwind.example",
      merchant: "Third Wave Coffee", merchant_address: "Koramangala, Bengaluru", expense_date: weekdayAgo(3),
      subtotal: 380, tax: 19, total: 399, category: "Meals", payment_method: "Personal UPI",
      purpose: "Coffee with candidate", items: [{ description: "Cappuccino", quantity: 2, amount: 380 }], hoursAgo: 50,
    },
    {
      employee_name: "Arjun Mehta", employee_email: "arjun@northwind.example",
      merchant: "Smaaash", merchant_address: "Lower Parel, Mumbai", expense_date: saturdayAgo(4),
      subtotal: 2600, tax: 468, total: 3068, category: "Other", payment_method: "Personal card",
      purpose: "Bowling", items: [{ description: "Bowling, 4 games", quantity: 4, amount: 2600 }], hoursAgo: 90,
    },
    {
      employee_name: "Meera Nair", employee_email: "meera@northwind.example",
      merchant: "IndiGo", expense_date: weekdayAgo(12), subtotal: 6890, tax: 360, total: 7250, category: "Travel",
      tax_id: "07AABCI2726B1Z1", payment_method: "Corporate card •• 7781", purpose: "BLR → DEL, customer workshop",
      items: [{ description: "6E 2134 BLR-DEL, economy", amount: 6890 }],
      status: "approved", decided_by: "Priya Raman (Finance)", hoursAgo: 120,
    },
    {
      employee_name: "Meera Nair", employee_email: "meera@northwind.example",
      merchant: "Blue Tokai", expense_date: weekdayAgo(14), subtotal: 1500, tax: 75, total: 1575, category: "Meals",
      payment_method: "Personal UPI", purpose: "Beans for the office",
      items: [{ description: "Coffee beans 1kg", amount: 1500 }],
      status: "rejected", decided_by: "Priya Raman (Finance)",
      decision_note: "Office pantry is a separate budget. Please file under Office Supplies with the PO number.",
      hoursAgo: 140,
    },
  ];

  let seq = 0;
  const now = Date.now();
  for (const s of seeds) {
    seq++;
    const ref = `SLP-${String(seq).padStart(4, "0")}`;
    const input = {
      merchant: s.merchant, expense_date: s.expense_date, currency: "INR",
      subtotal: s.subtotal ?? null, tax: s.tax ?? null, tip: s.tip ?? null, total: s.total,
      category: s.category, tax_id: s.tax_id ?? null, items: s.items,
    };
    const flags = evaluate(input, DEFAULT_POLICY, { workspaceCurrency: "INR", duplicateRefs: [] });
    const auto = !s.status && canAutoApprove(s.total, flags, DEFAULT_POLICY);
    const status = s.status ?? (auto ? "approved" : "pending");
    const decidedBy = s.decided_by ?? (auto ? "Policy autopilot" : null);
    const created = new Date(now - s.hoursAgo * 3600_000).toISOString();
    const eid = id("ex_");
    await rawQuery(
      `insert into expenses (id, workspace_id, ref, employee_name, employee_email, merchant, merchant_address, tax_id,
         expense_date, currency, subtotal, tax, tip, total, category, payment_method, purpose, items, flags, status,
         source, decided_by, decided_at, decision_note, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'INR',$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'claude',$20,$21,$22,$23,$23)`,
      [
        eid, wid, ref, s.employee_name, s.employee_email, s.merchant, s.merchant_address ?? null, s.tax_id ?? null,
        s.expense_date, s.subtotal ?? null, s.tax ?? null, s.tip ?? null, s.total, s.category,
        s.payment_method ?? null, s.purpose ?? null, JSON.stringify(s.items), JSON.stringify(flags), status,
        decidedBy, decidedBy ? created : null, s.decision_note ?? (auto ? "Clean claim under the auto-approve limit." : null),
        created,
      ],
    );
    await rawQuery(
      `insert into events (id, workspace_id, expense_id, actor, action, detail, created_at) values ($1,$2,$3,$4,'filed_via_claude','{}',$5)`,
      [id("ev_"), wid, eid, s.employee_name, created],
    );
    if (flags.length)
      await rawQuery(
        `insert into events (id, workspace_id, expense_id, actor, action, detail, created_at) values ($1,$2,$3,'Policy engine','flagged',$4,$5)`,
        [id("ev_"), wid, eid, JSON.stringify({ codes: flags.map((f) => f.code) }), created],
      );
    if (status !== "pending")
      await rawQuery(
        `insert into events (id, workspace_id, expense_id, actor, action, detail, created_at) values ($1,$2,$3,$4,$5,'{}',$6)`,
        [id("ev_"), wid, eid, decidedBy, status, new Date(new Date(created).getTime() + 3600_000).toISOString()],
      );
  }
  await rawQuery(`update workspaces set seq=$2 where id=$1`, [wid, seq]);
}
