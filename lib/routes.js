import { isTrustedLocalRequest, sendJson } from './http.js';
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
        await handler(request, response);
    };
}
/**
 * Register the plugin's HTTP API on DSH's web server.
 * @returns Disposer removing every registered route.
 */
export function mountRoutes(webServer, deps) {
    const disposers = [
        webServer.register({
            kind: 'exact',
            path: `${API_PREFIX}/status`,
            handler: guarded(['GET'], (_request, response) => {
                sendJson(response, 200, { ok: true, skillsRoot: deps.skillsRoot });
            }),
        }),
    ];
    return () => disposers.forEach(dispose => dispose());
}
