import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";

const COOKIE = "courtboard_staff";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

type TeamAuth = {
  id: string;
  name: string;
  pin_salt: string;
  pin_hash: string;
};

export async function getTeam(): Promise<TeamAuth | null> {
  const rows = await sql<TeamAuth>(
    "select id, name, pin_salt, pin_hash from team limit 1",
  );
  return rows[0] ?? null;
}

export function hashPin(pin: string, salt: string): string {
  return scryptSync(pin, salt, 64).toString("hex");
}

export function createPinRecord(pin: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: hashPin(pin, salt) };
}

export function verifyPin(pin: string, salt: string, hash: string): boolean {
  const next = Buffer.from(hashPin(pin, salt), "hex");
  const prev = Buffer.from(hash, "hex");
  if (next.length !== prev.length) return false;
  return timingSafeEqual(next, prev);
}

function sign(value: string, key: string): string {
  return createHash("sha256").update(`${key}:${value}`).digest("hex");
}

export async function createStaffSession(team: TeamAuth): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const payload = `${team.id}.${exp}`;
  const token = `${payload}.${sign(payload, team.pin_hash)}`;
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearStaffSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function isStaffSession(): Promise<boolean> {
  const team = await getTeam();
  if (!team) return false;
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return false;
  const [id, expRaw, sig] = token.split(".");
  if (!id || !expRaw || !sig) return false;
  if (id !== team.id) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = sign(`${id}.${exp}`, team.pin_hash);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function requireStaff(): Promise<TeamAuth> {
  const team = await getTeam();
  if (!team) {
    throw new Response(JSON.stringify({ error: "Team is not set up yet." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  if (!(await isStaffSession())) {
    throw new Response(JSON.stringify({ error: "Staff PIN required." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  return team;
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("host");
  if (!host) return;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Response(JSON.stringify({ error: "Invalid origin." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }
  if (parsed.host !== host) {
    throw new Response(JSON.stringify({ error: "Cross-origin blocked." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }
}
