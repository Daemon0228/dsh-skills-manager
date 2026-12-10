import type { IncomingMessage, ServerResponse } from 'node:http'
import { BadBodyError, isTrustedLocalRequest, readJsonBody, sendJson } from './http.js'
import { UnsafePathError } from './path-guard.js'
import { ConfirmationRequiredError, InvalidRequestError, NotManagedError, SwapFailedError, type SkillsManager } from './skills-manager.js'
import { NetworkError, SourceGoneError } from './skills-sh.js'

export const API_PREFIX = '/dsh-skills-manager/api'

type Handler = (request: IncomingMessage, response: ServerResponse) => void | Promise<void>

export interface Route {
  kind: 'exact' | 'prefix'
  path: string
  handler: Handler
}

/** Structural subset of DSH's `webServer` service. */
export interface WebServerService {
  register(route: Route): () => void
}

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
    if (!isTrustedLocalRequest(request)) {
      sendJson(response, 403, { error: 'untrusted request' })
      return
    }
    try {
      await handler(request, response)
    } catch (error) {
      const [status, payload] = errorResponse(error)
      sendJson(response, status, payload)
    }
  }
}

/** Map a SkillsManager error to a status and a `code` the UI switches on. */
function errorResponse(error: unknown): [number, Record<string, unknown>] {
  const message = error instanceof Error ? error.message : String(error)
  if (error instanceof InvalidRequestError || error instanceof BadBodyError) return [400, { error: message, code: 'invalid' }]
  if (error instanceof ConfirmationRequiredError) return [409, { error: message, code: 'confirm', existing: error.existing }]
  if (error instanceof NotManagedError) return [404, { error: message, code: 'not-managed' }]
  if (error instanceof SourceGoneError) return [410, { error: message, code: 'source-gone' }]
  if (error instanceof UnsafePathError) return [422, { error: message, code: 'unsafe' }]
  if (error instanceof NetworkError) return [502, { error: message, code: 'network' }]
  if (error instanceof SwapFailedError) return [500, { error: message, code: 'swap-failed', keptAt: error.keptAt }]
  return [500, { error: message, code: 'internal' }]
}

/** Only the literal `true` confirms; `"true"`, `1` and absence do not (ADR 0004). */
function confirmed(body: Record<string, unknown>): boolean {
  return body.confirm === true
}

function stringField(body: Record<string, unknown>, field: string): string {
  const value = body[field]
  return typeof value === 'string' ? value : ''
}

function query(request: IncomingMessage): URLSearchParams {
  return new URL(request.url ?? '/', 'http://localhost').searchParams
}

/**
 * Register the plugin's HTTP API on DSH's web server.
 * @returns Disposer removing every registered route.
 */
export function mountRoutes(webServer: WebServerService, manager: SkillsManager): () => void {
  const disposers = [
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/status`,
      handler: guarded(['GET'], (_request, response) => {
        sendJson(response, 200, { ok: true, skillsRoot: manager.skillsRoot })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/search`,
      handler: guarded(['GET'], async (request, response) => {
        const skills = await manager.search(query(request).get('q') ?? '')
        sendJson(response, 200, { skills })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/describe`,
      handler: guarded(['GET'], async (request, response) => {
        const params = query(request)
        const description = await manager.describe(params.get('source') ?? '', params.get('skillId') ?? '')
        sendJson(response, 200, { description })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/managed`,
      handler: guarded(['GET'], async (_request, response) => {
        sendJson(response, 200, { skills: await manager.listManaged() })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/install`,
      handler: guarded(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        const skill = await manager.install(
          { source: stringField(body, 'source'), skillId: stringField(body, 'skillId') },
          { confirm: confirmed(body) },
        )
        sendJson(response, 200, { skill })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/check-updates`,
      handler: guarded(['GET'], async (_request, response) => {
        sendJson(response, 200, { checks: await manager.checkUpdates() })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/update`,
      handler: guarded(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        const skill = await manager.update(stringField(body, 'name'), { confirm: confirmed(body) })
        sendJson(response, 200, { skill })
      }),
    }),
    webServer.register({
      kind: 'exact',
      path: `${API_PREFIX}/uninstall`,
      handler: guarded(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        await manager.uninstall(stringField(body, 'name'), { confirm: confirmed(body) })
        sendJson(response, 200, { ok: true })
      }),
    }),
  ]
  return () => disposers.forEach(dispose => dispose())
}
