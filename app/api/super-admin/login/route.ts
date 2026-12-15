import { NextResponse } from "next/server";
import { createSuperAdminSession, SUPER_ADMIN_COOKIE, SUPER_ADMIN_TTL_SECONDS, verifySuperAdminPassword } from "@/lib/super-admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid sign-in request." }, { status: 400 }); }
  const password = typeof body === "object" && body !== null ? (body as Record<string, unknown>).password : null;
  if (typeof password !== "string" || password.length > 1024) return NextResponse.json({ error: "Enter the Super Admin password." }, { status: 400 });
  try {
    if (!verifySuperAdminPassword(password)) return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(SUPER_ADMIN_COOKIE, createSuperAdminSession(), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SUPER_ADMIN_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    console.error("Super Admin sign-in configuration error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Super Admin sign-in is not configured." }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(SUPER_ADMIN_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
