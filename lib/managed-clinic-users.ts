import "server-only";

import { randomUUID } from "node:crypto";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { ensureAdminUsersTable, hashClinicPassword } from "@/lib/clinic-auth";
import { getManagedClientDatabaseById, getManagedClientsWithDatabaseCredentials } from "@/lib/super-admin-db";
import { getClientFeatureKeys } from "@/lib/super-admin-store";
import { readSuperAdminState } from "@/lib/super-admin-db";
import { assertClinicPlanUserLimit } from "@/lib/clinic-plan-access";

const VALID_ROLES = new Set(["admin", "doctor", "receptionist", "pharmacist"]);

interface ClinicUserRow extends RowDataPacket {
  id: string;
  email: string;
  name: string;
  role: string;
  title: string;
  doctor_slug: string | null;
  active: number;
  created_at: string;
}

function createClinicPool(connection: NonNullable<Awaited<ReturnType<typeof getManagedClientDatabaseById>>>): Pool {
  return mysql.createPool({
    host: connection.dbHost,
    port: connection.dbPort,
    user: connection.dbUsername,
    password: connection.dbPassword,
    database: connection.dbName,
    waitForConnections: true,
    connectionLimit: 2,
    connectTimeout: 7000,
    charset: "utf8mb4",
  });
}

function toPublicUser(row: ClinicUserRow) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    title: row.title || "",
    doctorSlug: row.doctor_slug || undefined,
    active: row.active === 1,
    createdAt: row.created_at,
  };
}

export async function listManagedClinicUsers(clientId: string) {
  const managed = await getManagedClientDatabaseById(clientId);
  if (!managed) throw new Error("Clinic database is not configured.");
  const pool = createClinicPool(managed);
  try {
    await ensureAdminUsersTable(pool);
    const [rows] = await pool.execute<ClinicUserRow[]>(
      "SELECT id, email, name, role, title, doctor_slug, active, created_at FROM admin_users ORDER BY name, email"
    );
    return {
      client: { id: managed.client.id, clinicName: managed.client.clinicName, status: managed.client.status },
      users: rows.map(toPublicUser),
    };
  } finally {
    await pool.end();
  }
}

export async function managedClinicUserEmailExists(email: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const clients = await getManagedClientsWithDatabaseCredentials();
  const checks = await Promise.all(clients.map(async (managed) => {
    const pool = createClinicPool(managed);
    try {
      await ensureAdminUsersTable(pool);
      const [rows] = await pool.execute<RowDataPacket[]>("SELECT id FROM admin_users WHERE email = ? LIMIT 1", [normalizedEmail]);
      return rows.length > 0;
    } finally {
      await pool.end();
    }
  }));
  return checks.some(Boolean);
}

export async function createManagedClinicUser(input: {
  clientId: string;
  email: string;
  name: string;
  password: string;
  role: string;
  title?: string;
}, options: { allowBeyondPlan?: boolean } = {}) {
  const managed = await getManagedClientDatabaseById(input.clientId);
  if (!managed) throw new Error("Clinic database is not configured.");
  if (managed.client.status !== "Active" && managed.client.status !== "Trial") throw new Error("Users can only be added to active or trial clinics.");
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const role = input.role.trim().toLowerCase();
  const title = (input.title || "").trim().slice(0, 255);
  if (!name || name.length > 255) throw new Error("Enter a name up to 255 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) throw new Error("Enter a valid email address.");
  if (!VALID_ROLES.has(role)) throw new Error("Choose a valid user role.");
  if (role === "pharmacist" && !options.allowBeyondPlan) {
    const state = await readSuperAdminState();
    const client = state.clients.find((item) => item.id.toLowerCase() === input.clientId.toLowerCase());
    const plan = client && state.plans.find((item) => item.id === client.planId);
    if (!client || !plan || !getClientFeatureKeys(client, plan).includes("pharmacist_role")) {
      throw new Error("The assigned clinic plan does not include the Pharmacist role. Enable the Pharmacist Role feature or choose another role.");
    }
  }
  if (input.password.length < 8 || input.password.length > 1024) throw new Error("Password must contain at least 8 characters.");

  const id = randomUUID();
  const doctorSlug = role === "doctor"
    ? `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "doctor"}-${id.slice(0, 8)}`
    : null;
  const now = new Date().toISOString();
  const passwordHash = await hashClinicPassword(input.password);
  const pool = createClinicPool(managed);
  const limitLock = `userlimit:${input.clientId}:${role}`.slice(0, 64);
  let limitLocked = false;
  try {
    if (!options.allowBeyondPlan) {
      const [lockRows] = await pool.execute<RowDataPacket[]>("SELECT GET_LOCK(?, 5) AS acquired", [limitLock]);
      limitLocked = Number(lockRows[0]?.acquired) === 1;
      if (!limitLocked) throw new Error("Could not verify this clinic's user limit. Please try again.");
      await assertClinicPlanUserLimit(pool, input.clientId, role);
    }
    await ensureAdminUsersTable(pool);
    try {
      await pool.execute(
        "INSERT INTO admin_users (id, email, password_hash, name, role, title, doctor_slug, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)",
        [id, email, passwordHash, name, role, title, doctorSlug, now, now]
      );
    } catch (error) {
      if ((error as { code?: string })?.code === "ER_DUP_ENTRY") throw new Error("That email already belongs to a user in this clinic.");
      throw error;
    }
    return toPublicUser({ id, email, name, role, title, doctor_slug: doctorSlug, active: 1, created_at: now } as ClinicUserRow);
  } finally {
    if (limitLocked) await pool.execute("SELECT RELEASE_LOCK(?)", [limitLock]).catch(() => undefined);
    await pool.end();
  }
}

export async function resetManagedClinicUserPassword(input: { clientId: string; userId: string; password: string }): Promise<void> {
  const managed = await getManagedClientDatabaseById(input.clientId);
  if (!managed) throw new Error("Clinic database is not configured.");
  if (input.password.length < 8 || input.password.length > 1024) throw new Error("Password must contain at least 8 characters.");
  const pool = createClinicPool(managed);
  try {
    await ensureAdminUsersTable(pool);
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      "UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?",
      [await hashClinicPassword(input.password), new Date().toISOString(), input.userId]
    );
    if (result.affectedRows === 0) throw new Error("Clinic user was not found.");
  } finally {
    await pool.end();
  }
}

export async function deleteManagedClinicUser(input: { clientId: string; userId: string }): Promise<void> {
  const managed = await getManagedClientDatabaseById(input.clientId);
  if (!managed) throw new Error("Clinic database is not configured.");
  const pool = createClinicPool(managed);
  const connection = await pool.getConnection();
  try {
    await ensureAdminUsersTable(pool);
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id, role, active FROM admin_users WHERE id = ? LIMIT 1 FOR UPDATE",
      [input.userId]
    );
    const user = rows[0];
    if (!user) throw new Error("Clinic user was not found.");
    if (user.role === "admin" && Number(user.active) === 1) {
      const [admins] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM admin_users WHERE role = 'admin' AND active = 1 AND id <> ? LIMIT 1",
        [input.userId]
      );
      if (admins.length === 0) throw new Error("Cannot delete the clinic’s only active admin account.");
    }
    await connection.execute("DELETE FROM admin_users WHERE id = ?", [input.userId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}
