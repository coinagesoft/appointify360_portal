"use client";

import React, { useState } from "react";
import { DoctorAvailability } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import { initialDoctors, initialAvailability } from "@/fixtures/dashboard";
import UpgradeBanner from "../UpgradeBanner";
import {
  IconClock,
  IconCalendar,
  IconCheck,
  IconPlus,
  IconTrash,
  IconBuilding,
} from "../AdminIcons";

interface AdminAvailabilityTabProps {
  initialData?: DoctorAvailability;
}

export default function AdminAvailabilityTab({
  initialData = initialAvailability,
}: AdminAvailabilityTabProps) {
  const { plan, canAccess } = useEntitlements();

  const [selectedDoctorSlug, setSelectedDoctorSlug] = useState(initialDoctors[0].slug);
  const [slotDuration, setSlotDuration] = useState("15");
  const [schedule, setSchedule] = useState(initialData.weeklySchedule);
  const [leaveDays, setLeaveDays] = useState(initialData.leaveDays);
  const [location, setLocation] = useState(initialData.location);

  // New leave state
  const [leaveDate, setLeaveDate] = useState("2026-12-25");
  const [leaveReason, setLeaveReason] = useState("Medical Conference / Clinic Holiday");
  const [toastMessage, setToastMessage] = useState("");

  const activeDoctor = initialDoctors.find((d) => d.slug === selectedDoctorSlug) || initialDoctors[0];

  function toggleDay(index: number) {
    setSchedule((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], active: !next[index].active };
      return next;
    });
  }

  function updateTime(index: number, field: "morningStart" | "morningEnd" | "eveningStart" | "eveningEnd", value: string) {
    setSchedule((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  function handleAddLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!leaveDate) return;
    setLeaveDays((prev) => [
      ...prev,
      { id: `LV-${Date.now()}`, date: leaveDate, reason: leaveReason },
    ]);
    setToastMessage(`Leave added for ${leaveDate}`);
    setTimeout(() => setToastMessage(""), 3000);
  }

  function handleRemoveLeave(id: string) {
    setLeaveDays((prev) => prev.filter((l) => l.id !== id));
    setToastMessage("Leave date removed");
    setTimeout(() => setToastMessage(""), 3000);
  }

  function handleSaveAll() {
    setToastMessage(`Availability & consultation schedule saved for ${activeDoctor.name}`);
    setTimeout(() => setToastMessage(""), 3000);
  }

  return (
    <div className="tab-pane-fade">
      {/* Page Heading */}
      <div className="directory-header-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <h3 className="section-title">Doctor Availability &amp; Consultation Timetable</h3>
          <p className="section-subtitle">Configure weekly consultation hours, slot durations, clinic locations, and leave blocks.</p>
        </div>

        <button
          type="button"
          className="btn-quick-leave"
          onClick={handleSaveAll}
        >
          <IconCheck size={16} />
          <span>Save Schedule Changes</span>
        </button>
      </div>

      {/* Doctor Picker (Multi & Full Plan Feature) */}
      <section
        style={{
          padding: "16px 20px",
          background: "#FAFBFF",
          border: "1.5px solid #D8DCFA",
          borderRadius: "14px",
          marginBottom: "22px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              background: activeDoctor.color,
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: "15px",
            }}
          >
            {activeDoctor.avatar}
          </div>
          <div>
            <strong style={{ fontSize: "16px", color: "var(--primary-dark)" }}>
              {activeDoctor.name}
            </strong>
            <span style={{ display: "block", fontSize: "12.5px", color: "var(--muted)" }}>
              {activeDoctor.specialty} · {activeDoctor.qualification}
            </span>
          </div>
        </div>

        {canAccess("perDoctorSchedule") ? (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>Select Doctor:</span>
            <select
              className="select"
              style={{ width: "auto", minWidth: "200px" }}
              value={selectedDoctorSlug}
              onChange={(e) => setSelectedDoctorSlug(e.target.value)}
            >
              {initialDoctors.map((doc) => (
                <option key={doc.slug} value={doc.slug}>
                  {doc.name} ({doc.specialty})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div style={{ fontSize: "12px", color: "var(--cta)", fontWeight: 700 }}>
            Solo Plan: Single Doctor Schedule · Upgrade to Multi Plan for Per-Doctor Schedules
          </div>
        )}
      </section>

      {toastMessage && (
        <div
          style={{
            padding: "10px 16px",
            background: "#ECFDF5",
            color: "#065F46",
            borderRadius: "10px",
            border: "1px solid #A7F3D0",
            marginBottom: "18px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13.5px",
          }}
        >
          <IconCheck size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Two Column Layout: Weekly Hours & Settings */}
      <section className="overview-widgets-grid" style={{ gridTemplateColumns: "1.6fr 1fr", gap: "22px" }}>
        {/* Weekly Consultation Timetable */}
        <div className="admin-widget-card">
          <div style={{ padding: "0 0 16px", borderBottom: "1px solid #E2E5F8" }}>
            <h3 className="widget-title" style={{ margin: "0 0 2px" }}>
              Weekly Consultation Hours
            </h3>
            <p className="widget-subtitle" style={{ margin: 0 }}>
              Configure active clinic consultation sessions (Morning &amp; Evening)
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "16px" }}>
            {schedule.map((item, index) => (
              <div
                key={item.day}
                style={{
                  padding: "12px 16px",
                  borderRadius: "12px",
                  background: item.active ? "#FAFBFF" : "#F8F9FA",
                  border: `1.5px solid ${item.active ? "#D8DCFA" : "#E5E7EB"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  opacity: item.active ? 1 : 0.65,
                }}
              >
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", minWidth: "120px" }}>
                  <input
                    type="checkbox"
                    checked={item.active}
                    onChange={() => toggleDay(index)}
                    style={{ width: "18px", height: "18px", cursor: "pointer" }}
                  />
                  <strong style={{ fontSize: "14px", color: item.active ? "var(--primary-dark)" : "var(--muted)" }}>
                    {item.day}
                  </strong>
                </label>

                {item.active ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ fontSize: "11px", color: "var(--muted)", marginRight: "4px" }}>Morning:</span>
                      <input
                        className="input"
                        type="time"
                        style={{ height: "34px", padding: "0 6px", fontSize: "12px", width: "95px" }}
                        value={item.morningStart}
                        onChange={(e) => updateTime(index, "morningStart", e.target.value)}
                      />
                      <span style={{ fontSize: "11px" }}>–</span>
                      <input
                        className="input"
                        type="time"
                        style={{ height: "34px", padding: "0 6px", fontSize: "12px", width: "95px" }}
                        value={item.morningEnd}
                        onChange={(e) => updateTime(index, "morningEnd", e.target.value)}
                      />
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ fontSize: "11px", color: "var(--muted)", marginRight: "4px" }}>Evening:</span>
                      <input
                        className="input"
                        type="time"
                        style={{ height: "34px", padding: "0 6px", fontSize: "12px", width: "95px" }}
                        value={item.eveningStart}
                        onChange={(e) => updateTime(index, "eveningStart", e.target.value)}
                      />
                      <span style={{ fontSize: "11px" }}>–</span>
                      <input
                        className="input"
                        type="time"
                        style={{ height: "34px", padding: "0 6px", fontSize: "12px", width: "95px" }}
                        value={item.eveningEnd}
                        onChange={(e) => updateTime(index, "eveningEnd", e.target.value)}
                      />
                    </div>
                  </div>
                ) : (
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#E11D48", textTransform: "uppercase" }}>
                    Weekly Off
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Slot Duration, Location & Leave Management */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Settings Card */}
          <div className="admin-widget-card">
            <h3 className="widget-title" style={{ margin: "0 0 14px" }}>
              Slot Settings &amp; Location
            </h3>

            <div className="field" style={{ marginBottom: "14px" }}>
              <label>Consultation Slot Duration</label>
              <select
                className="select"
                value={slotDuration}
                onChange={(e) => setSlotDuration(e.target.value)}
              >
                <option value="15">15 Minutes per patient (Standard)</option>
                <option value="20">20 Minutes per patient</option>
                <option value="30">30 Minutes per patient (Detailed)</option>
                <option value="45">45 Minutes per patient</option>
              </select>
            </div>

            <div className="field" style={{ marginBottom: "14px" }}>
              <label>Clinic Location / OPD Room</label>
              <input
                className="input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Buffer Time between Patients</label>
              <select className="select" defaultValue="5">
                <option value="0">No buffer time</option>
                <option value="5">5 Minutes cleaning / prep buffer</option>
                <option value="10">10 Minutes buffer</option>
              </select>
            </div>
          </div>

          {/* Doctor Leave Management */}
          <div className="admin-widget-card">
            <h3 className="widget-title" style={{ margin: "0 0 12px" }}>
              Leave Days &amp; Vacation Blocks
            </h3>

            <form onSubmit={handleAddLeave} style={{ marginBottom: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
                <input
                  className="input"
                  type="date"
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  required
                />
                <input
                  className="input"
                  placeholder="Reason for leave"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-ghost btn-sm btn-block"
                style={{ fontSize: "12.5px", color: "var(--primary)" }}
              >
                <IconPlus size={14} />
                <span>+ Block Leave Date</span>
              </button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {leaveDays.map((leave) => (
                <div
                  key={leave.id}
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    background: "#FAFBFF",
                    border: "1px solid #E2E5F8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "12.5px",
                  }}
                >
                  <div>
                    <strong>{leave.date}</strong>
                    <span style={{ display: "block", fontSize: "11px", color: "var(--muted)" }}>
                      {leave.reason}
                    </span>
                  </div>
                  <button
                    type="button"
                    style={{ background: "transparent", border: "none", color: "#E11D48", cursor: "pointer" }}
                    onClick={() => handleRemoveLeave(leave.id)}
                    title="Remove leave block"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
