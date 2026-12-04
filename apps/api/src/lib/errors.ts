export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export const notFound = (what = "Топилмади") => new HttpError(404, what, "not_found");
export const forbidden = (msg = "Бу амал учун рухсат йўқ") => new HttpError(403, msg, "forbidden");
export const badRequest = (msg: string, code = "bad_request") => new HttpError(400, msg, code);
export const conflict = (msg: string, code = "conflict") => new HttpError(409, msg, code);
