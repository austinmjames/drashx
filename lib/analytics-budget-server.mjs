import "server-only";
import { Pool } from "pg";
import { createMetricsReservation } from "./analytics-budget-transport.mjs";

let reserve;
export function analyticsReservation(options) {
  if (!options) return undefined;
  if (!reserve) {
    const pool = new Pool(options);
    // A dropped idle client doesn't crash the runtime or expose credentials.
    pool.on("error", () => {});
    reserve = createMetricsReservation(pool);
  }
  return reserve;
}
