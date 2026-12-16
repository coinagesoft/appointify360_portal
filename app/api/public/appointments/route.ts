import { createPublicClinicBooking, PublicBookingError } from "@/lib/public-clinic-booking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

export async function OPTIONS() { return new Response(null, { status: 204, headers: {
  "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
} }); }

export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); }
  catch { return json({ error: "Request body must be valid JSON." }, 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return json({ error: "Request body must be a JSON object." }, 400);
  try { return json(await createPublicClinicBooking(input as Record<string, unknown>), 201); }
  catch (error) {
    if (error instanceof PublicBookingError) return json({ error: error.message }, error.status);
    console.error("[public-booking] Could not create appointment", error);
    return json({ error: "Could not create appointment." }, 503);
  }
}
