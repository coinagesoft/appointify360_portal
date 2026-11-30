"use client";

import React from "react";
import DoctorBadge from "./DoctorBadge";
import { initialDoctors } from "@/fixtures/dashboard";

interface DoctorCellProps {
  doctorSlug: string;
  doctorName: string;
  canChange?: boolean;
  onChangeDoctor?: (doctorSlug: string) => void;
}

export default function DoctorCell({
  doctorSlug,
  doctorName,
  canChange = false,
  onChangeDoctor,
}: DoctorCellProps) {
  if (canChange && onChangeDoctor) {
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
          {initialDoctors.map((doc) => (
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
