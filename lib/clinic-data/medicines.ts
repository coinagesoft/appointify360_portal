import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { MedicineInventoryItem } from "@/components/admin/types";
import { ClinicDataNotFoundError, ClinicDataValidationError, dateOnly, nowIso, text } from "./shared";
import type { ClinicDoctorProfile } from "./shared";

function mapMedicine(row: RowDataPacket): MedicineInventoryItem {
  const tracked = row.inventory_id !== null && row.inventory_id !== undefined;
  const stock = Number(row.current_stock) || 0;
  const reorderLevel = Number(row.reorder_level) || 0;
  const status = !tracked
    ? "Not Tracked"
    : stock <= 0
      ? "Out of Stock"
      : stock <= reorderLevel
        ? "Low Stock"
        : "In Stock";
  return {
    id: row.id,
    name: row.name,
    genericName: row.notes || "",
    notes: row.notes || "",
    category: row.category || "General",
    form: row.form || "",
    potency: row.potency || "",
    currentStock: stock,
    unitPrice: Number(row.unit_price) || 0,
    reorderLevel,
    status,
    lastRestocked: row.last_restocked || undefined,
  };
}

export async function listMedicines(pool: Pool) {
  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT m.id, m.name, m.potency, m.form, m.category, m.notes,
      i.medicine_id AS inventory_id, i.current_stock, i.unit_price,
      i.reorder_level, i.last_restocked
    FROM medicines m
    LEFT JOIN clinic_medicine_inventory i ON i.medicine_id = m.id
    ORDER BY m.name ASC
  `);
  return rows.map(mapMedicine);
}

export async function saveMedicine(pool: Pool, input: Record<string, unknown>) {
  const id = text(input.id, 64) || randomUUID();
  const name = text(input.name, 255);
  if (!name) throw new ClinicDataValidationError("Medicine name is required.");
  const createdAt = nowIso();
  const inventoryTracked =
    input.status !== "Not Tracked" &&
    (input.currentStock !== undefined ||
      input.unitPrice !== undefined ||
      input.reorderLevel !== undefined);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO medicines (id, name, potency, form, category, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), potency = VALUES(potency),
        form = VALUES(form), category = VALUES(category), notes = VALUES(notes), updated_at = VALUES(updated_at)`,
      [
        id,
        name,
        text(input.potency, 255),
        text(input.form, 100),
        text(input.category, 150) || "General",
        text(input.notes, 4000) || null,
        createdAt,
        createdAt,
      ]
    );
    if (inventoryTracked) {
      await connection.execute(
        `INSERT INTO clinic_medicine_inventory (
          medicine_id, current_stock, unit_price, reorder_level, last_restocked, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE current_stock = VALUES(current_stock),
          unit_price = VALUES(unit_price), reorder_level = VALUES(reorder_level),
          last_restocked = VALUES(last_restocked), updated_at = VALUES(updated_at)`,
        [
          id,
          Math.max(0, Number(input.currentStock) || 0),
          Math.max(0, Number(input.unitPrice) || 0),
          Math.max(0, Number(input.reorderLevel) || 0),
          text(input.lastRestocked, 64) || null,
          createdAt,
        ]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT m.id, m.name, m.potency, m.form, m.category, m.notes,
      i.medicine_id AS inventory_id, i.current_stock, i.unit_price,
      i.reorder_level, i.last_restocked
     FROM medicines m LEFT JOIN clinic_medicine_inventory i ON i.medicine_id = m.id
     WHERE m.id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) throw new Error("The medicine could not be saved.");
  return mapMedicine(rows[0]);
}

export async function listMedicineCategories(pool: Pool) {
  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT c.id, c.name, c.description, COUNT(m.id) AS medicine_count
    FROM medicine_categories c
    LEFT JOIN medicines m ON m.category = c.name
    GROUP BY c.id, c.name, c.description
    ORDER BY c.name ASC
  `);
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: String(row.description || ""),
    medicineCount: Number(row.medicine_count) || 0,
  }));
}

export async function listClinicDoctors(pool: Pool, doctorSlug?: string) {
  const [rows] = doctorSlug
    ? await pool.execute<RowDataPacket[]>(
        `SELECT id, name, doctor_slug FROM admin_users
         WHERE active = 1 AND role = 'doctor' AND doctor_slug = ? LIMIT 1`,
        [doctorSlug]
      )
    : await pool.execute<RowDataPacket[]>(`
        SELECT id, name, doctor_slug FROM admin_users
        WHERE active = 1 AND role = 'doctor' AND doctor_slug IS NOT NULL AND doctor_slug <> ''
        ORDER BY name ASC
      `);
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.doctor_slug),
  } satisfies ClinicDoctorProfile));
}

export async function saveMedicineCategory(
  pool: Pool,
  input: Record<string, unknown>,
  isUpdate = false
) {
  const id = text(input.id, 64) || `CAT-${randomUUID()}`;
  const name = text(input.name, 150);
  if (!name) throw new ClinicDataValidationError("Category name is required.");
  const description = text(input.description, 2000);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (isUpdate) {
      const [existing] = await connection.execute<RowDataPacket[]>(
        `SELECT name FROM medicine_categories WHERE id = ? LIMIT 1`,
        [id]
      );
      if (!existing[0]) throw new ClinicDataNotFoundError("Medicine category not found.");
      const oldName = String(existing[0].name);
      await connection.execute(
        `UPDATE medicine_categories SET name = ?, description = ?, updated_at = ? WHERE id = ?`,
        [name, description, nowIso(), id]
      );
      if (oldName !== name) {
        await connection.execute(`UPDATE medicines SET category = ? WHERE category = ?`, [
          name,
          oldName,
        ]);
      }
    } else {
      await connection.execute(
        `INSERT INTO medicine_categories (id, name, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [id, name, description, nowIso(), nowIso()]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return { id, name, description };
}

export async function deleteMedicine(pool: Pool, id: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(`DELETE FROM clinic_medicine_inventory WHERE medicine_id = ?`, [id]);
    const [result] = await connection.execute<ResultSetHeader>(
      `DELETE FROM medicines WHERE id = ?`,
      [id]
    );
    await connection.commit();
    return result.affectedRows > 0;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function deleteMedicineCategory(pool: Pool, id: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT name FROM medicine_categories WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!rows[0]) {
      await connection.rollback();
      return false;
    }
    await connection.execute(`UPDATE medicines SET category = 'General' WHERE category = ?`, [
      rows[0].name,
    ]);
    await connection.execute(`DELETE FROM medicine_categories WHERE id = ?`, [id]);
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
