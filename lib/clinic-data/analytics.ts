import "server-only";
import type { Appointment, RevenueSummary } from "@/components/admin/types";

export function calculateRevenue(appointments: Appointment[]): RevenueSummary {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  const paid = appointments.filter(
    (appointment) =>
      appointment.paymentStatus === "paid" && appointment.status !== "cancelled"
  );
  const amount = (appointment: Appointment) => Number(appointment.fee) || 0;
  const sum = (items: Appointment[]) => items.reduce((total, item) => total + amount(item), 0);
  const methodCounts = new Map<string, { count: number; amount: number }>();
  const reasonCounts = new Map<string, { count: number; revenue: number }>();
  for (const appointment of paid) {
    const method = appointment.paymentMethod || "Unknown";
    const current = methodCounts.get(method) || { count: 0, amount: 0 };
    current.count += 1;
    current.amount += amount(appointment);
    methodCounts.set(method, current);
  }
  for (const appointment of appointments) {
    const reason = appointment.reason || "Consultation";
    const current = reasonCounts.get(reason) || { count: 0, revenue: 0 };
    current.count += 1;
    if (appointment.paymentStatus === "paid" && appointment.status !== "cancelled") {
      current.revenue += amount(appointment);
    }
    reasonCounts.set(reason, current);
  }
  const daily = Array.from({ length: 31 }, (_, index) => {
    const offset = index - 15;
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
    const iso = date.toISOString().slice(0, 10);
    const dayAppointments = appointments.filter((item) => item.date === iso && item.status !== "cancelled");
    const dayNum = date.getUTCDate();
    const monthShort = date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
    return {
      date: iso,
      label: `${dayNum} ${monthShort}`,
      dayNum,
      revenue: sum(dayAppointments.filter((item) => item.paymentStatus === "paid")),
      bookings: dayAppointments.length,
      isToday: iso === today,
    };
  });
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthly = monthNames.map((month, monthIndex) => {
    const prefix = `${currentYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    const monthAppointments = paid.filter((item) => item.date.startsWith(prefix));
    return { month, monthIndex, revenue: sum(monthAppointments), bookings: monthAppointments.length };
  });
  const yearly = Array.from({ length: 3 }, (_, index) => currentYear - 2 + index).map((year) => {
    const yearAppointments = paid.filter((item) => item.date.startsWith(String(year)));
    return { year, revenue: sum(yearAppointments), bookings: yearAppointments.length };
  });
  const allTime = sum(paid);
  return {
    totalRevenue: allTime,
    todayRevenue: sum(paid.filter((item) => item.date === today)),
    thisMonthRevenue: sum(paid.filter((item) => item.date.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`))),
    thisYearRevenue: sum(paid.filter((item) => item.date.startsWith(String(currentYear)))),
    pendingReceivables: sum(appointments.filter((item) => item.paymentStatus === "pending" && item.status !== "cancelled")),
    paymentMethods: [...methodCounts.entries()].map(([method, stats]) => ({
      method,
      count: stats.count,
      amount: stats.amount,
      percentage: allTime > 0 ? Math.round((stats.amount / allTime) * 100) : 0,
    })),
    reasonBreakdown: [...reasonCounts.entries()].map(([reason, stats]) => ({ reason, ...stats })),
    daily,
    monthly,
    yearly,
  };
}
