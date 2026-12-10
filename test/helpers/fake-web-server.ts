import { PassThrough } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Route, WebServerService } from '../../src/routes.js'

export interface FakeResponse {
  status: number
  headers: Record<string, string>
  body: unknown
}

/** An in-memory stand-in for DSH's `webServer` service. */
export class FakeWebServer implements WebServerService {
  routes: Route[] = []

  register(route: Route): () => void {
    this.routes.push(route)
    return () => {
      this.routes = this.routes.filter(r => r !== route)
    }
  }

  async request(
    method: string,
    url: string,
    options: { headers?: Record<string, string>; body?: unknown } = {},
  ): Promise<FakeResponse> {
    const path = url.split('?')[0]!
    const route = this.routes.find(r => (r.kind === 'exact' ? r.path === path : path.startsWith(r.path)))
    if (!route) throw new Error(`no route for ${path}`)

    const stream = new PassThrough()
    const request = Object.assign(stream, {
      method,
      url,
      headers: { host: '127.0.0.1:3080', ...lowerKeys(options.headers ?? {}) },
    }) as unknown as IncomingMessage
    stream.end(options.body === undefined ? '' : JSON.stringify(options.body))

    let status = 200
    let headers: Record<string, string> = {}
    let raw = ''
    const response = {
      writeHead(code: number, h: Record<string, string> = {}) {
        status = code
        headers = h
        return response
      },
      end(chunk?: string) {
        raw = chunk ?? ''
      },
    } as unknown as ServerResponse

    await route.handler(request, response)
    return { status, headers, body: raw ? JSON.parse(raw) : undefined }
  }
}

function lowerKeys(h: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]))
}
