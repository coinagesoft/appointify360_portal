"use client";

import React from "react";
import { initialDoctors } from "@/fixtures/dashboard";

interface DoctorBadgeProps {
  doctorSlug?: string;
  doctorName?: string;
  size?: "sm" | "md" | "lg";
  showSpecialty?: boolean;
}

export default function DoctorBadge({
  doctorSlug,
  doctorName,
  size = "md",
  showSpecialty = false,
}: DoctorBadgeProps) {
  const doctor = initialDoctors.find(
    (d) => d.slug === doctorSlug || d.name === doctorName
  ) || {
    name: doctorName || "Dr. Tejas Kolhe",
    avatar: "TK",
    color: "#565ACF",
    specialty: "General Physician",
  };

  const avatarSizes = {
    sm: { width: "24px", height: "24px", fontSize: "10px" },
    md: { width: "32px", height: "32px", fontSize: "11px" },
    lg: { width: "42px", height: "42px", fontSize: "14px" },
  };

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      <div
        style={{
          ...avatarSizes[size],
          borderRadius: "50%",
          background: doctor.color,
          color: "#ffffff",
          display: "grid",
          placeItems: "center",
          fontWeight: 800,
          flexShrink: 0,
        }}
        title={doctor.name}
      >
        {doctor.avatar}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <strong style={{ fontSize: size === "sm" ? "12px" : "13.5px", color: "var(--primary-dark)" }}>
          {doctor.name}
        </strong>
        {showSpecialty && (
          <span style={{ fontSize: "11px", color: "var(--muted)" }}>
            {doctor.specialty}
          </span>
        )}
      </div>
    </div>
  );
}
