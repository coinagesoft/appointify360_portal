import "server-only";

// Stable service facade: API routes keep importing from "@/lib/clinic-data".
export * from "./clinic-data/index";
