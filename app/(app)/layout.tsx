import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminAppShell from "@/components/admin/AdminAppShell";
import {
  clinicSessionCookie,
  getClinicName,
  verifyClinicSession,
} from "@/lib/clinic-auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const session = verifyClinicSession(cookieStore.get(clinicSessionCookie)?.value);
  if (!session) redirect("/login");
  const clinicName = await getClinicName(session.clinic);

  return (
    <AdminAppShell
      clinicName={clinicName}
      userName={session.name}
      userRole={session.role}
    >
      {children}
    </AdminAppShell>
  );
}
