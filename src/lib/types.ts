export const CATEGORIES = [
  "Meals",
  "Client Entertainment",
  "Travel",
  "Lodging",
  "Local Transport",
  "Software",
  "Office Supplies",
  "Training",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const STATUSES = ["pending", "approved", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export type LineItem = { description: string; quantity?: number; amount: number };

export type Flag = {
  code: string;
  severity: "warn" | "block";
  message: string;
};

export type Policy = {
  /** Maximum amount per single claim, by category, in workspace currency. */
  categoryLimits: Record<string, number>;
  /** Claims above this amount must carry a merchant tax ID (GSTIN / VAT). */
  taxIdRequiredOver: number;
  /** Flag weekend spend outside travel categories. */
  flagWeekends: boolean;
  /** Claims older than this many days are flagged. */
  maxAgeDays: number;
  /** Clean claims (no flags) at or below this amount are approved automatically. 0 = off. */
  autoApproveUnder: number;
};

export const DEFAULT_POLICY: Policy = {
  categoryLimits: {
    Meals: 2000,
    "Client Entertainment": 8000,
    Travel: 25000,
    Lodging: 9000,
    "Local Transport": 1500,
    Software: 10000,
    "Office Supplies": 5000,
    Training: 20000,
    Other: 3000,
  },
  taxIdRequiredOver: 5000,
  flagWeekends: true,
  maxAgeDays: 60,
  autoApproveUnder: 500,
};

export type Expense = {
  id: string;
  workspace_id: string;
  ref: string;
  employee_name: string;
  employee_email: string | null;
  merchant: string;
  merchant_address: string | null;
  tax_id: string | null;
  expense_date: string;
  currency: string;
  subtotal: number | null;
  tax: number | null;
  tip: number | null;
  total: number;
  category: string;
  payment_method: string | null;
  purpose: string | null;
  items: LineItem[];
  flags: Flag[];
  status: Status;
  source: "claude" | "manual";
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
};

export type Workspace = {
  id: string;
  name: string;
  currency: string;
  mcp_key: string;
  policy: Policy;
  seq: number;
  created_at: string | Date;
};

export type EventRow = {
  id: string;
  workspace_id: string;
  expense_id: string | null;
  actor: string;
  action: string;
  detail: Record<string, unknown>;
  created_at: string | Date;
};
