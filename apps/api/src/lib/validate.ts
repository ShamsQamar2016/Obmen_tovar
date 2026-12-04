import type { ZodTypeAny, z } from "zod";
import { badRequest } from "./errors";

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const field = r.error.issues[0]?.path.join(".") || "-";
    throw badRequest("err.validation", "validation", { field });
  }
  return r.data;
}
