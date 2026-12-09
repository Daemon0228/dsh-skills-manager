import { describe, expect, it } from 'vitest'
import { mountRoutes } from '../src/routes.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

function setup() {
  const server = new FakeWebServer()
  mountRoutes(server, { skillsRoot: '/home/alice/.dsh/skills' })
  return server
}

describe('status route', () => {
  it('returns the Skills Root for a same-origin request', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/status', {
      headers: { 'sec-fetch-site': 'same-origin' },
    })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ ok: true, skillsRoot: '/home/alice/.dsh/skills' })
  })

  it('rejects a request from another origin', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/status', {
      headers: { origin: 'https://evil.example' },
    })
    expect(res.status).toBe(403)
  })

  it('rejects a request the browser marks as cross-site', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/status', {
      headers: { 'sec-fetch-site': 'cross-site' },
    })
    expect(res.status).toBe(403)
  })

  it('rejects an unsupported method', async () => {
    const res = await setup().request('DELETE', '/dsh-skills-manager/api/status', {
      headers: { origin: 'http://127.0.0.1:3080' },
    })
    expect(res.status).toBe(405)
  })
})

describe('state-changing requests', () => {
  it('are rejected without an Origin header', async () => {
    const res = await setup().request('POST', '/dsh-skills-manager/api/status', { body: {} })
    expect(res.status).toBe(403)
  })
})
