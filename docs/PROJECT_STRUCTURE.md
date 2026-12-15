# Project structure

This project is organized by application surface and feature. Route handlers stay in place so the current URLs remain stable; reusable UI and server logic live outside `app/api`.

## Top-level folders

| Path | Responsibility |
| --- | --- |
| `app/(portal)/` | Public plans and clinic registration pages. |
| `app/(auth)/` | Shared clinic sign-in page. |
| `app/(app)/` | Signed-in clinic application pages. The `[...module]` route renders feature tabs such as appointments, patients, medicines, and pathology. |
| `app/super-admin/` | Super Admin console page and navigation between clients, plans, and clinic users. |
| `app/api/` | HTTP boundary: parse requests, authenticate, apply route-level role checks, call a service, and return JSON. Keep reusable domain/data logic in `lib/`. |
| `components/admin/` | Clinic dashboard shell, shared controls, modals, and feature tab components. |
| `components/admin/tabs/` | One UI component per clinic dashboard module. |
| `components/super-admin/` | Super Admin client, plan, and user management screens. |
| `lib/` | Authentication, data access, entitlements, and Super Admin services shared by route handlers and UI. |
| `public/` | Static images and other public assets. |
| `docs/` | Developer guides and the mobile API reference. |

## Main server modules

| File | Responsibility |
| --- | --- |
| `lib/clinic-auth.ts` | Resolves clinic databases, verifies `admin_users` credentials, creates/verifies the clinic session cookie, and provides the authenticated clinic database. |
| `lib/clinic-data.ts` | Clinic-scoped SQL operations and data mapping for appointments, patients, prescriptions, medicines, payments, pathology, doctors, availability, and settings. This is the shared repository used by clinic API routes. |
| `lib/admin-api.ts` | Shared clinic API response helpers for role denial, validation errors, and JSON parsing. |
| `lib/use-clinic-data.ts` | Client-side hook that fetches clinic modules and submits data to the API routes. |
| `lib/entitlements.ts` | Feature/module definitions and role-to-navigation rules. |
| `lib/entitlements-context.tsx` | Loads the signed-in clinic's plan and feature overrides for the admin UI. |
| `lib/super-admin-auth.ts` | Super Admin password verification and its separate session cookie. |
| `lib/super-admin-db.ts` | Reads and writes central platform data, plans, client records, feature classifications, and encrypted clinic DB credentials. |
| `lib/super-admin-store.ts` | Shared client/plan/feature types, defaults, and feature access calculations. |
| `lib/managed-clinic-provisioning.ts` | Creates the initial clinic admin account in a managed clinic database. |
| `lib/managed-clinic-users.ts` | Lists, creates, resets, and deletes users in the selected clinic database. |

## Request flow

```text
Page/component
    -> app/api/<feature>/route.ts
        -> authenticate session and apply that route's access checks
            -> lib service/repository
                -> clinic DB (clinic data and users)
                -> platform DB (plans, client registry, entitlements)
```

Clinic session cookies identify the clinic database. A clinic API caller must not select a tenant database by sending a client ID. The platform database stores client/plan metadata and encrypted tenant DB connection passwords; clinical records and clinic login hashes stay in the clinic database.

## Adding a feature

1. Define shared request/view types in `components/admin/types.ts` when the feature has a new data shape.
2. Add the navigation entry and feature key in `lib/entitlements.ts` and `lib/super-admin-store.ts` as appropriate.
3. Put the clinic UI in a dedicated file under `components/admin/tabs/`; keep shared dialogs/controls in `components/admin/`.
4. Add or extend the resource route under `app/api/admin/<resource>/route.ts`. Keep it focused on authentication, validation, role checks, and response shape.
5. Put SQL reads/writes and row mapping in the clinic data repository (`lib/clinic-data.ts`).
6. Add the mobile-facing route, access rules, and request fields to `docs/API_REFERENCE.md` without changing an existing URL or response contract unless the API change is intentional.

For API method, request, response, and mobile cookie guidance, see [API Reference](API_REFERENCE.md).
