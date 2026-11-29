import "server-only";
import { z } from "zod";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: "VALIDATION" | "FORBIDDEN" | "NOT_FOUND" | "ERROR"; fields?: Record<string, string> };

/** Wraps a server action body: maps exceptions to safe, generic client errors (no stack traces / internals leak). */
export async function safeAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (e) {
    if (e instanceof z.ZodError) {
      const fields: Record<string, string> = {};
      for (const issue of e.issues) fields[issue.path.join(".")] = issue.message;
      return { ok: false, error: "VALIDATION", fields };
    }
    if (e instanceof Error && (e.message === "UNAUTHORIZED" || e.message === "FORBIDDEN")) return { ok: false, error: "FORBIDDEN" };
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: "NOT_FOUND" };
    console.error("[action] unexpected error", e instanceof Error ? e.message : "unknown");
    return { ok: false, error: "ERROR" };
  }
}

/** Converts FormData into a plain object; empty strings become undefined so optional fields validate cleanly. */
export function formToObject(fd: FormData) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    obj[k] = v.trim() === "" ? undefined : v.trim();
  }
  return obj;
}

export const zOptStr = (max = 200) => z.string().max(max).optional().transform((v) => v ?? null);
export const zOptNum = z.coerce.number().finite().nonnegative().max(10_000_000).optional().transform((v) => v ?? null);
export const zOptDate = z.coerce.date().optional().transform((v) => v ?? null);
export const zBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
