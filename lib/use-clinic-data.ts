"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Appointment,
  MedicineInventoryItem,
  PathologySample,
  PatientRecord,
  PrescriptionRecord,
  RevenueSummary,
} from "@/components/admin/types";
import type {
  AvailabilityOverride,
  ClinicDoctorProfile,
  ClinicSettingsData,
} from "@/lib/clinic-data";

interface ClinicBootstrap {
  appointments: Appointment[];
  patients: PatientRecord[];
  medicines: MedicineInventoryItem[];
  medicineCategories: { id: string; name: string; description: string; medicineCount: number }[];
  pathologySamples: PathologySample[];
  revenueSummary: RevenueSummary | null;
  clinicSettings: ClinicSettingsData | null;
  availabilityOverrides: AvailabilityOverride[];
  doctors: ClinicDoctorProfile[];
  clinic: string;
  user: { name: string; role: string; doctorSlug: string | null };
}

export type ClinicDataScope =
  | "overview"
  | "appointments"
  | "patients"
  | "payments"
  | "availability"
  | "medicines"
  | "pathology";

type ClinicDataResource =
  | "appointments"
  | "patients"
  | "payments"
  | "pathology"
  | "medicines"
  | "medicineCategories"
  | "doctors"
  | "availability";

const EMPTY_CLINIC_DATA: ClinicBootstrap = {
  appointments: [],
  patients: [],
  medicines: [],
  medicineCategories: [],
  pathologySamples: [],
  revenueSummary: null,
  clinicSettings: null,
  availabilityOverrides: [],
  doctors: [],
  clinic: "",
  user: { name: "", role: "", doctorSlug: null },
};

const SCOPE_RESOURCES: Record<ClinicDataScope, ClinicDataResource[]> = {
  overview: ["appointments", "patients", "payments", "pathology", "availability"],
  appointments: ["appointments", "patients", "pathology", "doctors", "medicines"],
  patients: ["patients", "appointments", "pathology", "medicines"],
  payments: ["payments"],
  availability: [],
  medicines: ["medicines", "medicineCategories"],
  pathology: ["pathology", "doctors"],
};

const RESOURCE_ROLES: Record<ClinicDataResource, string[]> = {
  appointments: ["admin", "doctor", "receptionist"],
  patients: ["admin", "doctor", "receptionist"],
  payments: ["admin", "doctor"],
  pathology: ["admin", "doctor"],
  medicines: ["admin", "pharmacist"],
  medicineCategories: ["admin", "pharmacist"],
  doctors: ["admin", "doctor"],
  availability: ["admin", "doctor"],
};

async function requestJson<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return result as T;
}

