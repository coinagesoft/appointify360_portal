# API reference

This guide describes the current HTTP API for mobile/client integration. It documents the existing routes; it does not add a new API version or change route behavior.

Set `BASE_URL` to the deployed Appointify origin. For local development, use `http://localhost:3000`. Send JSON requests with `Content-Type: application/json`.

## Clinic mobile sign-in and session

Clinic accounts live in each clinic's `admin_users` table. The shared login endpoint finds the matching account and binds the session to that clinic's database.

| Method and path | Purpose | Access |
| --- | --- | --- |
| `POST /api/auth/login` | Sign in to a clinic. Body: `{ "email": "doctor@example.com", "password": "…" }`. Success returns `{ authenticated, clinic, clinicName }` and sets the `appointify_session` HttpOnly cookie. | Public sign-in |
| `POST /api/auth/logout` | Clear the clinic session cookie. | Signed-in session |
| `GET /api/admin/context` | Return the current clinic ID and current user `{ name, role, doctorSlug }`. | Signed-in session |
| `POST /api/admin/users` | Add a managed-clinic user as clinic admin. Body: `{ name, email, password, role, title? }`. Enforces assigned plan feature and role limits. | Clinic admin session |

**Mobile session handling:** the API currently uses an HttpOnly cookie, not a bearer token. Use an HTTP cookie jar: keep the `Set-Cookie` value from login and send it on later requests. In a browser-based client, include credentials (`credentials: "include"`). Use HTTPS in production, keep the cookie in platform-secure storage when the native networking stack requires manual cookie management, and handle `401` by returning to sign-in. Logout clears the same cookie.

Browser-based quick start:

```ts
const BASE_URL = "https://your-appointify-host";

const login = await fetch(`${BASE_URL}/api/auth/login`, {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});

if (login.ok) {
  const medicines = await fetch(`${BASE_URL}/api/admin/medicines`, {
    credentials: "include",
  });
}
```

For a native mobile client, configure its HTTP library's cookie jar to retain and resend cookies; JavaScript `credentials` options do not apply to native HTTP libraries.

Do not send a clinic ID to clinic data routes. The authenticated session selects the clinic and its database. Emails must be unique across clinics; otherwise login is rejected as ambiguous.

## Clinic data APIs

Clinic routes use the session's clinic database. Read methods return a JSON object containing the resource named below. Create methods generally return that object with `201 Created`; updates return it with `200 OK`.

| Resource | Method and path | Purpose / request |
| --- | --- | --- |
| Appointments | `GET /api/admin/appointments` | List appointments. Doctors receive their own appointments; admins/receptionists can access the clinic list. |
| Appointments | `POST /api/admin/appointments` | Create an appointment. Body is an appointment object (see model fields below). |
| Appointments | `PATCH /api/admin/appointments` | Update an appointment. Include its `id` and changed appointment fields. |
| Appointments | `DELETE /api/admin/appointments` | Delete an appointment. Body: `{ "id": "…" }`. |
| Patients | `GET /api/admin/patients` | List clinic patients. Doctor results are scoped to that doctor's patients. |
| Patients | `POST /api/admin/patients` | Create a patient. Body is a patient object. |
| Patients | `PATCH /api/admin/patients` | Update a patient. Include `id` and changed fields. |
| Payments / revenue | `GET /api/admin/payments` | Return `{ appointments, revenueSummary }`. This is a read/summary endpoint; no write method is currently exposed. |
| Medicines / inventory | `GET /api/admin/medicines` | Return `{ medicines }`. |
| Medicines / inventory | `POST /api/admin/medicines` | Create a medicine/inventory item. Body is a medicine object. |
| Medicines / inventory | `PATCH /api/admin/medicines` | Update a medicine. Include `id` and changed fields. |
| Medicines / inventory | `DELETE /api/admin/medicines` | Delete a medicine. Body: `{ "id": "…" }`. |
| Medicine categories | `GET /api/admin/medicines/categories` | Return `{ categories }`. |
| Medicine categories | `POST /api/admin/medicines/categories` | Create a category. Body contains category fields. |
| Medicine categories | `PATCH /api/admin/medicines/categories` | Update a category. Include `id` and changed fields. |
| Medicine categories | `DELETE /api/admin/medicines/categories` | Delete a category. Body: `{ "id": "…" }`. |
| Pathology | `GET /api/admin/pathology` | Return `{ samples }`. |
| Pathology | `POST /api/admin/pathology` | Create a sample. Body is a pathology sample object. |
| Pathology | `PATCH /api/admin/pathology` | Update a sample. Include `id` and changed fields. |
| Prescriptions | `GET /api/admin/prescriptions?appointmentId=…` | Get the prescription associated with an appointment. |
| Prescriptions | `GET /api/admin/prescriptions?patientEmail=…` | List prescriptions for a patient email. Provide either `appointmentId` or `patientEmail`. |
| Prescriptions | `POST /api/admin/prescriptions` | Save a prescription. Body is a prescription object; optionally include `appointmentId`. |
| Doctors | `GET /api/admin/doctors` | Return `{ doctors }`. Doctors receive only their linked profile. |
| Availability | `GET /api/availability?doctorSlug=…` | Return `{ overrides }`. `doctorSlug` is optional for admins and is forced to the signed-in doctor's slug for doctors. |
| Availability | `POST /api/availability` | Create an availability override. Body is an override object. |
| Availability | `DELETE /api/availability` | Delete an override. Body: `{ "id": "…" }`. |
| Clinic settings | `GET /api/clinic-settings?doctorSlug=…` | Return `{ settings }`. Optional doctor scope is admin-only; a doctor is always scoped to their own profile. |
| Clinic settings | `PUT /api/clinic-settings` | Save settings. Body can be the settings object itself or `{ "settings": { … }, "doctorSlug": "…" }`. |
| Clinic plan/features | `GET /api/clinic/entitlements` | Return the current clinic, assigned plan, and effective feature list. |

