import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { ClinicDataValidationError, mapPathologySample, nowIso, text } from "./shared";
import type { PathologySample } from "@/components/admin/types";

export async function listPathologySamples(pool: Pool, doctorName?: string) {
  const [rows] = await pool.execute<(RowDataPacket & { id: string; sample_json: string })[]>(
    `SELECT id, sample_json FROM clinic_pathology_samples ORDER BY created_at DESC`
  );
  const samples = rows.map(mapPathologySample);
  return doctorName
    ? samples.filter((sample) => sample.orderedByDoctor === doctorName)
    : samples;
}

export async function savePathologySample(
  pool: Pool,
  input: Record<string, unknown>
) {
  const sample = input as unknown as PathologySample;
  const id = text(sample.id, 64) || `LAB-${randomUUID()}`;
  const patientName = text(sample.patientName, 255);
  const testName = text(sample.testName, 255);
  if (!patientName || !testName) {
    throw new ClinicDataValidationError("Patient name and test name are required.");
  }
  const saved: PathologySample = {
    ...sample,
    id,
    patientName,
    testName,
    patientPhone: text(sample.patientPhone, 32),
  };
  await pool.execute(
    `INSERT INTO clinic_pathology_samples (id, sample_json, created_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE sample_json = VALUES(sample_json), updated_at = VALUES(updated_at)`,
    [id, JSON.stringify(saved), nowIso(), nowIso()]
  );
  return saved;
}

export async function removePathologySample(pool: Pool, id: string) {
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM clinic_pathology_samples WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
