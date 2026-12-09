import type { IncomingMessage, ServerResponse } from 'node:http'
import { isSameOrigin, sendJson } from './http.js'

export const API_PREFIX = '/dsh-skills-manager/api'

export interface Route {
  kind: 'exact' | 'prefix'
  path: string
  handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>
}

/** Structural subset of DSH's `webServer` service. */
export interface WebServerService {
  register(route: Route): () => void
}

export interface RouteDeps {
  skillsRoot: string
}

type Handler = (request: IncomingMessage, response: ServerResponse) => void | Promise<void>

/**
 * Wrap a handler with the checks every route needs: allowed methods and
 * same-origin (ADR 0004).
 */
function guarded(methods: string[], handler: Handler): Handler {
  return async (request, response) => {
    if (!methods.includes(request.method ?? '')) {
      response.writeHead(405, { allow: methods.join(', ') })
      response.end()
      return
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: 'untrusted origin' })
      return
    }
    await handler(request, response)
  }
}

/**
 * Register the plugin's HTTP API on DSH's web server.
 * @returns Disposer removing every registered route.
 */
export function mountRoutes(webServer: WebServerService, deps: RouteDeps): () => void {
  const disposers = [
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/status`,
      handler: guarded(['GET', 'POST'], (_request, response) => {
        sendJson(response, 200, { ok: true, skillsRoot: deps.skillsRoot })
      }),
    }),
  ]
  return () => disposers.forEach(dispose => dispose())
}