### Common data fields

The TypeScript model definitions used by the web client are in [`components/admin/types.ts`](../components/admin/types.ts). API field names use camelCase.

- **Appointment:** `id`, `date` (`YYYY-MM-DD`), `time`, `patientName`, `patientPhone`, optional `patientEmail`/`patientAge`, `doctorName`, `doctorSlug`, `visitType`, `consultationMode`, `status`, `paymentStatus`, `fee`; optional `reason`, `notes`, `location`, `meetLink`.
- **Patient:** `id`, `name`, `phone`, `email`, `age`, `gender`, `bloodGroup`, `address`, `lastVisitDate`, `totalVisits`, `outstandingBalance`, `vitalsHistory`, `medicalHistory`, `visitNotes`.
- **Medicine:** `id`, `name`, `genericName`, `category`, `form`, `potency`, `currentStock`, `unitPrice`, `reorderLevel`, `status`; optional `lastRestocked`, `notes`.
- **Prescription:** patient and doctor details, `date`, `diagnosis`, `medicines` (each with medicine, dose schedule, timing, duration, quantity), `dietAdvice`, `followUpDate`; optional `appointmentId`, `letterhead`, `template`.
- **Pathology sample:** patient details, `testName`, `sampleType`, `orderedByDoctor`, `collectionDate`, `expectedDate`, `turnaroundStatus`; optional report/result fields.
- **Availability override:** `date`, `reason`, `type` (`full_day` or `specific_slots`), `blockedSlots`; optional `doctorSlug`.

### Clinic role access

| Role | Available API areas |
| --- | --- |
| Admin | All clinic areas. The API still applies each route's role check. |
| Doctor | Appointments, patients, payments/revenue, prescriptions, pathology, doctors, availability, and settings, with doctor-specific scope where applicable. |
| Receptionist | Appointments and patients. |
| Pharmacist | The web app shows Medicines & Inventory only when the clinic has `pharmacist_role` and `pharmacy_inventory`. Medicine routes also permit the pharmacist role. |

The server enforces the role checks listed by each route. The web app uses clinic entitlements to decide which modules to show; feature visibility is not a substitute for the per-route role checks. The mobile app should read `/api/clinic/entitlements`, hide modules that are not included, and handle `403` responses.

## Public plan/registration APIs

| Method and path | Purpose / request |
| --- | --- |
| `GET /api/plans` | Return `{ plans }` for the public plans page. |
| `POST /api/portal/register` | Submit a clinic plan request. Required body fields: `clinic`, `doctor`, `specialty`, `phone`, `email`, `city`, `subdomain`, `planId`; optional `domain`. Returns `{ registered, client, plan }`; the clinic ID is `client.id`. This request does not create clinic login credentials. |
| `GET /api/public/clinic?subdomain=yourclinic` | Look up an active or trial clinic by its public subdomain. Returns `{ clientId, clinicName, subdomain }`. |

## Public appointment booking

These endpoints are intended for embedding in a clinic's external website or booking form. They support cross-origin browser requests and do not require a clinic session. Get the clinic ID from the registration response's `client.id` or look it up by subdomain with `/api/public/clinic`. The booking is saved in that clinic's own database and appears in its portal as confirmed with payment pending.

