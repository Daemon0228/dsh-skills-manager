import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountRoutes } from '../src/routes.js'
import { createSkillsManager } from '../src/skills-manager.js'
import type { SkillFile } from '../src/skills-sh.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

let skillsRoot: string

beforeEach(async () => {
  skillsRoot = join(await mkdtemp(join(tmpdir(), 'dsh-skills-manager-')), 'skills')
})

afterEach(async () => {
  await rm(join(skillsRoot, '..'), { recursive: true, force: true })
})

const json = { 'content-type': 'application/json', origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'same-origin' }

async function setup() {
  let served: SkillFile[] = [{ path: 'SKILL.md', contents: 'v1' }]
  const server = new FakeWebServer()
  const manager = createSkillsManager({
    skillsRoot,
    skillsSh: { search: async () => [], describe: async () => null, download: async () => ({ files: served }) },
  })
  mountRoutes(server, manager)
  await manager.install({ source: 'vercel-labs/skills', skillId: 'find-skills' }, { confirm: false })
  return {
    server,
    serve(contents: string) {
      served = [{ path: 'SKILL.md', contents }]
    },
  }
}

describe('GET /check-updates', () => {
  it('reports each Managed Skill', async () => {
    const { server, serve } = await setup()
    serve('v2')
    const res = await server.request('GET', '/dsh-skills-manager/api/check-updates', { headers: { 'sec-fetch-site': 'same-origin' } })
    expect(res.body).toEqual({ checks: [{ name: 'find-skills', status: 'update-available', localModification: false }] })
  })
})

describe('POST /update', () => {
  it.each([
    ['no confirm', {}],
    ['confirm as a string', { confirm: 'true' }],
  ])('answers 409 and leaves the skill alone with %s', async (_label, extra) => {
    const { server, serve } = await setup()
    serve('v2')
    const res = await server.request('POST', '/dsh-skills-manager/api/update', { headers: json, body: { name: 'find-skills', ...extra } })
    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({ code: 'confirm', existing: { name: 'find-skills', source: 'vercel-labs/skills' } })
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe('v1')
  })

  it('updates with confirm: true', async () => {
    const { server, serve } = await setup()
    serve('v2')
    const res = await server.request('POST', '/dsh-skills-manager/api/update', { headers: json, body: { name: 'find-skills', confirm: true } })
    expect(res.status).toBe(200)
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe('v2')
  })

  it('answers 404 not-managed for a folder without an Install Record', async () => {
    const { server } = await setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/update', { headers: json, body: { name: 'nope', confirm: true } })
    expect(res.status).toBe(404)
    expect(res.body).toMatchObject({ code: 'not-managed' })
  })

  it('rejects a cross-origin request', async () => {
    const { server, serve } = await setup()
    serve('v2')
    const res = await server.request('POST', '/dsh-skills-manager/api/update', {
      headers: { ...json, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      body: { name: 'find-skills', confirm: true },
    })
    expect(res.status).toBe(403)
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe('v1')
  })
})

describe('POST /uninstall', () => {
  it('answers 409 and deletes nothing without confirm: true', async () => {
    const { server } = await setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/uninstall', { headers: json, body: { name: 'find-skills', confirm: 'yes' } })
    expect(res.status).toBe(409)
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe('v1')
  })

  it('deletes the skill with confirm: true', async () => {
    const { server } = await setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/uninstall', { headers: json, body: { name: 'find-skills', confirm: true } })
    expect(res.status).toBe(200)
    await expect(readFile(join(skillsRoot, 'find-skills', 'SKILL.md'))).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('answers 422 unsafe for a name like ..', async () => {
    const { server } = await setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/uninstall', { headers: json, body: { name: '..', confirm: true } })
    expect(res.status).toBe(422)
  })

  it('rejects a cross-origin request and deletes nothing', async () => {
    const { server } = await setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/uninstall', {
      headers: { ...json, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      body: { name: 'find-skills', confirm: true },
    })
    expect(res.status).toBe(403)
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe('v1')
  })
})
