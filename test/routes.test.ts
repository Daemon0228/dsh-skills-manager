import { describe, expect, it } from 'vitest'
import { mountRoutes } from '../src/routes.js'
import { createSkillsManager } from '../src/skills-manager.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

function setup() {
  const server = new FakeWebServer()
  mountRoutes(server, createSkillsManager({ skillsRoot: '/home/alice/.dsh/skills', skillsSh: { search: async () => [], describe: async () => null, download: async () => ({ files: [] }) } }))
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
    const res = await setup().request('POST', '/dsh-skills-manager/api/status', {
      headers: { origin: 'http://127.0.0.1:3080' },
    })
    expect(res.status).toBe(405)
  })
})

describe('host check', () => {
  it('rejects a request whose Host is not loopback, even when Origin matches it (DNS rebinding)', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/status', {
      headers: { host: 'evil.example:3080', origin: 'http://evil.example:3080', 'sec-fetch-site': 'same-origin' },
    })
    expect(res.status).toBe(403)
  })

  it('accepts localhost as the Host', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/status', {
      headers: { host: 'localhost:3080', origin: 'http://localhost:3080' },
    })
    expect(res.status).toBe(200)
  })
})