| Method and path | Purpose / request |
| --- | --- |
| `GET /api/public/booking-config?clientId=CLT-103` | Return plan-aware form options: plan capabilities, available doctor choices, and configured locations. Use `showDoctorSelector` to decide whether to display an optional doctor picker and `multiLocation` to decide whether to display a location picker. Doctor selection is never required. |
| `GET /api/public/booking-slots?clientId=CLT-103&date=2026-12-20&doctorSlug=…` | Return available `{ slots, slotDuration }` using clinic hours, blocked slots, existing appointments, and India Standard Time. Omit `doctorSlug` to get slots across doctors; each slot includes eligible doctors. |
| `POST /api/public/appointments` | Book a slot. Required JSON fields: `{ clientId, date, time, patientName, patientPhone, patientEmail }`. Optional: `doctorSlug`, `location`, `patientAge`, `reason`, `visitType`, `consultationMode`. If `doctorSlug` is omitted, the API assigns a doctor who can take that slot. The fee comes from the clinic's Super Admin configuration. Returns `{ appointment }` with `201 Created`. The chosen slot is checked again when the booking is submitted. |

Example browser integration:

```js
const configResponse = await fetch(`${API_BASE}/api/public/booking-config?clientId=CLT-103`);
const bookingConfig = await configResponse.json();
// Show an optional doctor picker only when bookingConfig.showDoctorSelector is true.
// Show a location picker only when bookingConfig.multiLocation is true.

const slotsResponse = await fetch(
  `${API_BASE}/api/public/booking-slots?clientId=CLT-103&date=2026-12-20`
);
const { slots } = await slotsResponse.json();

const bookingResponse = await fetch(`${API_BASE}/api/public/appointments`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    clientId: "CLT-103",
    date: "2026-12-20",
    time: slots[0].time,
    patientName: "Asha Patel",
    patientPhone: "+919876543210",
    patientEmail: "asha@example.com",
    reason: "Annual checkup",
    visitType: "First Visit",
    ...(bookingConfig.showDoctorSelector ? { doctorSlug: selectedDoctorSlug } : {}),
    ...(bookingConfig.multiLocation ? { location: selectedLocation } : {}),
  }),
});
```

The OpenAPI/Swagger documentation at `/api-docs` includes these routes.

## Super Admin APIs

These APIs require the separate Super Admin session. They are for the platform console and should not be used as the clinic mobile app's sign-in/data API.

| Method and path | Purpose / request |
| --- | --- |
| `POST /api/super-admin/login` | Sign in with `{ "password": "…" }`; sets the Super Admin HttpOnly cookie. |
| `DELETE /api/super-admin/login` | Sign out and clear the Super Admin cookie. |
| `GET /api/super-admin/state` | Read platform plans, client records, and feature classifications. Requires Super Admin session. |
| `PUT /api/super-admin/state` | Save plans/client state. Body: `{ plans, clients }`; bootstrap may also include `bootstrap: true`. |
| `POST /api/super-admin/clients` | Create a managed clinic and its initial admin. Body contains `{ client, clinicAdminPassword }`, including the client DB connection settings. |
| `GET /api/super-admin/clinic-users?clientId=…` | List users from the selected clinic DB. |
| `POST /api/super-admin/clinic-users` | Add a clinic user. Body: `{ clientId, name, email, role, password, title? }`. The password is saved as a hash in that clinic DB. |
| `PATCH /api/super-admin/clinic-users` | Reset a user's password. Body: `{ clientId, userId, password }`. |
| `DELETE /api/super-admin/clinic-users` | Delete a user. Body: `{ clientId, userId }`. The last active admin is protected. |
| `PUT /api/super-admin/feature-classification` | Set which feature keys are Core Practice. Body: `{ coreFeatureKeys: ["appointments_queue", …] }`. Features omitted from the array are Optional. |

## Responses and errors

Successful responses are JSON. Common errors are:

| Status | Meaning |
| --- | --- |
| `400` | Invalid/missing request fields or JSON. |
| `401` | Sign-in required, session expired, or invalid credentials. |
| `403` | Signed in, but the role or clinic feature does not allow this operation. |
| `404` | Requested record/resource was not found. |
| `409` | Duplicate/ambiguous account or conflicting state. |
| `500` / `503` | Server-side or database failure. |

Error responses use `{ "error": "Human-readable message" }`. Treat server messages as diagnostic text, not as stable machine-readable codes.
