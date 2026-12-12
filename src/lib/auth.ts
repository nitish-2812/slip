import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { id, one, query } from "./db";
import { DEFAULT_POLICY, type Workspace } from "./types";

const COOKIE = "slip_session";
const secret = () =>
  new TextEncoder().encode(process.env.SESSION_SECRET || "dev-only-secret-change-me-in-production-please");

export type Session = { uid: string; wid: string; name: string; email: string };

export async function createSession(s: Session) {
  const token = await new SignJWT(s)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}

export async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/login");
  const ws = await one<Workspace>(`select * from workspaces where id=$1`, [s.wid]);
  if (!ws) redirect("/login");
  return { session: s, workspace: ws };
}

export async function login(email: string, password: string) {
  const u = await one<{ id: string; workspace_id: string; name: string; email: string; password_hash: string }>(
    `select * from users where lower(email)=lower($1)`,
    [email.trim()],
  );
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return null;
  const s = { uid: u.id, wid: u.workspace_id, name: u.name, email: u.email };
  await createSession(s);
  return s;
}

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return "sk_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signup(input: { name: string; email: string; password: string; company: string; currency: string }) {
  const exists = await one(`select 1 from users where lower(email)=lower($1)`, [input.email.trim()]);
  if (exists) return { error: "An account with this email already exists." };
  const wid = id("ws_");
  await query(`insert into workspaces (id, name, currency, mcp_key, policy) values ($1,$2,$3,$4,$5)`, [
    wid,
    input.company.trim() || "My company",
    (input.currency || "INR").toUpperCase(),
    newKey(),
    JSON.stringify(DEFAULT_POLICY),
  ]);
  const uid = id("us_");
  await query(`insert into users (id, workspace_id, email, name, password_hash) values ($1,$2,$3,$4,$5)`, [
    uid,
    wid,
    input.email.trim().toLowerCase(),
    input.name.trim() || "Admin",
    await bcrypt.hash(input.password, 10),
  ]);
  await createSession({ uid, wid, name: input.name.trim() || "Admin", email: input.email.trim().toLowerCase() });
  return { ok: true };
}

export async function rotateKey(wid: string) {
  await query(`update workspaces set mcp_key=$2 where id=$1`, [wid, newKey()]);
}
