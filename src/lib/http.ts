import { NextResponse } from 'next/server';
import { noteRequest } from './command/request-log';
import { ZodError } from 'zod';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, message: string, code = 'ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  // Best-effort request log: fire and forget, never on the response path.
  noteRequest(false);
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(status: number, message: string, code = 'ERROR', details?: unknown) {
  noteRequest(status >= 500);
  return NextResponse.json({ ok: false, error: { message, code, details } }, { status });
}

export function handleError(err: unknown) {
  if (err instanceof ApiError) {
    return fail(err.status, err.message, err.code, err.details);
  }
  if (err instanceof ZodError) {
    return fail(422, 'بيانات غير صالحة / Invalid input', 'VALIDATION_ERROR', err.flatten());
  }
  console.error('[api]', err);
  return fail(500, 'خطأ داخلي في الخادم / Internal server error', 'INTERNAL');
}

export function clientIp(req: Request): string {
  const h = req.headers;
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim();
  return h.get('x-real-ip') || '0.0.0.0';
}

export async function readJson<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, 'JSON غير صالح / Invalid JSON', 'BAD_JSON');
  }
}

export function noStore(res: NextResponse) {
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
