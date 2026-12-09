import type { IncomingMessage, ServerResponse } from 'node:http'

/** Write a JSON payload with no-store caching. */
export function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]'])

/** True when a `host[:port]` authority names this machine. */
function isLoopbackAuthority(authority: string): boolean {
  try {
    return LOOPBACK_HOSTNAMES.has(new URL(`http://${authority}`).hostname)
  } catch {
    return false
  }
}

/**
 * True when the request comes from the DSH WebUI on this machine. DSH does
 * not access-check third-party routes, so every route calls this (ADR 0004).
 *
 * - `Host` must be a loopback name. Comparing `Origin` with `Host` alone is
 *   not enough: under DNS rebinding both name the attacker's domain.
 * - A browser marks cross-site requests with `Sec-Fetch-Site`; anything but
 *   `same-origin` is rejected.
 * - When an `Origin` header is present, its host must equal `Host`.
 * - State-changing methods must carry an `Origin` header; browsers always
 *   send one on POST, so its absence means a non-browser or a stripped request.
 */
export function isTrustedLocalRequest(request: IncomingMessage): boolean {
  const host = request.headers.host
  if (host === undefined || !isLoopbackAuthority(host)) return false

  const site = request.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin') return false

  const origin = request.headers.origin
  if (origin === undefined) {
    return request.method === 'GET' || request.method === 'HEAD'
  }
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
