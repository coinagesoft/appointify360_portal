import { getPublicBookingSlots, PublicBookingError } from "@/lib/public-clinic-booking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

export async function OPTIONS() { return new Response(null, { status: 204, headers: {
  "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
} }); }

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const clientId = query.get("clientId")?.trim() || "";
  const date = query.get("date")?.trim() || "";
  const doctorSlug = query.get("doctorSlug")?.trim() || "";
  if (!clientId || !date) return json({ error: "clientId and date are required." }, 400);
  try { return json(await getPublicBookingSlots(clientId, date, doctorSlug)); }
  catch (error) {
    if (error instanceof PublicBookingError) return json({ error: error.message }, error.status);
    console.error("[public-booking] Could not load slots", error);
    return json({ error: "Could not load appointment slots." }, 503);
  }
}
