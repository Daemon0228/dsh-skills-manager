/**
 * dsh-skills-manager host entry: mounts the plugin's HTTP API once DSH
 * provides the webServer service. The browser half (client/client.js) adds
 * the「技能管理」settings section that calls this API.
 */

import { mountRoutes, type WebServerService } from './routes.js'
import { createSkillsManager } from './skills-manager.js'
import { resolveSkillsRoot } from './skills-root.js'
import { createSkillsShClient } from './skills-sh.js'

export const name = 'dsh-skills-manager'

/** Structural subset of the Cordis Context this plugin touches. */
export interface PluginContext {
  inject(services: string[], callback: (scoped: { webServer: WebServerService }) => void): void
  effect(callback: () => () => void, label?: string): void
}

export function apply(ctx: PluginContext): void {
  ctx.inject(['webServer'], scoped => {
    // The scoped ctx is a fiber proxy; read the service out before use.
    const webServer = scoped.webServer
    const manager = createSkillsManager({ skillsRoot: resolveSkillsRoot(), skillsSh: createSkillsShClient() })
    ctx.effect(() => mountRoutes(webServer, manager), 'dsh-skills-manager: http routes')
  })
}
