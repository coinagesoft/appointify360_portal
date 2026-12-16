import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { getManagedClientDatabaseById, recordSuperAdminAudit } from "@/lib/super-admin-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function identifier(value: string) {
  const quote = String.fromCharCode(96);
  return quote + value.replaceAll(quote, quote + quote) + quote;
}

export async function GET(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const clientId = new URL(request.url).searchParams.get("clientId")?.trim() || "";
  if (!clientId) return NextResponse.json({ error: "clientId is required." }, { status: 400 });
  const managed = await getManagedClientDatabaseById(clientId);
  if (!managed) return NextResponse.json({ error: "Clinic database is not configured." }, { status: 404 });
  const pool = mysql.createPool({
    host: managed.dbHost, port: managed.dbPort, user: managed.dbUsername, password: managed.dbPassword,
    database: managed.dbName, waitForConnections: true, connectionLimit: 1, connectTimeout: 7000, charset: "utf8mb4",
  });
  try {
    const [tableRows] = await pool.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME") as any;
    const lines = ["-- Appointify clinic backup: " + managed.client.clinicName, "-- Generated: " + new Date().toISOString(), "SET FOREIGN_KEY_CHECKS=0;"];
    for (const tableRow of tableRows) {
      const table = String(tableRow.TABLE_NAME);
      const [createRows] = await pool.query("SHOW CREATE TABLE " + identifier(table)) as any;
      const createStatement = createRows[0]?.["Create Table"];
      if (typeof createStatement !== "string") continue;
      lines.push("DROP TABLE IF EXISTS " + identifier(table) + ";", createStatement + ";");
      const [columns] = await pool.execute(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
        [table]
      ) as any;
      const columnNames = columns.map((column: any) => identifier(String(column.COLUMN_NAME)));
      const [rows] = await pool.query("SELECT * FROM " + identifier(table)) as any;
      for (const row of rows) {
        const values = columns.map((column: any) => mysql.escape(row[column.COLUMN_NAME]));
        lines.push("INSERT INTO " + identifier(table) + " (" + columnNames.join(", ") + ") VALUES (" + values.join(", ") + ");");
      }
    }
    lines.push("SET FOREIGN_KEY_CHECKS=1;");
    await recordSuperAdminAudit({ clientId, action: "database.backup_exported", summary: "Super Admin downloaded a clinic database backup" }).catch(() => undefined);
    const filename = "appointify-" + clientId.toLowerCase() + "-" + new Date().toISOString().slice(0, 10) + ".sql";
    return new Response(lines.join("\n"), { headers: {
      "Content-Type": "application/sql; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"" + filename + "\"",
      "Cache-Control": "no-store",
    } });
  } catch (error) {
    console.error("[super-admin] Clinic database backup export failed", error);
    return NextResponse.json({ error: "Could not export clinic database backup." }, { status: 503 });
  } finally { await pool.end(); }
}
