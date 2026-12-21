import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

// Turns errors thrown inside a route handler into a JSON response.
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ", issues: err.issues }, { status: 400 });
  }
  console.error("Unhandled route error", err);
  return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
}

// Reads a JSON request body; a missing or malformed body becomes HttpError(400)
// instead of a SyntaxError (which errorResponse() would turn into a 500).
export async function readJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Body không phải JSON hợp lệ");
  }
}

// Like readJsonBody(), but an empty (or whitespace-only) body is allowed and becomes `{}`.
export async function readOptionalJsonBody(req: Request): Promise<unknown> {
  let text: string;
  try {
    text = await req.text();
  } catch {
    throw new HttpError(400, "Body không phải JSON hợp lệ");
  }
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "Body không phải JSON hợp lệ");
  }
}