export function useClinicData(scope: ClinicDataScope) {
  const [bootstrap, setBootstrap] = useState<ClinicBootstrap>(EMPTY_CLINIC_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    const updateData = (update: (current: ClinicBootstrap) => ClinicBootstrap) => {
      if (requestVersion.current === version) setBootstrap(update);
    };
    setLoading(true);
    setError("");
    setBootstrap(EMPTY_CLINIC_DATA);
    try {
      const context = await requestJson<Pick<ClinicBootstrap, "clinic" | "user">>(
        "/api/admin/context"
      );
      if (requestVersion.current !== version) return;
      updateData((current) => ({ ...current, ...context }));

      const resources = SCOPE_RESOURCES[scope].filter((resource) =>
        RESOURCE_ROLES[resource].includes(context.user.role)
      );
      const failures = await Promise.all(
        resources.map(async (resource) => {
          try {
            switch (resource) {
              case "appointments": {
                const result = await requestJson<{ appointments: Appointment[] }>(
                  "/api/admin/appointments"
                );
                updateData((current) => ({ ...current, appointments: result.appointments }));
                break;
              }
              case "patients": {
                const result = await requestJson<{ patients: PatientRecord[] }>(
                  "/api/admin/patients"
                );
                updateData((current) => ({ ...current, patients: result.patients }));
                break;
              }
              case "payments": {
                const result = await requestJson<{
                  appointments: Appointment[];
                  revenueSummary: RevenueSummary;
                }>("/api/admin/payments");
                updateData((current) => ({
                  ...current,
                  appointments: result.appointments,
                  revenueSummary: result.revenueSummary,
                }));
                break;
              }
              case "pathology": {
                const result = await requestJson<{ samples: PathologySample[] }>(
                  "/api/admin/pathology"
                );
                updateData((current) => ({
                  ...current,
                  pathologySamples: result.samples,
                }));
                break;
              }
              case "medicines": {
                const result = await requestJson<{ medicines: MedicineInventoryItem[] }>(
                  "/api/admin/medicines"
                );
                updateData((current) => ({ ...current, medicines: result.medicines }));
                break;
              }
              case "medicineCategories": {
                const result = await requestJson<{
                  categories: ClinicBootstrap["medicineCategories"];
                }>("/api/admin/medicines/categories");
                updateData((current) => ({
                  ...current,
                  medicineCategories: result.categories,
                }));
                break;
              }
              case "doctors": {
                const result = await requestJson<{ doctors: ClinicDoctorProfile[] }>(
                  "/api/admin/doctors"
                );
                updateData((current) => ({ ...current, doctors: result.doctors }));
                break;
              }
              case "availability": {
                const result = await requestJson<{ overrides: AvailabilityOverride[] }>(
                  "/api/availability"
                );
                updateData((current) => ({
                  ...current,
                  availabilityOverrides: result.overrides,
                }));
                break;
              }
            }
            return null;
          } catch (reason) {
            const message = reason instanceof Error ? reason.message : "Request failed.";
            const label =
              resource === "medicineCategories"
                ? "Medicine categories"
                : resource.charAt(0).toUpperCase() + resource.slice(1);
            return `${label}: ${message}`;
          }
        })
      );
      if (requestVersion.current === version) {
        setError(failures.filter((failure): failure is string => Boolean(failure)).join("\n"));
      }
    } catch (reason) {
      if (requestVersion.current === version) {
        setError(
          `Clinic session: ${
            reason instanceof Error ? reason.message : "Could not load clinic context."
          }`
        );
      }
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    return () => {
      requestVersion.current += 1;
    };
  }, [refresh]);

  const write = useCallback(async <T,>(
    path: string,
    method: string,
    body: unknown
  ): Promise<T | null> => {
    try {
      const result = await requestJson<T>(path, method, body);
      setError("");
      return result;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The change could not be saved.");
      return null;
    }
  }, []);

  const addAppointment = useCallback(async (appointment: Appointment) => {
    const result = await write<{ appointment: Appointment; emailSent?: boolean; emailError?: string; smsSent?: boolean; smsError?: string; whatsappSent?: boolean; whatsappError?: string }>(
      "/api/admin/appointments",
      "POST",
      appointment
    );
    if (!result) return false;
    const notificationErrors = [
      !result.emailSent ? `email: ${result.emailError || "check MSG91 settings"}` : "",
      !result.smsSent ? `SMS: ${result.smsError || "check MSG91 settings"}` : "",
      !result.whatsappSent ? `WhatsApp: ${result.whatsappError || "connect this clinic's number"}` : "",
    ].filter(Boolean);
    if (notificationErrors.length) setError(`Appointment saved, but notification failed (${notificationErrors.join("; ")}).`);
    setBootstrap((current) =>
      current
        ? { ...current, appointments: [result.appointment, ...current.appointments] }
        : current
    );
    return {
      saved: true as const,
      emailSent: result.emailSent === true,
      emailError: result.emailError,
      smsSent: result.smsSent === true,
      smsError: result.smsError,
      whatsappSent: result.whatsappSent === true,
      whatsappError: result.whatsappError,
    };
  }, [write]);

  const updateAppointment = useCallback(async (appointment: Appointment) => {
    const result = await write<{ appointment: Appointment }>(
      "/api/admin/appointments",
      "PATCH",
      appointment
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            appointments: current.appointments.map((item) =>
              item.id === result.appointment.id ? result.appointment : item
            ),
          }
        : current
    );
    return true;
  }, [write]);

  const deleteAppointment = useCallback(async (id: string) => {
    const result = await write<{ deleted: boolean }>(
      "/api/admin/appointments",
      "DELETE",
      { id }
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? { ...current, appointments: current.appointments.filter((item) => item.id !== id) }
        : current
    );
    return true;
  }, [write]);

  const createPatient = useCallback(async (patient: PatientRecord) => {
    const result = await write<{ patient: PatientRecord }>("/api/admin/patients", "POST", patient);
    if (!result) return null;
    setBootstrap((current) =>
      current ? { ...current, patients: [result.patient, ...current.patients] } : current
    );
    return result.patient;
  }, [write]);

  const addPatient = useCallback(async (patient: PatientRecord) => {
    return Boolean(await createPatient(patient));
  }, [createPatient]);

  const updatePatient = useCallback(async (patient: PatientRecord) => {
    const result = await write<{ patient: PatientRecord }>("/api/admin/patients", "PATCH", patient);
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            patients: current.patients.map((item) =>
              item.id === result.patient.id ? result.patient : item
            ),
          }
        : current
    );
    return true;
  }, [write]);

  const addMedicine = useCallback(async (medicine: MedicineInventoryItem) => {
    const result = await write<{ medicine: MedicineInventoryItem }>(
      "/api/admin/medicines",
      "POST",
      medicine
    );
    if (!result) return false;
    setBootstrap((current) =>
      current ? { ...current, medicines: [result.medicine, ...current.medicines] } : current
    );
    return true;
  }, [write]);

  const updateMedicine = useCallback(async (medicine: MedicineInventoryItem) => {
    const result = await write<{ medicine: MedicineInventoryItem }>(
      "/api/admin/medicines",
      "PATCH",
      medicine
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            medicines: current.medicines.map((item) =>
              item.id === result.medicine.id ? result.medicine : item
            ),
          }
        : current
    );
    return true;
  }, [write]);

  const deleteMedicine = useCallback(async (id: string) => {
    const result = await write<{ deleted: boolean }>("/api/admin/medicines", "DELETE", { id });
    if (!result) return false;
    setBootstrap((current) =>
      current ? { ...current, medicines: current.medicines.filter((item) => item.id !== id) } : current
    );
    return true;
  }, [write]);

  const addMedicineCategory = useCallback(async (category: { name: string; description: string }) => {
    const result = await write<{ category: { id: string; name: string; description: string } }>(
      "/api/admin/medicines/categories",
      "POST",
      category
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            medicineCategories: [
              ...current.medicineCategories,
              { ...result.category, medicineCount: 0 },
            ],
          }
        : current
    );
    return true;
  }, [write]);

  const updateMedicineCategory = useCallback(async (category: { id: string; name: string; description: string }) => {
    const previousName = bootstrap?.medicineCategories.find((item) => item.id === category.id)?.name;
    const result = await write<{ category: { id: string; name: string; description: string } }>(
      "/api/admin/medicines/categories",
      "PATCH",
      category
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            medicineCategories: current.medicineCategories.map((item) =>
              item.id === category.id ? { ...result.category, medicineCount: item.medicineCount } : item
            ),
            medicines: current.medicines.map((medicine) =>
              previousName && medicine.category === previousName
                ? { ...medicine, category: result.category.name }
                : medicine
            ),
          }
        : current
    );
    return true;
  }, [bootstrap, write]);

  const deleteMedicineCategory = useCallback(async (id: string) => {
    const result = await write<{ deleted: boolean }>(
      "/api/admin/medicines/categories",
      "DELETE",
      { id }
    );
    if (!result) return false;
    const removedName = bootstrap?.medicineCategories.find((item) => item.id === id)?.name;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            medicineCategories: current.medicineCategories.filter((item) => item.id !== id),
            medicines: current.medicines.map((medicine) =>
              removedName && medicine.category === removedName
                ? { ...medicine, category: "General" }
                : medicine
            ),
          }
        : current
    );
    return true;
  }, [bootstrap, write]);

  const addPathologySample = useCallback(async (sample: PathologySample) => {
    const result = await write<{ sample: PathologySample }>(
      "/api/admin/pathology",
      "POST",
      sample
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? { ...current, pathologySamples: [result.sample, ...current.pathologySamples] }
        : current
    );
    return true;
  }, [write]);

  const updatePathologySample = useCallback(async (sample: PathologySample) => {
    const result = await write<{ sample: PathologySample }>(
      "/api/admin/pathology",
      "PATCH",
      sample
    );
    if (!result) return false;
    setBootstrap((current) =>
      current
        ? {
            ...current,
            pathologySamples: current.pathologySamples.map((item) =>
              item.id === result.sample.id ? result.sample : item
            ),
          }
        : current
    );
    return true;
  }, [write]);

  const savePrescription = useCallback(async (prescription: PrescriptionRecord, options: { sendWhatsApp?: boolean } = {}) => {
    const result = await write<{ prescription: PrescriptionRecord; emailSent?: boolean; emailError?: string; whatsappSent?: boolean; whatsappError?: string }>(
      "/api/admin/prescriptions",
      "POST",
      { ...prescription, ...options }
    );
    if (!result) return false;
    const notificationErrors = [
      !result.emailSent ? `email failed: ${result.emailError || "check MSG91 settings"}` : "",
      options.sendWhatsApp && !result.whatsappSent ? `WhatsApp failed: ${result.whatsappError || "connect this clinic's number"}` : "",
    ].filter(Boolean);
    if (notificationErrors.length) setError(`Prescription saved, but ${notificationErrors.join("; ")}.`);
    return { saved: true as const, emailSent: result.emailSent === true, emailError: result.emailError, whatsappSent: result.whatsappSent === true, whatsappError: result.whatsappError };
  }, [write]);

  return {
    appointments: bootstrap.appointments,
    patients: bootstrap.patients,
    medicines: bootstrap.medicines,
    medicineCategories: bootstrap.medicineCategories,
    pathologySamples: bootstrap.pathologySamples,
    revenueSummary: bootstrap.revenueSummary,
    clinicSettings: bootstrap.clinicSettings,
    availabilityOverrides: bootstrap.availabilityOverrides,
    doctors: bootstrap.doctors,
    clinic: bootstrap.clinic,
    user: bootstrap.user.name ? bootstrap.user : null,
    loading,
    error,
    refresh,
    addAppointment,
    updateAppointment,
    deleteAppointment,
    addPatient,
    createPatient,
    updatePatient,
    addMedicine,
    updateMedicine,
    deleteMedicine,
    addMedicineCategory,
    updateMedicineCategory,
    deleteMedicineCategory,
    addPathologySample,
    updatePathologySample,
    savePrescription,
  };
}
