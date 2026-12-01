"use client";

import React from "react";
import DoctorBadge from "./DoctorBadge";

interface DoctorCellProps {
  doctorSlug: string;
  doctorName: string;
  doctors?: { name: string; slug: string }[];
  canChange?: boolean;
  onChangeDoctor?: (doctorSlug: string) => void;
}

export default function DoctorCell({
  doctorSlug,
  doctorName,
  doctors = [],
  canChange = false,
  onChangeDoctor,
}: DoctorCellProps) {
  if (canChange && onChangeDoctor && doctors.length > 0) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <DoctorBadge doctorSlug={doctorSlug} doctorName={doctorName} size="sm" />
        <select
          value={doctorSlug}
          onChange={(e) => onChangeDoctor(e.target.value)}
          style={{
            fontSize: "11px",
            padding: "2px 6px",
            border: "1px solid #D8DCFA",
            borderRadius: "6px",
            background: "#FAFBFF",
            color: "var(--ink)",
            cursor: "pointer",
          }}
        >
          {!doctors.some((doctor) => doctor.slug === doctorSlug) && (
            <option value={doctorSlug}>{doctorName || "Not assigned"}</option>
          )}
          {doctors.map((doc) => (
            <option key={doc.slug} value={doc.slug}>
              {doc.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return <DoctorBadge doctorSlug={doctorSlug} doctorName={doctorName} size="sm" />;
}
