import { NextResponse } from 'next/server';
import { logger } from './logger';

const MB = 1024 * 1024;

export const LIMITS = {
  authBodyBytes: 16 * 1024,
  sourceJsonBytes: 5 * MB,
  /** Compressed archive, whether uploaded or downloaded from a Git host */
  archiveBytes: 50 * MB,
  /** Total source text after decompression */
  extractedBytes: 50 * MB,
  fileCount: 10_000,
} as const;

/** An error whose message is safe to show and which maps to a specific HTTP status */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers?: Record<string, string>
  ) {
    super(message);
  }
}

export function tooLarge(what: string, maxBytes: number): HttpError {
  const size = maxBytes >= MB ? `${maxBytes / MB} MB` : `${maxBytes / 1024} KB`;
  return new HttpError(413, `${what} is too large (maximum ${size})`);
}

/**
 * The response for anything a route threw. Only HttpError messages reach the visitor: other
 * errors can name tables, hosts or settings, so those go to the server log instead.
 */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof HttpError) {
    return NextResponse.json({ success: false, error: err.message }, { status: err.status, headers: err.headers });
  }
  logger.error({ err }, 'Request failed');
  return NextResponse.json({ success: false, error: 'Something went wrong on our side. Try again.' }, { status: 500 });
}

/**
 * Reads a request or response body, stopping as soon as it exceeds the limit.
 * Content-Length is only a shortcut: it can be missing or wrong.
 */
export async function readBodyLimited(
  source: Request | Response,
  maxBytes: number,
  what: string
): Promise<Buffer<ArrayBuffer>> {
  if (Number(source.headers.get('content-length')) > maxBytes) {
    await source.body?.cancel();
    throw tooLarge(what, maxBytes);
  }
  if (!source.body) return Buffer.alloc(0);

  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw tooLarge(what, maxBytes);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readJsonLimited(req: Request, maxBytes: number): Promise<any> {
  const body = await readBodyLimited(req, maxBytes, 'Request');
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON');
  }
}
