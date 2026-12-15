"use client";

import React from "react";
import { useEntitlements } from "@/lib/entitlements-context";

interface UpgradeBannerProps {
  featureName: string;
  requiredPlan: "Multi" | "Full";
  description: string;
}

export default function UpgradeBanner({ featureName, requiredPlan, description }: UpgradeBannerProps) {
  const { availablePlans } = useEntitlements();

  const targetPlan =
    availablePlans.find((p) =>
      requiredPlan === "Full"
        ? p.features.includes("pathology_workflow") || p.features.includes("emr_vitals")
        : p.features.includes("revenue_analytics") || p.features.includes("pharmacy_inventory")
    ) ||
    availablePlans.find((p) => p.name.toLowerCase() === requiredPlan.toLowerCase()) ||
    availablePlans[availablePlans.length - 1];

  const targetName = targetPlan?.name || requiredPlan;

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #E3F3FF 0%, #FFF2EA 100%)",
        border: "1.5px solid #D6E5F0",
        borderRadius: "16px",
        padding: "20px 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
        margin: "16px 0 24px",
        boxShadow: "0 4px 15px rgba(31,34,120,0.04)",
        flexWrap: "wrap",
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
            {featureName} is included in the {targetName} Plan
          </h4>
          <p style={{ fontSize: "13px", color: "var(--muted)", margin: 0 }}>
            {description}
          </p>
        </div>
      </div>

      <span
        style={{
          fontSize: "12.5px",
          fontWeight: 700,
          color: "var(--primary)",
          background: "#ffffff",
          border: "1px solid #D6E5F0",
          padding: "8px 14px",
          borderRadius: "10px",
          whiteSpace: "nowrap",
        }}
      >
        Contact Administrator to Upgrade
      </span>
    </div>
  );
}
