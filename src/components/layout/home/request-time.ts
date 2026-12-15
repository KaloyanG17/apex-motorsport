import "server-only";
import { connection } from "next/server";

/** Wall-clock time for a request-time render (defers to request via connection(); never prerendered). */
export async function requestNow(): Promise<number> {
  await connection();
  return Date.now();
}
