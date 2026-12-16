import "server-only";

// Stable service facade: API routes keep importing from "@/lib/clinic-data".
export * from "./clinic-data/index";
// Keep this guard explicitly exposed through the stable facade used by API routes.
export { requireClinicFeature } from "./clinic-data/context";
