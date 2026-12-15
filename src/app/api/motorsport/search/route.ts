import { connection } from "next/server";
import { z } from "zod";
import { handle, ok } from "@/server/api";
import { searchEntities } from "@/features/motorsport/server";
import { queryOf } from "../_query";

const Query = z.object({ q: z.string().trim().min(2).max(80), limit: z.coerce.number().int().min(1).max(50).default(10) });

/** GET /api/motorsport/search?q=verst&limit=10 → EntityRef[] (drivers, teams, meetings, circuits) */
export const GET = handle(async (req: Request) => {
  await connection();
  const q = Query.parse(queryOf(req));
  const data = await searchEntities(q.q, q.limit);
  return ok(data, { total: data.length });
});
