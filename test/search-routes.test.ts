import { describe, expect, it } from 'vitest'
import { mountRoutes } from '../src/routes.js'
import { createSkillsManager } from '../src/skills-manager.js'
import { NetworkError, type CatalogSkill, type SkillsShClient } from '../src/skills-sh.js'
import { FakeWebServer } from './helpers/fake-web-server.js'

const local = { headers: { 'sec-fetch-site': 'same-origin' } }

const findSkills: CatalogSkill = {
  source: 'vercel-labs/skills',
  skillId: 'find-skills',
  name: 'find-skills',
  installs: 1234,
  pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
}

function setup(client: Partial<SkillsShClient>) {
  const server = new FakeWebServer()
  const skillsSh: SkillsShClient = {
    search: async () => [],
    describe: async () => null,
    download: async () => ({ files: [] }),
    ...client,
  }
  mountRoutes(server, createSkillsManager({ skillsRoot: '/home/alice/.dsh/skills', skillsSh }))
  return server
}

describe('GET /search', () => {
  it('returns the Catalog Skills for the query', async () => {
    let asked = ''
    const server = setup({ search: async q => ((asked = q), [findSkills]) })
    const res = await server.request('GET', '/dsh-skills-manager/api/search?q=find', local)
    expect(asked).toBe('find')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ skills: [findSkills] })
  })

  it('returns an empty list for an empty result', async () => {
    const res = await setup({}).request('GET', '/dsh-skills-manager/api/search?q=zzqxjv', local)
    expect(res.body).toEqual({ skills: [] })
  })

  it('reports a network failure as 502 with a code the UI can show', async () => {
    const server = setup({ search: async () => { throw new NetworkError('无法连接 Skills.sh') } })
    const res = await server.request('GET', '/dsh-skills-manager/api/search?q=react', local)
    expect(res.status).toBe(502)
    expect(res.body).toEqual({ error: '无法连接 Skills.sh', code: 'network' })
  })

  it('rejects a cross-site request', async () => {
    const res = await setup({}).request('GET', '/dsh-skills-manager/api/search?q=react', {
      headers: { 'sec-fetch-site': 'cross-site' },
    })
    expect(res.status).toBe(403)
  })
})

describe('GET /describe', () => {
  it('returns the description of a Catalog Skill', async () => {
    let asked: string[] = []
    const server = setup({ describe: async (s, id) => ((asked = [s, id]), 'Helps users discover skills') })
    const res = await server.request('GET', '/dsh-skills-manager/api/describe?source=vercel-labs%2Fskills&skillId=find-skills', local)
    expect(asked).toEqual(['vercel-labs/skills', 'find-skills'])
    expect(res.body).toEqual({ description: 'Helps users discover skills' })
  })

  it('returns null when Skills.sh has no description', async () => {
    const res = await setup({}).request('GET', '/dsh-skills-manager/api/describe?source=a%2Fb&skillId=c', local)
    expect(res.body).toEqual({ description: null })
  })

  it('rejects a malformed source or skill id without calling Skills.sh', async () => {
    let called = false
    const server = setup({ describe: async () => ((called = true), null) })
    const res = await server.request('GET', '/dsh-skills-manager/api/describe?source=..%2F..&skillId=c', local)
    expect(res.status).toBe(400)
    expect(called).toBe(false)
  })
})
