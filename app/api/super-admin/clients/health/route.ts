import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { getManagedClientDatabaseById, recordSuperAdminAudit } from "@/lib/super-admin-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const clientId = new URL(request.url).searchParams.get("clientId")?.trim() || "";
  if (!clientId) return NextResponse.json({ error: "clientId is required." }, { status: 400 });
  const managed = await getManagedClientDatabaseById(clientId);
  if (!managed) return NextResponse.json({ error: "Clinic database is not configured." }, { status: 404 });
  const started = Date.now();
  const pool = mysql.createPool({
    host: managed.dbHost, port: managed.dbPort, user: managed.dbUsername, password: managed.dbPassword,
    database: managed.dbName, waitForConnections: true, connectionLimit: 1, connectTimeout: 7000, charset: "utf8mb4",
  });
  try {
    await pool.query("SELECT 1");
    const [rows] = await pool.execute(
      "SELECT COUNT(*) AS table_count, COALESCE(SUM(DATA_LENGTH + INDEX_LENGTH), 0) AS bytes FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()"
    ) as any;
    const result = {
      status: "healthy",
      latencyMs: Date.now() - started,
      tableCount: Number(rows[0]?.table_count || 0),
      sizeBytes: Number(rows[0]?.bytes || 0),
      checkedAt: new Date().toISOString(),
    };
    await recordSuperAdminAudit({ clientId, action: "database.health_checked", summary: "Super Admin checked clinic database health" }).catch(() => undefined);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[super-admin] Clinic database health check failed", error);
    return NextResponse.json({
      status: "unhealthy",
      latencyMs: Date.now() - started,
      checkedAt: new Date().toISOString(),
      error: "Database connection failed. Verify host, credentials, network access, and database availability.",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally { await pool.end(); }
}
