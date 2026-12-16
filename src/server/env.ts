import "server-only";
import { z } from "zod";

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional().default(""),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  INGEST_TOKEN: z.string().min(8),
  OPENF1_BASE_URL: z.string().url().default("https://api.openf1.org/v1"),
  JOLPICA_BASE_URL: z.string().url().default("https://api.jolpi.ca/ergast/f1"),
  /** Optional bearer token from a paid OpenF1 account (enables real-time data). */
  OPENF1_ACCESS_TOKEN: z.string().optional(),
  SEED_FIXTURES: z.enum(["true", "false"]).default("true"),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

/** Validated server environment. Throws a readable error on misconfiguration. Never import from client code. */
export function env(): Env {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration — ${issues}`);
  }
  cached = parsed.data;
  return cached;
}
