import type { TKey, TParams } from "@obmen/shared";

/** Хато матни эмас, таржима калити сақланади; матн сўров тилида error handler'да ясалади. */
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public key: TKey,
    public code?: string,
    public params?: TParams,
  ) {
    super(key);
  }
}

export const notFound = (key: TKey = "err.notFound") => new HttpError(404, key, "not_found");
export const forbidden = (key: TKey = "err.forbidden") => new HttpError(403, key, "forbidden");
export const badRequest = (key: TKey, code = "bad_request", params?: TParams) => new HttpError(400, key, code, params);
export const conflict = (key: TKey, code = "conflict") => new HttpError(409, key, code);
