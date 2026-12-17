export type BookingFieldType = "text" | "email" | "phone" | "number" | "date" | "textarea" | "select";

export interface BookingCustomField {
  id: string;
  label: string;
  type: BookingFieldType;
  required: boolean;
  options: string[];
}

export interface BookingFormDefinition {
  fields: BookingCustomField[];
  showAge: boolean;
  showReason: boolean;
  showVisitType: boolean;
}

export const DEFAULT_BOOKING_FORM: BookingFormDefinition = {
  fields: [],
  showAge: false,
  showReason: true,
  showVisitType: true,
};

export const BOOKING_FIELD_TYPES: BookingFieldType[] = ["text", "email", "phone", "number", "date", "textarea", "select"];

export function normalizeBookingForm(value: unknown): BookingFormDefinition {
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_BOOKING_FORM;
  const raw = value as Record<string, unknown>;
  const fields = Array.isArray(raw.fields) ? raw.fields.slice(0, 12).flatMap((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const field = item as Record<string, unknown>;
    const id = typeof field.id === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(field.id) ? field.id : `custom_${index + 1}`;
    const label = typeof field.label === "string" ? field.label.trim().slice(0, 80) : "";
    const type = BOOKING_FIELD_TYPES.includes(field.type as BookingFieldType) ? field.type as BookingFieldType : "text";
    if (!label) return [];
    const options = type === "select" && Array.isArray(field.options)
      ? field.options.filter((option): option is string => typeof option === "string").map((option) => option.trim().slice(0, 80)).filter(Boolean).slice(0, 20)
      : [];
    if (type === "select" && options.length === 0) return [];
    return [{ id, label, type, required: field.required === true, options }];
  }) : [];
  return {
    fields,
    showAge: raw.showAge === true,
    showReason: raw.showReason !== false,
    showVisitType: raw.showVisitType !== false,
  };
}
