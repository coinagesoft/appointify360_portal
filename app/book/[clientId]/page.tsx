import ClinicBookingForm from "@/components/public/ClinicBookingForm";

export const dynamic = "force-dynamic";

export default async function PublicClinicBookingPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(clientId)) return <main className="public-booking-page"><div className="public-booking-card"><h1>Booking form unavailable</h1><p>The clinic link is invalid.</p></div></main>;
  return <ClinicBookingForm clientId={clientId} />;
}
