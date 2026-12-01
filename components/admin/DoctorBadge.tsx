"use client";

import React from "react";

interface DoctorBadgeProps {
  doctorSlug?: string;
  doctorName?: string;
  size?: "sm" | "md" | "lg";
}

export default function DoctorBadge({
  doctorName,
  size = "md",
}: DoctorBadgeProps) {
  const name = doctorName?.trim() || "Not assigned";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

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
          background: "#565ACF",
          color: "#ffffff",
          display: "grid",
          placeItems: "center",
          fontWeight: 800,
          flexShrink: 0,
        }}
        title={name}
      >
        {initials}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <strong style={{ fontSize: size === "sm" ? "12px" : "13.5px", color: "var(--primary-dark)" }}>
          {name}
        </strong>
      </div>
    </div>
  );
}
