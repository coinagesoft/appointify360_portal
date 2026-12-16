import { readSuperAdminState } from "@/lib/super-admin-db";
import { isClientSubscriptionAccessible } from "@/lib/clinic-plan-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
  } });
}

export async function OPTIONS() { return new Response(null, { status: 204, headers: {
  "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
} }); }

export async function GET(request: Request) {
  const subdomain = new URL(request.url).searchParams.get("subdomain")?.trim().toLowerCase() || "";
  if (!subdomain) return json({ error: "subdomain is required." }, 400);
  try {
    const state = await readSuperAdminState();
    const client = state.clients.find((item) =>
      item.subdomain.toLowerCase() === subdomain &&
      isClientSubscriptionAccessible(item)
    );
    if (!client) return json({ error: "Clinic was not found or is not accepting online bookings." }, 404);
    return json({
      clientId: client.id,
      clinicName: client.clinicName,
      subdomain: client.subdomain,
    });
  } catch (error) {
    console.error("[public-clinic-lookup] Could not look up clinic", error);
    return json({ error: "Could not look up clinic." }, 503);
  }
}
