import { describe, expect, it } from 'vitest'
import * as plugin from '../src/index.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

/** Just enough of a Cordis Context for `apply`: `inject` runs its callback with the services, `effect` runs and keeps the disposer. */
function fakeContext(services: Record<string, unknown>) {
  const disposers: Array<() => void> = []
  const ctx = {
    inject(names: string[], callback: (scoped: unknown) => void) {
      expect(names.every(n => n in services)).toBe(true)
      callback(services)
    },
    effect(callback: () => () => void) {
      disposers.push(callback())
    },
  }
  return { ctx, disposers }
}

describe('plugin entry', () => {
  it('exports its name', () => {
    expect(plugin.name).toBe('dsh-skills-manager')
  })

  it('registers the API routes on the webServer service and removes them on dispose', () => {
    const webServer = new FakeWebServer()
    const { ctx, disposers } = fakeContext({ webServer })
    plugin.apply(ctx as never)
    expect(webServer.routes.map(r => r.path)).toContain('/dsh-skills-manager/api/status')

    disposers.forEach(d => d())
    expect(webServer.routes).toHaveLength(0)
  })
})
