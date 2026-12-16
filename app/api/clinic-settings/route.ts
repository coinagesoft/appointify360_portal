import {
  clinicApiError,
  getClinicDataContext,
  getClinicSettings,
  hasClinicRole,
  saveClinicSettings,
  requireClinicFeature,
  type ClinicSettingsData,
} from "@/lib/clinic-data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function denied() {
  return Response.json({ error: "You do not have permission to change clinic settings." }, { status: 403 });
}

function settingsFromInput(value: unknown): ClinicSettingsData | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.weekly)) return null;
  const weekly = raw.weekly.map((entry) => {
    if (typeof entry !== "object" || entry === null) {
      return { closed: true, sessions: [] };
    }
    const day = entry as Record<string, unknown>;
    const sessions = Array.isArray(day.sessions)
      ? day.sessions.filter(
          (session): session is { start: string; end: string; location?: string } =>
            typeof session === "object" &&
            session !== null &&
            typeof (session as Record<string, unknown>).start === "string" &&
            typeof (session as Record<string, unknown>).end === "string"
        )
      : [];
    return {
      closed: typeof day.closed === "boolean" ? day.closed : sessions.length === 0,
      sessions,
    };
  });
  const firstOpenDay = weekly.find((day) => !day.closed && day.sessions.length > 0);
  return {
    slotDuration: Number(raw.slotDuration),
    bufferTime: Number(raw.bufferTime),
    sessions: Array.isArray(raw.sessions)
      ? raw.sessions as ClinicSettingsData["sessions"]
      : firstOpenDay?.sessions || [],
    weekly,
    locations: Array.isArray(raw.locations)
      ? raw.locations.filter((location): location is string => typeof location === "string")
      : [],
  };
}

export async function GET(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "availability_leave");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin", "doctor", "receptionist"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) {
      return Response.json({ error: "This doctor account is not linked to a doctor profile." }, { status: 403 });
    }
    const requestedSlug = new URL(request.url).searchParams.get("doctorSlug") || undefined;
    const doctorSlug = session.role === "doctor" ? session.doctorSlug : requestedSlug;
    return Response.json({ settings: await getClinicSettings(pool, doctorSlug) });
  } catch (error) {
    return clinicApiError(error, "load clinic settings");
  }
}

export async function PUT(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "availability_leave");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin", "doctor"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) {
      return Response.json({ error: "This doctor account is not linked to a doctor profile." }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return Response.json({ error: "A JSON object is required." }, { status: 400 });
    }
    const bodyRecord = body as Record<string, unknown>;
    const raw = "settings" in bodyRecord ? bodyRecord.settings : body;
    const settings = settingsFromInput(raw);
    if (!settings) {
      return Response.json({ error: "Clinic schedule settings are invalid." }, { status: 400 });
    }
    const requestedSlug =
      typeof bodyRecord.doctorSlug === "string"
        ? String(bodyRecord.doctorSlug)
        : undefined;
    const doctorSlug = session.role === "doctor" ? session.doctorSlug : requestedSlug;
    return Response.json({ settings: await saveClinicSettings(pool, settings, doctorSlug) });
  } catch (error) {
    return clinicApiError(error, "save clinic settings");
  }
}
