import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SUPER_ADMIN_COOKIE = "appointify_super_admin_session";
export const SUPER_ADMIN_TTL_SECONDS = 60 * 60 * 12;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export function verifySuperAdminPassword(candidate: string): boolean {
  const expected = requiredEnv("SUPER_ADMIN_PASSWORD");
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);
  return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer);
}

function sign(payload: string): string {
  return createHmac("sha256", requiredEnv("SUPER_ADMIN_SESSION_SECRET")).update(payload).digest("base64url");
}

export function createSuperAdminSession(): string {
  const payload = `${Date.now() + SUPER_ADMIN_TTL_SECONDS * 1000}`;
  return `${payload}.${sign(payload)}`;
}

export function isValidSuperAdminSession(value?: string): boolean {
  if (!value) return false;
  const [expiresAt, signature, extra] = value.split(".");
  if (!expiresAt || !signature || extra || !/^\d+$/.test(expiresAt) || Number(expiresAt) <= Date.now()) return false;
  const expected = Buffer.from(sign(expiresAt));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function requireSuperAdmin(): Promise<boolean> {
  const jar = await cookies();
  return isValidSuperAdminSession(jar.get(SUPER_ADMIN_COOKIE)?.value);
}
