import type { IncomingMessage, ServerResponse } from 'node:http'

/** Write a JSON payload with no-store caching. */
export function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

/**
 * True when the request comes from the DSH WebUI itself. DSH does not
 * access-check third-party routes, so every route calls this (ADR 0004).
 *
 * - A browser marks cross-site requests with `Sec-Fetch-Site`; anything but
 *   `same-origin` is rejected.
 * - When an `Origin` header is present, its host must equal `Host`.
 * - State-changing methods must carry an `Origin` header; browsers always
 *   send one on POST, so its absence means a non-browser or a stripped request.
 */
export function isSameOrigin(request: IncomingMessage): boolean {
  const site = request.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin') return false

  const origin = request.headers.origin
  const host = request.headers.host
  if (origin === undefined) {
    return request.method === 'GET' || request.method === 'HEAD'
  }
  if (host === undefined) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** Read and parse a JSON request body, rejecting anything over `maxBytes`. */
export async function readJsonBody(request: IncomingMessage, maxBytes = 65536): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > maxBytes) throw new Error('request body too large')
    chunks.push(buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? (JSON.parse(text) as unknown) : {}
}
