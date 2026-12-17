# Appointify 360

Clinic management portal with a shared admin application, isolated clinic databases, and a separate Super Admin console.

## Developer guides

- [Project structure](docs/PROJECT_STRUCTURE.md) explains where pages, UI, API handlers, and server services live.
- [API reference](docs/API_REFERENCE.md) lists each current route, its purpose, access rules, payload shape, and mobile cookie-session requirements.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and configure clinic DBs, platform DB, and session secrets. Keep `.env.local` private and never commit credentials.
3. Start the app with `npm run dev` and open `http://localhost:3000`.

The configured clinic databases need to be reachable from the application host. Clinic user passwords are stored as hashes in their clinic database. Client records, plans, feature assignments, and encrypted clinic DB credentials are stored in the central platform database.

## WhatsApp linked devices

The Baileys QR connection requires Node.js 20 or later and a long-running, single Node.js application process. Keep the app process online for clinic WhatsApp sessions to receive bookings and send prescription PDFs; serverless request workers cannot keep these WebSocket sessions alive. WhatsApp auth records are encrypted with `PLATFORM_DATA_ENCRYPTION_KEY` and stored in each clinic database. Keep that key stable across deployments so linked sessions remain readable.

## Mobile API integration

Use the existing `/api/auth/login` endpoint, preserve the `appointify_session` cookie in a secure cookie jar, then call the same clinic data routes used by the web app. Clinic routes infer the clinic from the authenticated session, so the mobile client should not send a clinic/database identifier. See the [API reference](docs/API_REFERENCE.md) for route details and the separate Super Admin API.
