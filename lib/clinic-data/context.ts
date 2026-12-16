import "server-only";
import type { Pool } from "mysql2/promise";
import { ClinicAuthConfigurationError, ClinicUnauthenticatedError, requireClinicDatabase, type ClinicId } from "@/lib/clinic-auth";
import { initializeSchema } from "./schema";
import { ClinicDataNotFoundError, ClinicDataValidationError } from "./shared";
import { featureAllowedForClinicSession } from "@/lib/clinic-plan-access";
import type { ExistingFeatureKey } from "@/lib/super-admin-store";

declare global { var __appointifyClinicDataSchemasV2: Partial<Record<ClinicId, Promise<void>>> | undefined; }

export async function getClinicDataContext() {
  const context = await requireClinicDatabase();
  globalThis.__appointifyClinicDataSchemasV2 ??= {};
  const cached = globalThis.__appointifyClinicDataSchemasV2[context.session.clinic];
  if (!cached) {
    const schema = initializeSchema(context.pool).catch((error) => {
      delete globalThis.__appointifyClinicDataSchemasV2?.[context.session.clinic];
      throw error;
    });
    globalThis.__appointifyClinicDataSchemasV2[context.session.clinic] = schema;
    await schema;
  } else {
    await cached;
  }
  return context;
}

export function clinicApiError(error: unknown, operation: string) {
  if (error instanceof ClinicDataValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof ClinicDataNotFoundError) {
    return Response.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ClinicUnauthenticatedError) {
    return Response.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ClinicAuthConfigurationError) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  console.error(`[clinic-api] ${operation} failed`, error);
  return Response.json({ error: `Failed to ${operation}.` }, { status: 500 });
}

export function hasClinicRole(
  role: string,
  allowed: readonly ("admin" | "doctor" | "receptionist" | "pharmacist")[]
) {
  return allowed.includes(role as (typeof allowed)[number]);
}

export async function requireClinicFeature(session: { clinic: string }, feature: ExistingFeatureKey, also: ExistingFeatureKey[] = []) {
  const enabled = await featureAllowedForClinicSession(session.clinic, feature);
  const additionalEnabled = await Promise.all(also.map((item) => featureAllowedForClinicSession(session.clinic, item)));
  if (enabled && additionalEnabled.every(Boolean)) return null;
  return Response.json({ error: "This clinic plan does not include this feature." }, { status: 403 });
}
