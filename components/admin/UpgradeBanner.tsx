"use client";

import React from "react";
import { useEntitlements } from "@/lib/entitlements-context";
import { PlanName } from "@/lib/entitlements";

interface UpgradeBannerProps {
  featureName: string;
  requiredPlan: "Multi" | "Full";
  description: string;
}

export default function UpgradeBanner({ featureName, requiredPlan, description }: UpgradeBannerProps) {
  const { setPlan } = useEntitlements();

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #EEF0FF 0%, #FFF2EA 100%)",
        border: "1.5px solid #D8DCFA",
        borderRadius: "16px",
        padding: "20px 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
        margin: "16px 0 24px",
        boxShadow: "0 4px 15px rgba(31,34,120,0.04)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            background: "var(--primary)",
            color: "#ffffff",
            display: "grid",
            placeItems: "center",
            fontSize: "20px",
            flexShrink: 0,
          }}
        >
          ◇
        </div>
        <div>
          <h4 style={{ fontSize: "16px", color: "var(--primary-dark)", margin: "0 0 3px" }}>
            {featureName} is included in the {requiredPlan} Plan
          </h4>
          <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0 }}>
            {description}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-cta btn-sm"
        style={{
          background: "var(--cta)",
          color: "#ffffff",
          borderRadius: "10px",
          fontWeight: 700,
          whiteSpace: "nowrap",
          border: "none",
          padding: "10px 18px",
          cursor: "pointer",
        }}
        onClick={() => setPlan(requiredPlan)}
      >
        Upgrade to {requiredPlan} Plan
      </button>
    </div>
  );
}
