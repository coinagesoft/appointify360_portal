"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { IconCalendar, IconPlus, IconChevronLeft, IconChevronRight } from "./AdminIcons";

interface AdminAppointmentCalendarProps {
  appointments: Appointment[];
  onSelectAppointment: (appointment: Appointment) => void;
  onQuickBook: (dateIso: string) => void;
}

export default function AdminAppointmentCalendar({
  appointments,
  onSelectAppointment,
  onQuickBook,
}: AdminAppointmentCalendarProps) {
  // Fixed to November 2026 for demo context
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(10); // 0-indexed: 10 = November

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayWeekday = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  }

  // Format date as YYYY-MM-DD
  function getDateIso(dayNum: number): string {
    const m = String(currentMonth + 1).padStart(2, "0");
    const d = String(dayNum).padStart(2, "0");
    return `${currentYear}-${m}-${d}`;
  }

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanksArray = Array.from({ length: firstDayWeekday }, (_, i) => i);

  return (
    <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #E2E5F8", padding: "20px" }}>
      {/* Calendar Header Controls */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "18px",
          paddingBottom: "14px",
          borderBottom: "1px solid #E2E5F8",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "10px",
              background: "#EEF0FF",
              color: "var(--primary)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconCalendar size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "18px", color: "var(--primary-dark)" }}>
              {monthNames[currentMonth]} {currentYear}
            </h3>
            <span style={{ fontSize: "12px", color: "var(--muted)" }}>
              {appointments.length} Total Scheduled Consultations
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ width: "36px", height: "36px", padding: 0 }}
            onClick={prevMonth}
            title="Previous Month"
          >
            ‹
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: "0 12px", fontSize: "12px", height: "36px" }}
            onClick={() => {
              setCurrentYear(2026);
              setCurrentMonth(10);
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ width: "36px", height: "36px", padding: 0 }}
            onClick={nextMonth}
            title="Next Month"
          >
            ›
          </button>
        </div>
      </div>

      {/* Weekday Labels Header */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "8px",
          textAlign: "center",
          marginBottom: "10px",
        }}
      >
        {weekdays.map((w, index) => (
          <div
            key={w}
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: index === 0 ? "#E11D48" : "var(--muted)",
              padding: "6px 0",
            }}
          >
            {w}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "8px",
        }}
      >
        {blanksArray.map((b) => (
          <div
            key={`blank-${b}`}
            style={{
              minHeight: "90px",
              background: "#FAFBFF",
              borderRadius: "12px",
              border: "1px dashed #E2E5F8",
              opacity: 0.4,
            }}
          />
        ))}

        {daysArray.map((dayNum) => {
          const dateIso = getDateIso(dayNum);
          const dayAppts = appointments.filter((a) => a.date === dateIso);
          const isToday = currentYear === 2026 && currentMonth === 10 && dayNum === 27;

          return (
            <div
              key={`day-${dayNum}`}
              style={{
                minHeight: "90px",
                background: isToday ? "#F8F9FF" : "#ffffff",
                border: isToday ? "2px solid var(--primary)" : "1px solid #E2E5F8",
                borderRadius: "12px",
                padding: "8px",
                display: "flex",
                flexDirection: "column",
                position: "relative",
                transition: "all 0.15s ease",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "4px",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: isToday ? 800 : 600,
                    color: isToday ? "var(--primary)" : "var(--ink)",
                    display: "inline-block",
                    width: "22px",
                    height: "22px",
                    lineHeight: "22px",
                    textAlign: "center",
                    borderRadius: "50%",
                    background: isToday ? "#EEF0FF" : "transparent",
                  }}
                >
                  {dayNum}
                </span>

                <button
                  type="button"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--muted)",
                    cursor: "pointer",
                    fontSize: "14px",
                    padding: "0 2px",
                  }}
                  title={`Quick book for ${dateIso}`}
                  onClick={() => onQuickBook(dateIso)}
                >
                  +
                </button>
              </div>

              {/* Day appointment pills */}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", overflowY: "auto", maxHeight: "65px" }}>
                {dayAppts.map((appt) => (
                  <div
                    key={appt.id}
                    onClick={() => onSelectAppointment(appt)}
                    style={{
                      fontSize: "10.5px",
                      padding: "3px 6px",
                      borderRadius: "6px",
                      background: appt.status === "completed" ? "#ECFDF5" : appt.status === "cancelled" ? "#FEF2F2" : "#EEF0FF",
                      color: appt.status === "completed" ? "#065F46" : appt.status === "cancelled" ? "#991B1B" : "#3730A3",
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                    title={`${appt.time} - ${appt.patientName} (${appt.doctorName})`}
                  >
                    <span>{appt.time} {appt.patientName}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
