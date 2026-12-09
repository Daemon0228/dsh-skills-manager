/**
 * dsh-skills-manager host entry: mounts the plugin's HTTP API once DSH
 * provides the webServer service. The browser half (client/client.js) adds
 * the「技能管理」settings section that calls this API.
 */
import { mountRoutes } from './routes.js';
import { resolveSkillsRoot } from './skills-root.js';
import { createSkillsShClient } from './skills-sh.js';
export const name = 'dsh-skills-manager';
export function apply(ctx) {
    ctx.inject(['webServer'], scoped => {
        // The scoped ctx is a fiber proxy; read the service out before use.
        const webServer = scoped.webServer;
        ctx.effect(() => mountRoutes(webServer, { skillsRoot: resolveSkillsRoot(), skillsSh: createSkillsShClient() }), 'dsh-skills-manager: http routes');
    });
}
