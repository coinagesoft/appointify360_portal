import "server-only";

import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import mysql, { type Pool } from "mysql2/promise";
import { DEFAULT_CORE_FEATURE_KEYS, DEFAULT_DYNAMIC_PLANS, EXISTING_FEATURES, type ClientTenant, type DynamicPlan, type ExistingFeatureKey } from "@/lib/super-admin-store";

export interface StoredSuperAdminState {
  plans: DynamicPlan[];
  clients: ClientTenant[];
  coreFeatureKeys: ExistingFeatureKey[];
  initialized: boolean;
}

let pool: Pool | undefined;
let schemaReady: Promise<void> | undefined;

function getPool(): Pool {
  if (pool) return pool;
  const { PLATFORM_DB_HOST, PLATFORM_DB_PORT, PLATFORM_DB_NAME, PLATFORM_DB_USER, PLATFORM_DB_PASSWORD } = process.env;
  if (!PLATFORM_DB_HOST || !PLATFORM_DB_NAME || !PLATFORM_DB_USER || !PLATFORM_DB_PASSWORD) {
    throw new Error("Platform database configuration is incomplete.");
  }
  pool = mysql.createPool({
    host: PLATFORM_DB_HOST,
    port: Number(PLATFORM_DB_PORT || "3306"),
    database: PLATFORM_DB_NAME,
    user: PLATFORM_DB_USER,
    password: PLATFORM_DB_PASSWORD,
    ssl: process.env.PLATFORM_DB_SSL === "true"
      ? {
          // MySQL's generated leaf certificate has no hostname SAN, so verify
          // against the pinned CA without hostname matching.
          ca: readFileSync(join(process.cwd(), "certs", "platform-db-ca.crt")),
          rejectUnauthorized: true,
          verifyIdentity: false,
        }
      : undefined,
    waitForConnections: true,
    connectionLimit: 5,
    connectTimeout: 5000,
    charset: "utf8mb4",
  });
  return pool;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getPool();
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_plans (
        id VARCHAR(100) PRIMARY KEY,
        name VARCHAR(160) NOT NULL,
        plan_json JSON NOT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_clients (
        id VARCHAR(100) PRIMARY KEY,
        clinic_name VARCHAR(255) NOT NULL,
        subdomain VARCHAR(190) NOT NULL,
        plan_id VARCHAR(100) NOT NULL,
        status VARCHAR(32) NOT NULL,
        client_json JSON NOT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_super_admin_clients_plan (plan_id),
        INDEX idx_super_admin_clients_subdomain (subdomain)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_meta (
        meta_key VARCHAR(100) PRIMARY KEY,
        meta_value VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_feature_classification (
        feature_key VARCHAR(100) PRIMARY KEY,
        is_core TINYINT(1) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_audit_logs (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        client_id VARCHAR(100) NULL,
        actor VARCHAR(190) NOT NULL,
        action VARCHAR(100) NOT NULL,
        summary VARCHAR(500) NOT NULL,
        details JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_sa_audit_client_created (client_id, created_at),
        INDEX idx_sa_audit_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await db.execute(`CREATE TABLE IF NOT EXISTS super_admin_user_requests (
        id CHAR(36) PRIMARY KEY,
        client_id VARCHAR(100) NOT NULL,
        requested_by VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        role VARCHAR(32) NOT NULL,
        title VARCHAR(255) NOT NULL DEFAULT '',
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMP NULL,
        resolved_by VARCHAR(190) NULL,
        created_user_id VARCHAR(64) NULL,
        INDEX idx_sa_user_requests_status (status, created_at),
        INDEX idx_sa_user_requests_client (client_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  await schemaReady;
}

function parseJson<T>(value: unknown): T {
  return (typeof value === "string" ? JSON.parse(value) : value) as T;
}

function encryptPlatformSecret(value: string): string {
  const configuredKey = process.env.PLATFORM_DATA_ENCRYPTION_KEY;
  if (!configuredKey) throw new Error("Platform data encryption is not configured.");
  const key = Buffer.from(configuredKey, "base64");
  if (key.length !== 32) throw new Error("Platform data encryption key must be 32 bytes encoded as base64.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

function decryptPlatformSecret(value: string): string {
  const configuredKey = process.env.PLATFORM_DATA_ENCRYPTION_KEY;
  if (!configuredKey) throw new Error("Platform data encryption is not configured.");
  const key = Buffer.from(configuredKey, "base64");
  if (key.length !== 32) throw new Error("Platform data encryption key must be 32 bytes encoded as base64.");
  const [version, ivValue, tagValue, cipherValue] = value.split(".");
  if (version !== "v1" || !ivValue || !tagValue || !cipherValue) throw new Error("Stored client database credential is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(cipherValue, "base64url")), decipher.final()]).toString("utf8");
}

export interface ManagedClientDatabaseConnection {
  client: ClientTenant;
  dbHost: string;
  dbPort: number;
  dbName: string;
  dbUsername: string;
  dbPassword: string;
}

function toManagedClientConnection(client: ClientTenant): ManagedClientDatabaseConnection | null {
  const encrypted = client.database.dbPasswordEncrypted;
  if (!encrypted || !client.database.dbHost || !client.database.dbName || !client.database.dbUsername) return null;
  return {
    client: omitClientDatabaseSecret(client),
    dbHost: client.database.dbHost,
    dbPort: Number(client.database.dbPort || "3306"),
    dbName: client.database.dbName,
    dbUsername: client.database.dbUsername,
    dbPassword: decryptPlatformSecret(encrypted),
  };
}

function omitClientDatabaseSecret(client: ClientTenant): ClientTenant {
  const { dbPassword, dbPasswordEncrypted, ...database } = client.database;
  return { ...client, database };
}

export async function readSuperAdminState(): Promise<StoredSuperAdminState> {
  await ensureSchema();
  const db = getPool();
  const [[planRows], [clientRows], [metaRows], [featureRows]] = await Promise.all([
    db.query("SELECT plan_json FROM super_admin_plans ORDER BY id"),
    db.query("SELECT client_json FROM super_admin_clients ORDER BY clinic_name"),
    db.query("SELECT meta_value FROM super_admin_meta WHERE meta_key = 'initialized' LIMIT 1"),
    db.query("SELECT feature_key, is_core FROM super_admin_feature_classification ORDER BY feature_key"),
  ]) as [any, any, any, any];
  const initialized = metaRows.length > 0 && metaRows[0].meta_value === "1";
  return {
    plans: planRows.length ? planRows.map((row: any) => parseJson<DynamicPlan>(row.plan_json)) : DEFAULT_DYNAMIC_PLANS,
    clients: clientRows.map((row: any) => omitClientDatabaseSecret(parseJson<ClientTenant>(row.client_json))),
    coreFeatureKeys: featureRows.length
      ? featureRows.filter((row: any) => Number(row.is_core) === 1).map((row: any) => row.feature_key as ExistingFeatureKey)
      : DEFAULT_CORE_FEATURE_KEYS,
    initialized,
  };
}

export async function writeCoreFeatureKeys(keys: ExistingFeatureKey[]): Promise<void> {
  await ensureSchema();
  const validKeys = new Set(EXISTING_FEATURES.map((feature) => feature.key));
  if (keys.some((key) => !validKeys.has(key)) || new Set(keys).size !== keys.length) {
    throw new Error("Invalid feature classification.");
  }
  const db = getPool();
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [existingRows] = await connection.query("SELECT feature_key, is_core FROM super_admin_feature_classification") as any;
    const previousKeys = existingRows.filter((row: any) => Number(row.is_core) === 1).map((row: any) => row.feature_key).sort();
    const nextKeys = [...keys].sort();
    await connection.query("DELETE FROM super_admin_feature_classification");
    for (const feature of EXISTING_FEATURES) {
      await connection.execute(
        "INSERT INTO super_admin_feature_classification (feature_key, is_core) VALUES (?, ?)",
        [feature.key, keys.includes(feature.key) ? 1 : 0]
      );
    }
    if (JSON.stringify(previousKeys) !== JSON.stringify(nextKeys)) {
      await connection.execute(
        "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (NULL, 'super-admin', 'features.classification_updated', 'Updated Core Practice feature classifications', ?)",
        [JSON.stringify({ coreFeatureKeys: nextKeys })]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function writeSuperAdminState(plans: DynamicPlan[], clients: ClientTenant[], onlyIfEmpty = false): Promise<boolean> {
  await ensureSchema();
  const db = getPool();
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [meta] = await connection.query("SELECT meta_value FROM super_admin_meta WHERE meta_key = 'initialized' FOR UPDATE") as any;
    if (onlyIfEmpty) {
      const [existingPlans] = await connection.query("SELECT id FROM super_admin_plans LIMIT 1 FOR UPDATE") as any;
      const [existingClients] = await connection.query("SELECT id FROM super_admin_clients LIMIT 1 FOR UPDATE") as any;
      if (meta.length || existingPlans.length || existingClients.length) {
        await connection.execute("INSERT INTO super_admin_meta (meta_key, meta_value) VALUES ('initialized', '1') ON DUPLICATE KEY UPDATE meta_value = '1'");
        await connection.commit();
        return false;
      }
    }
    const [existingClientRows] = await connection.query("SELECT id, client_json FROM super_admin_clients FOR UPDATE") as any;
    const [existingPlanRows] = await connection.query("SELECT id, plan_json FROM super_admin_plans FOR UPDATE") as any;
    const existingClients = new Map<string, ClientTenant>(existingClientRows.map((row: any) => [
      row.id,
      parseJson<ClientTenant>(row.client_json),
    ]));
    const existingPlans = new Map<string, DynamicPlan>(existingPlanRows.map((row: any) => [
      row.id,
      parseJson<DynamicPlan>(row.plan_json),
    ]));
    await connection.query("DELETE FROM super_admin_plans");
    await connection.query("DELETE FROM super_admin_clients");
    for (const plan of plans) {
      await connection.execute("INSERT INTO super_admin_plans (id, name, plan_json) VALUES (?, ?, ?)", [plan.id, plan.name, JSON.stringify(plan)]);
    }
    for (const client of clients) {
      const previous = existingClients.get(client.id);
      const plainPassword = client.database.dbPassword?.trim();
      const encryptedPassword = plainPassword
        ? encryptPlatformSecret(plainPassword)
        : previous?.database.dbPasswordEncrypted;
      const { dbPassword: _plainPassword, dbPasswordEncrypted: _incomingEncrypted, ...database } = client.database;
      const storedClient: ClientTenant = {
        ...client,
        database: {
          ...database,
          dbPasswordMasked: plainPassword ? "••••••••" : database.dbPasswordMasked || previous?.database.dbPasswordMasked || "Not configured",
          ...(encryptedPassword ? { dbPasswordEncrypted: encryptedPassword } : {}),
        },
      };
      await connection.execute(
        "INSERT INTO super_admin_clients (id, clinic_name, subdomain, plan_id, status, client_json) VALUES (?, ?, ?, ?, ?, ?)",
        [client.id, client.clinicName, client.subdomain, client.planId, client.status, JSON.stringify(storedClient)]
      );
    }
    const nextClientIds = new Set(clients.map((client) => client.id));
    for (const client of clients) {
      const previous = existingClients.get(client.id);
      if (!previous) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (?, 'super-admin', 'client.created', ?, ?)",
          [client.id, "Created clinic " + client.clinicName, JSON.stringify({ clinicName: client.clinicName })]
        );
        continue;
      }
      const fields = (["clinicName", "planId", "status", "featureOverrides", "subscription", "portalConfig"] as const)
        .filter((field) => JSON.stringify(previous[field] ?? null) !== JSON.stringify(client[field] ?? null));
      if (fields.length) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (?, 'super-admin', 'client.updated', ?, ?)",
          [client.id, "Updated " + client.clinicName + ": " + fields.join(", "), JSON.stringify({ fields })]
        );
      }
    }
    for (const previous of existingClients.values()) {
      if (!nextClientIds.has(previous.id)) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary) VALUES (?, 'super-admin', 'client.deleted', ?)",
          [previous.id, "Removed clinic " + previous.clinicName]
        );
      }
    }
    for (const plan of plans) {
      const previous = existingPlans.get(plan.id);
      if (!previous) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (NULL, 'super-admin', 'plan.created', ?, ?)",
          ["Created plan " + plan.name, JSON.stringify({ planId: plan.id })]
        );
      } else if (JSON.stringify(previous) !== JSON.stringify(plan)) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (NULL, 'super-admin', 'plan.updated', ?, ?)",
          ["Updated plan " + plan.name, JSON.stringify({ planId: plan.id })]
        );
      }
    }
    const planIds = new Set(plans.map((plan) => plan.id));
    for (const previous of existingPlans.values()) {
      if (!planIds.has(previous.id)) {
        await connection.execute(
          "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (NULL, 'super-admin', 'plan.deleted', ?, ?)",
          ["Deleted plan " + previous.name, JSON.stringify({ planId: previous.id })]
        );
      }
    }
    await connection.execute("INSERT INTO super_admin_meta (meta_key, meta_value) VALUES ('initialized', '1') ON DUPLICATE KEY UPDATE meta_value = '1'");
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function readPublicPlans(): Promise<DynamicPlan[]> {
  const state = await readSuperAdminState();
  return state.plans;
}

export async function recordSuperAdminAudit(input: {
  clientId?: string | null;
  actor?: string;
  action: string;
  summary: string;
  details?: Record<string, unknown>;
}) {
  await ensureSchema();
  await getPool().execute(
    "INSERT INTO super_admin_audit_logs (client_id, actor, action, summary, details) VALUES (?, ?, ?, ?, ?)",
    [input.clientId || null, input.actor || "super-admin", input.action, input.summary.slice(0, 500), input.details ? JSON.stringify(input.details) : null]
  );
}

export async function readSuperAdminAudit(input: { clientId?: string; limit?: number } = {}) {
  await ensureSchema();
  const limit = Math.max(1, Math.min(200, Math.floor(input.limit || 100)));
  const [rows] = await getPool().execute(
    "SELECT id, client_id, actor, action, summary, details, created_at FROM super_admin_audit_logs " +
      (input.clientId ? "WHERE client_id = ? " : "") +
      "ORDER BY created_at DESC, id DESC LIMIT " + limit,
    input.clientId ? [input.clientId] : []
  ) as any;
  return rows.map((row: any) => ({
    id: String(row.id),
    clientId: row.client_id || null,
    actor: row.actor,
    action: row.action,
    summary: row.summary,
    details: typeof row.details === "string" ? JSON.parse(row.details) : row.details,
    createdAt: row.created_at,
  }));
}

export type ClinicUserRequest = {
  id: string;
  clientId: string;
  clinicName: string;
  requestedBy: string;
  name: string;
  email: string;
  role: string;
  title: string;
  status: "pending" | "processing" | "approved" | "rejected";
  createdAt: string;
  createdUserId?: string;
};

function mapClinicUserRequest(row: any, clients: ClientTenant[]): ClinicUserRequest {
  const clientId = String(row.client_id);
  return {
    id: String(row.id), clientId,
    clinicName: clients.find((client) => client.id.toLowerCase() === clientId.toLowerCase())?.clinicName || clientId,
    requestedBy: String(row.requested_by), name: String(row.name), email: String(row.email),
    role: String(row.role), title: String(row.title || ""), status: row.status,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    createdUserId: row.created_user_id || undefined,
  };
}

export async function createClinicUserRequest(input: {
  clientId: string; requestedBy: string; name: string; email: string; role: string; title?: string;
}) {
  await ensureSchema();
  const id = randomUUID();
  const db = getPool();
  const [existing] = await db.execute(
    "SELECT id FROM super_admin_user_requests WHERE client_id = ? AND LOWER(email) = ? AND status IN ('pending', 'processing') LIMIT 1",
    [input.clientId, input.email.trim().toLowerCase()]
  ) as any;
  if (existing.length) throw new Error("A request for this email is already awaiting review.");
  await db.execute(
    "INSERT INTO super_admin_user_requests (id, client_id, requested_by, name, email, role, title) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [id, input.clientId, input.requestedBy, input.name.trim(), input.email.trim().toLowerCase(), input.role, (input.title || "").trim().slice(0, 255)]
  );
  return id;
}

export async function readClinicUserRequests(status?: "pending" | "processing") {
  await ensureSchema();
  const state = await readSuperAdminState();
  const [rows] = await getPool().execute(
    "SELECT * FROM super_admin_user_requests " + (status ? "WHERE status = ? " : "") + "ORDER BY created_at DESC",
    status ? [status] : []
  ) as any;
  return rows.map((row: any) => mapClinicUserRequest(row, state.clients));
}

export async function claimClinicUserRequest(id: string) {
  await ensureSchema();
  const [result] = await getPool().execute(
    "UPDATE super_admin_user_requests SET status = 'processing' WHERE id = ? AND status = 'pending'", [id]
  ) as any;
  if (!result.affectedRows) return null;
  const [rows] = await getPool().execute("SELECT * FROM super_admin_user_requests WHERE id = ? LIMIT 1", [id]) as any;
  const state = await readSuperAdminState();
  return rows[0] ? mapClinicUserRequest(rows[0], state.clients) : null;
}

export async function resolveClinicUserRequest(id: string, decision: "approved" | "rejected", userId?: string) {
  await ensureSchema();
  const [result] = await getPool().execute(
    "UPDATE super_admin_user_requests SET status = ?, resolved_at = CURRENT_TIMESTAMP, resolved_by = 'super-admin', created_user_id = ? WHERE id = ? AND status = 'processing'",
    [decision, userId || null, id]
  ) as any;
  return Number(result.affectedRows) > 0;
}

export async function releaseClinicUserRequest(id: string) {
  await ensureSchema();
  await getPool().execute("UPDATE super_admin_user_requests SET status = 'pending' WHERE id = ? AND status = 'processing'", [id]);
}

export async function rejectClinicUserRequest(id: string) {
  await ensureSchema();
  const [result] = await getPool().execute(
    "UPDATE super_admin_user_requests SET status = 'rejected', resolved_at = CURRENT_TIMESTAMP, resolved_by = 'super-admin' WHERE id = ? AND status = 'pending'", [id]
  ) as any;
  return Number(result.affectedRows) > 0;
}

export function managedClinicSessionId(clientId: string): string {
  return `tenant-${clientId.toLowerCase()}`;
}

export function clientIdFromManagedClinicSessionId(clinicId: string): string | null {
  const match = /^tenant-(clt-[a-z0-9-]{3,120})$/i.exec(clinicId);
  return match?.[1] || null;
}

export async function getManagedClientDatabaseById(clientId: string): Promise<ManagedClientDatabaseConnection | null> {
  await ensureSchema();
  const [rows] = await getPool().execute("SELECT client_json FROM super_admin_clients WHERE LOWER(id) = LOWER(?) LIMIT 1", [clientId]) as any;
  if (!rows.length) return null;
  return toManagedClientConnection(parseJson<ClientTenant>(rows[0].client_json));
}

export async function getManagedClientsByAdminEmail(email: string): Promise<ManagedClientDatabaseConnection[]> {
  await ensureSchema();
  const [rows] = await getPool().execute(
    "SELECT client_json FROM super_admin_clients WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(client_json, '$.email'))) = ?",
    [email.trim().toLowerCase()]
  ) as any;
  return rows
    .map((row: any) => toManagedClientConnection(parseJson<ClientTenant>(row.client_json)))
    .filter((item: ManagedClientDatabaseConnection | null): item is ManagedClientDatabaseConnection => item !== null);
}

export async function getManagedClientsWithDatabaseCredentials(): Promise<ManagedClientDatabaseConnection[]> {
  await ensureSchema();
  const [rows] = await getPool().execute("SELECT client_json FROM super_admin_clients ORDER BY clinic_name") as any;
  return rows
    .map((row: any) => toManagedClientConnection(parseJson<ClientTenant>(row.client_json)))
    .filter((item: ManagedClientDatabaseConnection | null): item is ManagedClientDatabaseConnection => item !== null);
}

export async function removeManagedClientRecord(clientId: string): Promise<void> {
  await ensureSchema();
  await getPool().execute("DELETE FROM super_admin_clients WHERE id = ?", [clientId]);
}

export async function createPendingClient(client: ClientTenant): Promise<void> {
  await ensureSchema();
  const db = getPool();
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    if (client.subdomain) {
      const [existing] = await connection.execute("SELECT id FROM super_admin_clients WHERE subdomain = ? LIMIT 1 FOR UPDATE", [client.subdomain]) as any;
      if (existing.length) throw new Error("This clinic subdomain is already registered.");
    }
    const [duplicateEmail] = await connection.execute(
      "SELECT id FROM super_admin_clients WHERE LOWER(JSON_UNQUOTE(JSON_EXTRACT(client_json, '$.email'))) = ? LIMIT 1 FOR UPDATE",
      [client.email.trim().toLowerCase()]
    ) as any;
    if (duplicateEmail.length) throw new Error("That clinic admin email is already assigned to a client.");
    const [plans] = await connection.query("SELECT id FROM super_admin_plans LIMIT 1") as any;
    if (!plans.length) {
      for (const plan of DEFAULT_DYNAMIC_PLANS) {
        await connection.execute("INSERT INTO super_admin_plans (id, name, plan_json) VALUES (?, ?, ?)", [plan.id, plan.name, JSON.stringify(plan)]);
      }
    }
    const plainPassword = client.database.dbPassword?.trim();
    const encryptedPassword = plainPassword ? encryptPlatformSecret(plainPassword) : undefined;
    const { dbPassword: _plainPassword, dbPasswordEncrypted: _incomingEncrypted, ...database } = client.database;
    const storedClient: ClientTenant = {
      ...client,
      database: {
        ...database,
        dbPasswordMasked: plainPassword ? "••••••••" : database.dbPasswordMasked || "Not configured",
        ...(encryptedPassword ? { dbPasswordEncrypted: encryptedPassword } : {}),
      },
    };
    await connection.execute(
      "INSERT INTO super_admin_clients (id, clinic_name, subdomain, plan_id, status, client_json) VALUES (?, ?, ?, ?, ?, ?)",
      [client.id, client.clinicName, client.subdomain, client.planId, client.status, JSON.stringify(storedClient)]
    );
    await connection.execute("INSERT INTO super_admin_meta (meta_key, meta_value) VALUES ('initialized', '1') ON DUPLICATE KEY UPDATE meta_value = '1'");
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
