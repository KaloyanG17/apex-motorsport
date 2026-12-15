/**
 * Load a module that another agent may not have landed yet, WITHOUT making `tsc` fail.
 * The specifier is passed through a variable so TypeScript doesn't resolve it statically;
 * Vitest still resolves the `@/` alias at runtime.
 */
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(__dirname, "..", "..");

export type LoadResult<T> = { ok: true; mod: T } | { ok: false; reason: string };

function isMissingModuleError(e: unknown, spec: string): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /Cannot find (module|package)|Failed to (load|resolve)|does the file exist|ERR_MODULE_NOT_FOUND/i.test(msg) && msg.includes(spec.replace(/^@\//, ""));
}

export async function tryImport<T>(spec: string): Promise<LoadResult<T>> {
  try {
    const s = spec; // non-literal on purpose
    const mod = (await import(/* @vite-ignore */ s)) as T;
    return { ok: true, mod };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, reason: isMissingModuleError(e, spec) ? `module not found: ${spec}` : `failed to load ${spec}: ${msg}` };
  }
}

/** Throws a clear error if the module is missing — use when the test MUST fail until the feature lands. */
export async function requireModule<T>(spec: string, owner: string): Promise<T> {
  const r = await tryImport<T>(spec);
  if (!r.ok) throw new Error(`[QA] ${r.reason} — owned by ${owner}. This test encodes the contract and will pass once it lands.`);
  return r.mod;
}

/** Does `src/<rel>` exist on disk? */
export function srcExists(rel: string): boolean {
  return fs.existsSync(path.join(ROOT, "src", rel));
}

/** Recursively list every `route.ts` under src/app/api, as paths relative to src/app (posix). */
export function listApiRoutes(): string[] {
  const base = path.join(ROOT, "src", "app", "api");
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/^route\.(ts|tsx|js)$/.test(ent.name)) out.push(path.relative(path.join(ROOT, "src", "app"), p).split(path.sep).join("/"));
    }
  };
  walk(base);
  return out.sort();
}
