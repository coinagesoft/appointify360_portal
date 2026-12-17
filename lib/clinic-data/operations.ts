import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { ClinicDataValidationError, ClinicDataNotFoundError, nowIso, text } from "./shared";

export interface ClinicStaffMember {
  id: string;
  name: string;
  jobTitle: string;
  department: string;
  phone: string;
  email: string;
  employmentType: string;
  startDate: string;
  monthlySalary: number;
  status: "Active" | "On leave" | "Inactive";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicExpense {
  id: string;
  date: string;
  category: string;
  description: string;
  vendor: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: "Paid" | "Pending";
  receiptReference: string;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface StaffRow extends RowDataPacket {
  id: string; name: string; job_title: string; department: string; phone: string; email: string;
  employment_type: string; start_date: string; monthly_salary: number | string; status: string;
  notes: string | null; created_at: string; updated_at: string;
}
interface ExpenseRow extends RowDataPacket {
  id: string; expense_date: string; category: string; description: string; vendor: string;
  amount: number | string; payment_method: string; payment_status: string; receipt_reference: string;
  notes: string | null; created_by: string; created_at: string; updated_at: string;
}

function mapStaff(row: StaffRow): ClinicStaffMember {
  return {
    id: row.id, name: row.name, jobTitle: row.job_title, department: row.department,
    phone: row.phone, email: row.email, employmentType: row.employment_type,
    startDate: row.start_date, monthlySalary: Number(row.monthly_salary) || 0,
    status: row.status as ClinicStaffMember["status"], notes: row.notes || "",
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}
function mapExpense(row: ExpenseRow): ClinicExpense {
  return {
    id: row.id, date: row.expense_date, category: row.category, description: row.description,
    vendor: row.vendor, amount: Number(row.amount) || 0, paymentMethod: row.payment_method,
    paymentStatus: row.payment_status as ClinicExpense["paymentStatus"],
    receiptReference: row.receipt_reference, notes: row.notes || "", createdBy: row.created_by,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export async function listClinicStaff(pool: Pool) {
  const [rows] = await pool.query<StaffRow[]>("SELECT * FROM clinic_staff_directory ORDER BY status = 'Active' DESC, name ASC");
  return rows.map(mapStaff);
}

export async function deleteClinicStaff(pool: Pool, id: string) {
  const [result] = await pool.execute("DELETE FROM clinic_staff_directory WHERE id = ?", [id]);
  if (!(result as { affectedRows?: number }).affectedRows) throw new ClinicDataNotFoundError("Staff member not found.");
}

export async function saveClinicStaff(pool: Pool, input: Record<string, unknown>) {
  const id = text(input.id, 64) || randomUUID();
  const name = text(input.name, 180);
  const jobTitle = text(input.jobTitle, 120);
  const department = text(input.department, 100);
  const phone = text(input.phone, 32);
  const email = text(input.email, 255).toLowerCase();
  const employmentType = text(input.employmentType, 32) || "Full-time";
  const startDate = text(input.startDate, 10);
  const status = text(input.status, 24) || "Active";
  const monthlySalary = Number(input.monthlySalary || 0);
  const notes = text(input.notes, 4000);
  if (!name || !jobTitle) throw new ClinicDataValidationError("Enter the staff member's name and job title.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ClinicDataValidationError("Enter a valid staff email address.");
  if (!Number.isFinite(monthlySalary) || monthlySalary < 0 || monthlySalary > 999999999) throw new ClinicDataValidationError("Enter a valid monthly salary.");
  if (!["Full-time", "Part-time", "Contract", "Locum"].includes(employmentType)) throw new ClinicDataValidationError("Choose a valid employment type.");
  if (!["Active", "On leave", "Inactive"].includes(status)) throw new ClinicDataValidationError("Choose a valid staff status.");
  const now = nowIso();
  const [existing] = await pool.execute<RowDataPacket[]>("SELECT id, created_at FROM clinic_staff_directory WHERE id = ? LIMIT 1", [id]);
  await pool.execute(
    `INSERT INTO clinic_staff_directory
      (id,name,job_title,department,phone,email,employment_type,start_date,monthly_salary,status,notes,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE
      name=VALUES(name),job_title=VALUES(job_title),department=VALUES(department),phone=VALUES(phone),email=VALUES(email),
      employment_type=VALUES(employment_type),start_date=VALUES(start_date),monthly_salary=VALUES(monthly_salary),
      status=VALUES(status),notes=VALUES(notes),updated_at=VALUES(updated_at)`,
    [id,name,jobTitle,department,phone,email,employmentType,startDate,monthlySalary,status,notes,
      existing[0]?.created_at || now,now]
  );
  const [rows] = await pool.execute<StaffRow[]>("SELECT * FROM clinic_staff_directory WHERE id = ?", [id]);
  return mapStaff(rows[0]);
}

export async function listClinicExpenses(pool: Pool) {
  const [rows] = await pool.query<ExpenseRow[]>("SELECT * FROM clinic_expenses ORDER BY expense_date DESC, created_at DESC");
  return rows.map(mapExpense);
}

export async function saveClinicExpense(pool: Pool, input: Record<string, unknown>, createdBy: string) {
  const id = text(input.id, 64) || randomUUID();
  const date = text(input.date, 10);
  const category = text(input.category, 80);
  const description = text(input.description, 255);
  const vendor = text(input.vendor, 180);
  const amount = Number(input.amount);
  const paymentMethod = text(input.paymentMethod, 40) || "Bank transfer";
  const paymentStatus = text(input.paymentStatus, 24) || "Paid";
  const receiptReference = text(input.receiptReference, 120);
  const notes = text(input.notes, 4000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || !description) throw new ClinicDataValidationError("Enter an expense date, category, and description.");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999) throw new ClinicDataValidationError("Enter an expense amount greater than zero.");
  if (!["Paid", "Pending"].includes(paymentStatus)) throw new ClinicDataValidationError("Choose a valid payment status.");
  const now = nowIso();
  const [existing] = await pool.execute<RowDataPacket[]>("SELECT id, created_at, created_by FROM clinic_expenses WHERE id = ? LIMIT 1", [id]);
  await pool.execute(
    `INSERT INTO clinic_expenses
      (id,expense_date,category,description,vendor,amount,payment_method,payment_status,receipt_reference,notes,created_by,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE
      expense_date=VALUES(expense_date),category=VALUES(category),description=VALUES(description),vendor=VALUES(vendor),
      amount=VALUES(amount),payment_method=VALUES(payment_method),payment_status=VALUES(payment_status),
      receipt_reference=VALUES(receipt_reference),notes=VALUES(notes),updated_at=VALUES(updated_at)`,
    [id,date,category,description,vendor,amount,paymentMethod,paymentStatus,receiptReference,notes,
      existing[0]?.created_by || createdBy,existing[0]?.created_at || now,now]
  );
  const [rows] = await pool.execute<ExpenseRow[]>("SELECT * FROM clinic_expenses WHERE id = ?", [id]);
  return mapExpense(rows[0]);
}

export async function deleteClinicExpense(pool: Pool, id: string) {
  const [result] = await pool.execute("DELETE FROM clinic_expenses WHERE id = ?", [id]);
  if (!(result as { affectedRows?: number }).affectedRows) throw new ClinicDataNotFoundError("Expense not found.");
}
