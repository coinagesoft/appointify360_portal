import { NextResponse } from "next/server";
import {
  authenticateClinicUser,
  clinicSessionCookie,
  clinicSessionTtlSeconds,
  ClinicAuthConfigurationError,
  createClinicSession,
  getClinicName,
} from "@/lib/clinic-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface LoginBody {
  email: string;
  password: string;
}

function isLoginBody(value: unknown): value is LoginBody {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Record<string, unknown>;
  return typeof body.email === "string" && typeof body.password === "string";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid sign-in request." }, { status: 400 });
  }

  if (!isLoginBody(body)) {
    return NextResponse.json(
      { error: "Please enter your email address and password." },
      { status: 400 }
    );
  }

  const email = body.email.trim().toLowerCase();
  if (
    email.length > 255 ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    body.password.length === 0 ||
    body.password.length > 1024
  ) {
    return NextResponse.json(
      { error: "Enter a valid email address and password." },
      { status: 400 }
    );
  }

  try {
    const result = await authenticateClinicUser(email, body.password);
    if (result.kind === "invalid") {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }
    if (result.kind === "ambiguous") {
      return NextResponse.json(
        {
          error:
            "This email is registered with both clinics. Ask an administrator to make the clinic accounts unique.",
        },
        { status: 409 }
      );
    }

    const response = NextResponse.json({
      authenticated: true,
      clinic: result.user.clinic,
      clinicName: await getClinicName(result.user.clinic),
    });
    response.cookies.set(clinicSessionCookie, createClinicSession(result.user), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: clinicSessionTtlSeconds,
    });
    return response;
  } catch (error) {
    if (error instanceof ClinicAuthConfigurationError) {
      console.error("Clinic sign-in configuration error:", error.message);
      return NextResponse.json(
        { error: "Clinic sign-in is not configured. Contact the administrator." },
        { status: 503 }
      );
    }
    console.error(
      "Clinic sign-in database error:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Clinic sign-in is temporarily unavailable. Please try again later." },
      { status: 503 }
    );
  }
}
