import {
  clinicApiError,
  getClinicDataContext,
  hasClinicRole,
  listPatients,
  requireClinicFeature,
  savePatient,
} from "@/lib/clinic-data";
import { denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PATIENT_ROLES = ["admin", "doctor", "receptionist"] as const;

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "patients_directory");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATIENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    return Response.json({
      patients: await listPatients(
        pool,
        session.role === "doctor" ? session.doctorSlug : undefined
      ),
    });
  } catch (error) {
    return clinicApiError(error, "load patients");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "patients_directory");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATIENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    return Response.json({ patient: await savePatient(pool, parsed.body) }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save patient");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "patients_directory");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATIENT_ROLES)) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (session.role === "doctor") {
      if (!session.doctorSlug) return doctorNotLinked();
      if (!(await listPatients(pool, session.doctorSlug)).some((patient) => patient.id === id)) {
        return denied();
      }
    }
    return Response.json({ patient: await savePatient(pool, parsed.body) });
  } catch (error) {
    return clinicApiError(error, "update patient");
  }
}
