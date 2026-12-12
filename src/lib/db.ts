// Tiny SQL layer. Uses Neon Postgres in production (DATABASE_URL set)
// and an embedded Postgres (PGlite) on disk for local development.
// No ORM: the schema is small and plain SQL keeps it portable.

type Row = Record<string, any>;
type QueryFn = (text: string, params?: unknown[]) => Promise<Row[]>;

const g = globalThis as unknown as { __slipQuery?: Promise<QueryFn>; __slipReady?: Promise<void> };

async function makeQuery(): Promise<QueryFn> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    return async (text, params = []) => (await sql.query(text, params as any[])) as Row[];
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  return async (text, params = []) => (await db.query<Row>(text, params as any[])).rows;
}

const SCHEMA = [
  `create table if not exists workspaces (
    id text primary key,
    name text not null,
    currency text not null default 'INR',
    mcp_key text not null unique,
    policy jsonb not null,
    seq integer not null default 0,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists users (
    id text primary key,
    workspace_id text not null references workspaces(id) on delete cascade,
    email text not null unique,
    name text not null,
    password_hash text not null,
    role text not null default 'admin',
    created_at timestamptz not null default now()
  )`,
  `create table if not exists expenses (
    id text primary key,
    workspace_id text not null references workspaces(id) on delete cascade,
    ref text not null,
    employee_name text not null,
    employee_email text,
    merchant text not null,
    merchant_address text,
    tax_id text,
    expense_date text not null,
    currency text not null,
    subtotal double precision,
    tax double precision,
    tip double precision,
    total double precision not null,
    category text not null,
    payment_method text,
    purpose text,
    items jsonb not null default '[]'::jsonb,
    flags jsonb not null default '[]'::jsonb,
    status text not null default 'pending',
    source text not null default 'claude',
    decision_note text,
    decided_by text,
    decided_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (workspace_id, ref)
  )`,
  `create index if not exists expenses_ws_created on expenses (workspace_id, created_at desc)`,
  `create table if not exists events (
    id text primary key,
    workspace_id text not null references workspaces(id) on delete cascade,
    expense_id text references expenses(id) on delete cascade,
    actor text not null,
    action text not null,
    detail jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists events_expense on events (expense_id, created_at)`,
];

function getQuery() {
  if (!g.__slipQuery) {
    g.__slipQuery = makeQuery().catch((e) => {
      g.__slipQuery = undefined;
      throw e;
    });
  }
  return g.__slipQuery!;
}

async function ensureReady() {
  getQuery();
  const q = await getQuery();
  if (!g.__slipReady) {
    g.__slipReady = (async () => {
      for (const stmt of SCHEMA) await q(stmt);
      const { seedDemo } = await import("./seed");
      await seedDemo();
    })().catch((e) => {
      g.__slipReady = undefined;
      throw e;
    });
  }
  return q;
}

/** Raw query without waiting for seeding (used by the seeder itself). */
export async function rawQuery(text: string, params: unknown[] = []) {
  return (await getQuery())(text, params);
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const q = await ensureReady();
  await g.__slipReady;
  return (await q(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export function id(prefix = "") {
  return prefix + crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}
