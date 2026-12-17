import "server-only";

function toIndianInternationalNumber(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (!/^91[6-9]\d{9}$/.test(digits)) {
    throw new Error("Patient phone number must be a valid Indian mobile number.");
  }
  return digits;
}

function displayAppointmentDate(date: string, time: string) {
  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return `${dateLabel}, ${time}`;
  const timeLabel = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(2000, 0, 1, hours, minutes));
  return `${dateLabel} at ${timeLabel}`;
}

export async function sendAppointmentSms(input: {
  patientPhone: string;
  patientName: string;
  date: string;
  time: string;
  clinicId: string;
}) {
  const authkey = process.env.MSG91_AUTHKEY;
  const templateId = process.env.MSG91_SMS_TEMPLATE_ID;
  if (!authkey || !templateId) throw new Error("MSG91 SMS auth key or template ID is not configured.");

  const response = await fetch("https://control.msg91.com/api/v5/flow", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", authkey },
    body: JSON.stringify({
      template_id: templateId,
      short_url: "0",
      realTimeResponse: "1",
      recipients: [{
        mobiles: toIndianInternationalNumber(input.patientPhone),
        name: input.patientName,
        date: displayAppointmentDate(input.date, input.time),
      }],
      clientId: input.clinicId,
    }),
    cache: "no-store",
  });

  const responseText = await response.text();
  type Msg91SmsResponse = { type?: string; message?: string };
  let result: Msg91SmsResponse | null = null;
  try { result = JSON.parse(responseText) as Msg91SmsResponse; }
  catch { /* Preserve provider text for diagnostics below. */ }
  if (!response.ok || result?.type === "error") {
    throw new Error(`MSG91 SMS request failed (${response.status}): ${(result?.message || responseText || "No response body").slice(0, 500)}`);
  }
}
