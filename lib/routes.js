import { isTrustedLocalRequest, sendJson } from './http.js';
import { InvalidRequestError } from './skills-manager.js';
import { NetworkError } from './skills-sh.js';
export const API_PREFIX = '/dsh-skills-manager/api';
/**
 * Wrap a handler with the checks every route needs: allowed methods and
 * same-origin (ADR 0004).
 */
function guarded(methods, handler) {
    return async (request, response) => {
        if (!methods.includes(request.method ?? '')) {
            response.writeHead(405, { allow: methods.join(', ') });
            response.end();
            return;
        }
        if (!isTrustedLocalRequest(request)) {
            sendJson(response, 403, { error: 'untrusted request' });
            return;
        }
        try {
            await handler(request, response);
        }
        catch (error) {
            if (error instanceof InvalidRequestError) {
                sendJson(response, 400, { error: error.message, code: 'invalid' });
                return;
            }
            if (error instanceof NetworkError) {
                sendJson(response, 502, { error: error.message, code: 'network' });
                return;
            }
            sendJson(response, 500, { error: error instanceof Error ? error.message : String(error), code: 'internal' });
        }
    };
}
function query(request) {
    return new URL(request.url ?? '/', 'http://localhost').searchParams;
}
/**
 * Register the plugin's HTTP API on DSH's web server.
 * @returns Disposer removing every registered route.
 */
export function mountRoutes(webServer, manager) {
    const disposers = [
        webServer.register({
            kind: 'exact',
            path: `${API_PREFIX}/status`,
            handler: guarded(['GET'], (_request, response) => {
                sendJson(response, 200, { ok: true, skillsRoot: manager.skillsRoot });
            }),
        }),
        webServer.register({
            kind: 'exact',
            path: `${API_PREFIX}/search`,
            handler: guarded(['GET'], async (request, response) => {
                const skills = await manager.search(query(request).get('q') ?? '');
                sendJson(response, 200, { skills });
            }),
        }),
        webServer.register({
            kind: 'exact',
            path: `${API_PREFIX}/describe`,
            handler: guarded(['GET'], async (request, response) => {
                const params = query(request);
                const description = await manager.describe(params.get('source') ?? '', params.get('skillId') ?? '');
                sendJson(response, 200, { description });
            }),
        }),
    ];
    return () => disposers.forEach(dispose => dispose());
}
