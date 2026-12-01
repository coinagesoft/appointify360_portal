import { Appointment, PatientRecord } from "./types";

export function patientFromAppointment(
  appointment: Appointment,
  patients: PatientRecord[],
  appointments: Appointment[]
): PatientRecord {
  const savedPatient = patients.find(
    (patient) =>
      (appointment.patientEmail &&
        patient.email.toLowerCase() === appointment.patientEmail.toLowerCase()) ||
      (appointment.patientPhone && patient.phone === appointment.patientPhone)
  );
  if (savedPatient) return savedPatient;

  const relatedAppointments = appointments.filter(
    (item) =>
      (appointment.patientEmail &&
        item.patientEmail?.toLowerCase() === appointment.patientEmail.toLowerCase()) ||
      (appointment.patientPhone && item.patientPhone === appointment.patientPhone)
  );
  const completedAppointments = relatedAppointments
    .filter((item) => item.status === "completed")
    .sort((left, right) => right.date.localeCompare(left.date));

  return {
    id: "",
    name: appointment.patientName,
    phone: appointment.patientPhone,
    email: appointment.patientEmail || "",
    age: appointment.patientAge || 0,
    gender: appointment.patientGender || "Not recorded",
    bloodGroup: "",
    address: "",
    lastVisitDate: completedAppointments[0]?.date || "",
    totalVisits: completedAppointments.length,
    outstandingBalance: relatedAppointments.reduce(
      (total, item) =>
        total + (item.paymentStatus === "pending" ? item.fee : 0),
      0
    ),
    vitalsHistory: [],
    medicalHistory: {
      allergies: [],
      chronicConditions: [],
      pastSurgeries: [],
      familyHistory: [],
      lifestyleHabits: [],
      currentMedications: [],
      bloodGroup: "",
    },
    visitNotes: [],
  };
}
