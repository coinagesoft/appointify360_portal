import "server-only";
import type { Pool, RowDataPacket } from "mysql2/promise";

async function ensureColumn(
  pool: Pool,
  table: string,
  column: string,
  definition: string
) {
  const [columns] = await pool.query<RowDataPacket[]>(
    `SHOW COLUMNS FROM \`${table}\` LIKE ?`,
    [column]
  );
  if (columns.length === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

export async function initializeSchema(pool: Pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS appointments (
      id VARCHAR(64) PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      email VARCHAR(255) NOT NULL,
      age INT NOT NULL DEFAULT 0,
      reason TEXT NOT NULL,
      appointment_date VARCHAR(16) NOT NULL,
      appointment_time VARCHAR(16) NOT NULL,
      message TEXT NULL,
      meet_link TEXT NULL,
      google_event_id VARCHAR(255) NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'confirmed',
      payment_status VARCHAR(32) NOT NULL DEFAULT 'paid',
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(32) NOT NULL DEFAULT 'Razorpay',
      payment_id VARCHAR(255) NULL,
      paid_at VARCHAR(64) NULL,
      notes TEXT NULL,
      consultation_type VARCHAR(32) NULL,
      location VARCHAR(255) NULL,
      doctor_slug VARCHAR(64) NULL,
      doctor_name VARCHAR(255) NULL,
      visit_type VARCHAR(20) NULL,
      form_responses LONGTEXT NULL,
      created_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS patients (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      age INT NOT NULL DEFAULT 0,
      total_bookings INT NOT NULL DEFAULT 0,
      total_paid DECIMAL(10,2) NOT NULL DEFAULT 0,
      last_visit_date VARCHAR(16) NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      payment_id VARCHAR(128) NOT NULL UNIQUE,
      appointment_id VARCHAR(64) NOT NULL,
      patient_name VARCHAR(255) NOT NULL,
      patient_email VARCHAR(255) NOT NULL,
      patient_phone VARCHAR(32) NOT NULL,
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(64) NOT NULL DEFAULT 'Razorpay',
      payment_status VARCHAR(32) NOT NULL DEFAULT 'paid',
      paid_at VARCHAR(64) NOT NULL,
      INDEX idx_payment_appt (appointment_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS medicines (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      potency VARCHAR(255) DEFAULT '',
      form VARCHAR(100) DEFAULT 'Dilution',
      category VARCHAR(150) DEFAULT '',
      notes TEXT,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL,
      INDEX idx_med_name (name),
      INDEX idx_med_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS medicine_categories (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(150) NOT NULL UNIQUE,
      description TEXT,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id VARCHAR(64) PRIMARY KEY,
      appointment_id VARCHAR(64) NOT NULL UNIQUE,
      patient_name VARCHAR(255) NOT NULL,
      patient_email VARCHAR(255) NOT NULL,
      patient_phone VARCHAR(32) NOT NULL,
      patient_age INT NOT NULL DEFAULT 0,
      prescription_date VARCHAR(16) NOT NULL,
      diagnosis TEXT,
      medicines LONGTEXT,
      advice TEXT,
      follow_up VARCHAR(255),
      follow_up_date VARCHAR(16) NULL,
      follow_up_instructions TEXT NULL,
      letterhead_json LONGTEXT NULL,
      template VARCHAR(24) NULL,
      emailed_at VARCHAR(64) NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_settings (
      id INT PRIMARY KEY,
      slot_duration INT NOT NULL DEFAULT 45,
      buffer_time INT NOT NULL DEFAULT 0,
      sessions LONGTEXT NULL,
      weekly LONGTEXT NULL,
      locations LONGTEXT NULL,
      booking_form LONGTEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS doctor_availability (
      id VARCHAR(64) PRIMARY KEY,
      override_date VARCHAR(16) NOT NULL,
      override_type VARCHAR(32) NOT NULL,
      blocked_slots TEXT NULL,
      reason VARCHAR(255) NOT NULL DEFAULT '',
      doctor_slug VARCHAR(64) NULL,
      created_at VARCHAR(64) NOT NULL,
      INDEX idx_override_date (override_date),
      INDEX idx_override_doctor (doctor_slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS doctor_clinic_settings (
      doctor_slug VARCHAR(64) PRIMARY KEY,
      slot_duration INT NOT NULL DEFAULT 45,
      buffer_time INT NOT NULL DEFAULT 0,
      sessions TEXT NULL,
      weekly LONGTEXT NULL,
      locations TEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_patient_details (
      patient_id INT PRIMARY KEY,
      gender VARCHAR(32) NULL,
      blood_group VARCHAR(16) NULL,
      address TEXT NULL,
      vitals_history LONGTEXT NULL,
      medical_history LONGTEXT NULL,
      visit_notes LONGTEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_pathology_samples (
      id VARCHAR(64) PRIMARY KEY,
      sample_json LONGTEXT NOT NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_medicine_inventory (
      medicine_id VARCHAR(64) PRIMARY KEY,
      current_stock INT NULL,
      unit_price DECIMAL(10,2) NULL,
      reorder_level INT NULL,
      last_restocked VARCHAR(64) NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_whatsapp_auth (
      record_key VARCHAR(512) NOT NULL PRIMARY KEY,
      encrypted_value LONGTEXT NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_staff_directory (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(180) NOT NULL,
      job_title VARCHAR(120) NOT NULL,
      department VARCHAR(100) NOT NULL DEFAULT '',
      phone VARCHAR(32) NOT NULL DEFAULT '',
      email VARCHAR(255) NOT NULL DEFAULT '',
      employment_type VARCHAR(32) NOT NULL DEFAULT 'Full-time',
      start_date VARCHAR(16) NOT NULL DEFAULT '',
      monthly_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      status VARCHAR(24) NOT NULL DEFAULT 'Active',
      notes TEXT NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL,
      INDEX idx_clinic_staff_status (status),
      INDEX idx_clinic_staff_department (department)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_expenses (
      id VARCHAR(64) PRIMARY KEY,
      expense_date VARCHAR(16) NOT NULL,
      category VARCHAR(80) NOT NULL,
      description VARCHAR(255) NOT NULL,
      vendor VARCHAR(180) NOT NULL DEFAULT '',
      amount DECIMAL(12,2) NOT NULL,
      payment_method VARCHAR(40) NOT NULL DEFAULT 'Bank transfer',
      payment_status VARCHAR(24) NOT NULL DEFAULT 'Paid',
      receipt_reference VARCHAR(120) NOT NULL DEFAULT '',
      notes TEXT NULL,
      created_by VARCHAR(180) NOT NULL DEFAULT '',
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL,
      INDEX idx_clinic_expenses_date (expense_date),
      INDEX idx_clinic_expenses_category (category),
      INDEX idx_clinic_expenses_status (payment_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn(pool, "appointments", "consultation_type", "VARCHAR(32) NULL");
  await ensureColumn(pool, "appointments", "location", "VARCHAR(255) NULL");
  await ensureColumn(pool, "appointments", "doctor_slug", "VARCHAR(64) NULL");
  await ensureColumn(pool, "appointments", "doctor_name", "VARCHAR(255) NULL");
  await ensureColumn(pool, "appointments", "visit_type", "VARCHAR(20) NULL");
  await ensureColumn(pool, "appointments", "form_responses", "LONGTEXT NULL");
  await ensureColumn(pool, "prescriptions", "follow_up_date", "VARCHAR(16) NULL");
  await ensureColumn(pool, "prescriptions", "follow_up_instructions", "TEXT NULL");
  await ensureColumn(pool, "prescriptions", "letterhead_json", "LONGTEXT NULL");
  await ensureColumn(pool, "prescriptions", "template", "VARCHAR(24) NULL");
  await ensureColumn(pool, "prescriptions", "emailed_at", "VARCHAR(64) NULL");
  await ensureColumn(pool, "doctor_availability", "doctor_slug", "VARCHAR(64) NULL");
  await ensureColumn(pool, "clinic_settings", "sessions", "LONGTEXT NULL");
  await ensureColumn(pool, "clinic_settings", "weekly", "LONGTEXT NULL");
  await ensureColumn(pool, "clinic_settings", "locations", "LONGTEXT NULL");
  await ensureColumn(pool, "clinic_settings", "booking_form", "LONGTEXT NULL");
  await ensureColumn(pool, "doctor_clinic_settings", "weekly", "LONGTEXT NULL");
  await ensureColumn(pool, "doctor_clinic_settings", "locations", "TEXT NULL");
}
