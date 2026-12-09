import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountRoutes } from '../src/routes.js'
import { createSkillsManager } from '../src/skills-manager.js'
import { NetworkError, SourceGoneError, type SkillsShClient } from '../src/skills-sh.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

let skillsRoot: string

beforeEach(async () => {
  skillsRoot = join(await mkdtemp(join(tmpdir(), 'dsh-skills-manager-')), 'skills')
})

afterEach(async () => {
  await rm(join(skillsRoot, '..'), { recursive: true, force: true })
})

const json = { 'content-type': 'application/json', origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'same-origin' }
const body = { source: 'vercel-labs/skills', skillId: 'find-skills' }

function setup(download: SkillsShClient['download'] = async () => ({ files: [{ path: 'SKILL.md', contents: '# hi' }] })) {
  const server = new FakeWebServer()
  mountRoutes(server, createSkillsManager({ skillsRoot, skillsSh: { search: async () => [], describe: async () => null, download } }))
  return server
}

describe('POST /install', () => {
  it('installs and returns the Managed Skill, which GET /managed then lists', async () => {
    const server = setup()
    const res = await server.request('POST', '/dsh-skills-manager/api/install', { headers: json, body })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ skill: { name: 'find-skills', source: 'vercel-labs/skills' } })

    const list = await server.request('GET', '/dsh-skills-manager/api/managed', { headers: { 'sec-fetch-site': 'same-origin' } })
    expect(list.body).toMatchObject({ skills: [{ name: 'find-skills' }] })
  })

  it.each([
    ['no confirm', {}],
    ['confirm as a string', { confirm: 'true' }],
    ['confirm as 1', { confirm: 1 }],
  ])('answers 409 with the existing Source for an Overwrite with %s', async (_label, extra) => {
    await mkdir(join(skillsRoot, 'find-skills'), { recursive: true })
    await writeFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'mine')
    const res = await setup().request('POST', '/dsh-skills-manager/api/install', { headers: json, body: { ...body, ...extra } })
    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({ code: 'confirm', existing: { name: 'find-skills', source: null } })
  })

  it('overwrites with confirm: true', async () => {
    await mkdir(join(skillsRoot, 'find-skills'), { recursive: true })
    await writeFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'mine')
    const res = await setup().request('POST', '/dsh-skills-manager/api/install', { headers: json, body: { ...body, confirm: true } })
    expect(res.status).toBe(200)
  })

  it('answers 410 source-gone when Skills.sh no longer has the skill', async () => {
    const server = setup(async () => { throw new SourceGoneError('gone') })
    const res = await server.request('POST', '/dsh-skills-manager/api/install', { headers: json, body })
    expect(res.status).toBe(410)
    expect(res.body).toMatchObject({ code: 'source-gone' })
  })

  it('answers 502 network when the download fails', async () => {
    const server = setup(async () => { throw new NetworkError('无法连接 Skills.sh') })
    const res = await server.request('POST', '/dsh-skills-manager/api/install', { headers: json, body })
    expect(res.status).toBe(502)
    expect(res.body).toMatchObject({ code: 'network' })
  })

  it('answers 422 unsafe for a skill with an escaping path', async () => {
    const server = setup(async () => ({ files: [{ path: 'SKILL.md', contents: '' }, { path: '../x', contents: '' }] }))
    const res = await server.request('POST', '/dsh-skills-manager/api/install', { headers: json, body })
    expect(res.status).toBe(422)
    expect(res.body).toMatchObject({ code: 'unsafe' })
  })

  it('rejects a body that is not sent as JSON, so a cross-site form cannot post it', async () => {
    const res = await setup().request('POST', '/dsh-skills-manager/api/install', {
      headers: { ...json, 'content-type': 'text/plain' },
      body,
    })
    expect(res.status).toBe(400)
    expect(await readdir(join(skillsRoot, '..'))).toEqual([])
  })

  it('rejects a cross-origin request before touching the disk', async () => {
    const res = await setup().request('POST', '/dsh-skills-manager/api/install', {
      headers: { ...json, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      body: { ...body, confirm: true },
    })
    expect(res.status).toBe(403)
    expect(await readdir(join(skillsRoot, '..'))).toEqual([])
  })

  it('rejects GET', async () => {
    const res = await setup().request('GET', '/dsh-skills-manager/api/install', { headers: json })
    expect(res.status).toBe(405)
  })
})
