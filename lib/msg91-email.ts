import "server-only";

type BookingConfirmation = {
  clinicName: string;
  patientName: string;
  patientEmail: string;
  doctorName: string;
  date: string;
  time: string;
  bookingId: string;
  address: string;
  clinicPhone: string;
  manageLink: string;
};

type EmailAttachment = { file: string; fileName: string };

function displayDate(isoDate: string) {
  const date = new Date(`${isoDate}T12:00:00`);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function displayTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const date = new Date(2000, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(date);
}

async function sendTemplateEmail(input: {
  recipientEmail: string;
  recipientName: string;
  templateId: string;
  variables: Record<string, string>;
  attachments?: EmailAttachment[];
}) {
  const authkey = process.env.MSG91_AUTHKEY;
  const fromEmail = process.env.MSG91_EMAIL_FROM;
  const domain = process.env.MSG91_EMAIL_DOMAIN;
  if (!authkey || !fromEmail || !domain || !input.templateId) {
    throw new Error("MSG91 email configuration is incomplete.");
  }

  const response = await fetch("https://control.msg91.com/api/v5/email/send", {
    method: "POST",
    headers: { accept: "application/json", "Content-Type": "application/json", authkey },
    body: JSON.stringify({
      recipients: [{
        to: [{ email: input.recipientEmail, name: input.recipientName }],
        variables: input.variables,
      }],
      from: { email: fromEmail },
      domain,
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
      template_id: input.templateId,
    }),
    cache: "no-store",
  });

  const responseText = await response.text();
  type Msg91EmailResponse = { status?: string; hasError?: boolean; message?: string; errors?: unknown };
  let result: Msg91EmailResponse | null = null;
  try { result = JSON.parse(responseText) as Msg91EmailResponse; }
  catch { /* Keep the raw provider response in the error below. */ }
  if (!response.ok || result?.hasError === true || result?.status === "error") {
    const detail = [result?.message, result?.errors ? JSON.stringify(result.errors) : "", responseText]
      .filter(Boolean)
      .join(" | ");
    throw new Error(`MSG91 email request failed (${response.status}): ${(detail || "No response body").slice(0, 800)}`);
  }
}

export async function sendBookingConfirmationEmail(booking: BookingConfirmation) {
  const templateId = process.env.MSG91_EMAIL_TEMPLATE_ID;
  if (!templateId) throw new Error("MSG91 booking email template is not configured.");
  await sendTemplateEmail({
    recipientEmail: booking.patientEmail,
    recipientName: booking.patientName,
    templateId,
    variables: {
      clinic_name: booking.clinicName,
      patient_name: booking.patientName,
      doctor_name: booking.doctorName,
      appointment_day: new Intl.DateTimeFormat("en-IN", { weekday: "long" }).format(new Date(`${booking.date}T12:00:00`)),
      appointment_date: displayDate(booking.date),
      slot_time: displayTime(booking.time),
      booking_id: booking.bookingId,
      clinic_address: booking.address,
      clinic_phone: booking.clinicPhone,
      manage_link: booking.manageLink,
    },
  });
}

export async function sendAppointmentConfirmationEmail(input: {
  clinicName: string;
  patientName: string;
  patientEmail: string;
  doctorName: string;
  date: string;
  time: string;
  bookingId: string;
  address?: string;
  clinicPhone?: string;
}) {
  const host = process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//, "").replace(/\/$/, "") || "appointify360.com";
  await sendBookingConfirmationEmail({
    ...input,
    address: input.address || "",
    clinicPhone: input.clinicPhone || "",
    manageLink: `https://${host}`,
  });
}

export async function sendPrescriptionEmail(input: {
  patientEmail: string;
  patientName: string;
  clinicName: string;
  doctorName: string;
  date: string;
  diagnosis: string;
  prescriptionPdfBase64: string;
}) {
  const templateId = process.env.MSG91_PRESCRIPTION_TEMPLATE_ID;
  if (!templateId) throw new Error("MSG91 prescription email template is not configured.");
  await sendTemplateEmail({
    recipientEmail: input.patientEmail,
    recipientName: input.patientName,
    templateId,
    variables: {
      patient_name: input.patientName,
      clinic_name: input.clinicName,
      doctor_name: input.doctorName,
      visit_date: displayDate(input.date),
    },
    attachments: [{
      file: `data:application/pdf;base64,${input.prescriptionPdfBase64}`,
      fileName: `prescription-${input.date}.pdf`,
    }],
  });
}
