This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Clinic admin sign-in

The login page checks submitted email and password credentials against each
configured clinic database. Each database must contain the `admin_users` table
used by the clinic projects. A successful sign-in opens the shared admin portal
branded for the matching clinic. If an active email exists in multiple clinic
databases, sign-in is rejected so accounts cannot be routed to the wrong clinic.

Copy `.env.example` to `.env.local`, set a unique `AUTH_SESSION_SECRET` of at
least 32 characters, and configure each clinic's database connection. The
optional `CLINICS_CONFIG_JSON` setting is a JSON array of clinics with unique
`id`, `name`, and `envPrefix` values. If omitted, the Gastro World and Happy
Morning clinic entries are used for compatibility. To add another clinic,
append its entry to `CLINICS_CONFIG_JSON` and provide its `${envPrefix}_DB_HOST`,
`${envPrefix}_DB_PORT`, `${envPrefix}_DB_USER`, `${envPrefix}_DB_PASSWORD`, and
`${envPrefix}_DB_NAME` variables; no application code change is needed. Keep
`.env.local` out of source control. Database servers must allow connections
from the application host. Never commit database credentials or the session
secret.

## Clinic data APIs

Each tab has its own clinic-scoped API routes, so a failed tab request is
reported independently rather than failing a shared bootstrap request:

- Appointments: `/api/admin/appointments`
- Patients: `/api/admin/patients`
- Payments: `/api/admin/payments`
- Medicines and categories: `/api/admin/medicines` and
  `/api/admin/medicines/categories`
- Pathology: `/api/admin/pathology`
- Prescriptions: `/api/admin/prescriptions`
- Clinic context and doctor lists: `/api/admin/context` and
  `/api/admin/doctors`
- Availability and clinic settings: `/api/availability` and
  `/api/clinic-settings`

The client does not choose a database or send a clinic identifier. Each route
uses the clinic bound to the signed-in session.

Each signed-in session is bound to the configured clinic and its separate
database. The API uses the clinic projects' existing tables and lazily creates
`clinic_patient_details`, `clinic_pathology_samples`, and
`clinic_medicine_inventory` in that clinic database for fields those projects
do not store. Keep each clinic database backed up before first use.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
