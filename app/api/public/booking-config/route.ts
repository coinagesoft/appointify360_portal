import { getPublicBookingConfig, PublicBookingError } from "@/lib/public-clinic-booking";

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
  const clientId = new URL(request.url).searchParams.get("clientId")?.trim() || "";
  if (!clientId) return json({ error: "clientId is required." }, 400);
  try { return json(await getPublicBookingConfig(clientId)); }
  catch (error) {
    if (error instanceof PublicBookingError) return json({ error: error.message }, error.status);
    console.error("[public-booking] Could not load form configuration", error);
    return json({ error: "Could not load booking form configuration." }, 503);
  }
}
