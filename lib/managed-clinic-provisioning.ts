import "server-only";

import { randomUUID } from "node:crypto";
import { createConnection, type Connection } from "mysql2/promise";
import { ensureAdminUsersTable, hashClinicPassword } from "@/lib/clinic-auth";
import type { ClientTenant } from "@/lib/super-admin-store";

function databaseIdentifier(value: string): string {
  const name = value.trim();
  if (!/^[A-Za-z0-9_]{1,64}$/.test(name)) {
    throw new Error("Database name must contain only letters, numbers, and underscores (up to 64 characters).");
  }
  return name;
}

export async function provisionClinicAdminUser(client: ClientTenant, adminPassword: string): Promise<void> {
  if (client.database.dbEngine !== "MySQL 8.0 (Isolated Schema)") {
    throw new Error("New clinic login provisioning currently requires MySQL 8.0.");
  }
  if (!client.database.dbHost.trim() || !client.database.dbUsername.trim() || !client.database.dbPassword) {
    throw new Error("Enter the clinic database host, username, and password.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email)) {
    throw new Error("Enter a valid clinic admin login email.");
  }
  if (adminPassword.length < 8 || adminPassword.length > 1024) {
    throw new Error("The clinic admin password must be at least 8 characters.");
  }

  const dbName = databaseIdentifier(client.database.dbName);
  const options = {
    host: client.database.dbHost.trim(),
    port: Number(client.database.dbPort || "3306"),
    user: client.database.dbUsername.trim(),
    password: client.database.dbPassword,
    connectTimeout: 7000,
    charset: "utf8mb4" as const,
  };
  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
    throw new Error("Enter a valid clinic database port.");
  }

  let connection: Connection | undefined;
  try {
    try {
      connection = await createConnection({ ...options, database: dbName });
    } catch (error) {
      if ((error as { code?: string })?.code !== "ER_BAD_DB_ERROR") throw error;
      const serverConnection = await createConnection(options);
      try {
        await serverConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
      } finally {
        await serverConnection.end();
      }
      connection = await createConnection({ ...options, database: dbName });
    }

    if (!connection) throw new Error("Could not open the clinic database connection.");
    await ensureAdminUsersTable(connection);
    const email = client.email.trim().toLowerCase();
    const [existing] = await connection.execute("SELECT id FROM admin_users WHERE email = ? LIMIT 1", [email]) as any;
    if (existing.length) throw new Error("That login email already has an account in the clinic database.");

    const passwordHash = await hashClinicPassword(adminPassword);
    const now = new Date().toISOString();
    await connection.execute(
      `INSERT INTO admin_users (id, email, password_hash, name, role, title, doctor_slug, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', 'Clinic Administrator', NULL, 1, ?, ?)`,
      [randomUUID(), email, passwordHash, client.doctorName.trim(), now, now]
    );
  } catch (error) {
    if (error instanceof Error && error.message === "That login email already has an account in the clinic database.") throw error;
    console.error("Clinic database onboarding failed:", error instanceof Error ? error.message : "Unknown error");
    throw new Error("Could not create the clinic admin account. Verify the MySQL database details and CREATE/INSERT permissions.");
  } finally {
    if (connection) await connection.end();
  }
}
