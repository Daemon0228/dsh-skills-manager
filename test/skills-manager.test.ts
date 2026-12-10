import { describe, expect, it } from 'vitest'
import { createSkillsManager, InvalidRequestError } from '../src/skills-manager.js'
import { NetworkError, type CatalogSkill, type SkillsShClient } from '../src/skills-sh.js'

const findSkills: CatalogSkill = {
  source: 'vercel-labs/skills',
  skillId: 'find-skills',
  name: 'find-skills',
  installs: 1234,
  pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
}

function manager(client: Partial<SkillsShClient>) {
  return createSkillsManager({
    skillsRoot: '/home/alice/.dsh/skills',
    skillsSh: { search: async () => [], describe: async () => null, download: async () => ({ files: [] }), ...client },
  })
}

describe('SkillsManager: search', () => {
  it('returns the Catalog Skills Skills.sh finds', async () => {
    expect(await manager({ search: async () => [findSkills] }).search('find')).toEqual([findSkills])
  })

  it('returns an empty list when nothing matches', async () => {
    expect(await manager({}).search('zzqxjv')).toEqual([])
  })

  it('passes a network failure through as a NetworkError', async () => {
    const m = manager({ search: async () => { throw new NetworkError('无法连接 Skills.sh') } })
    await expect(m.search('react')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('SkillsManager: describe', () => {
  it('returns the description of a Catalog Skill', async () => {
    let asked: string[] = []
    const m = manager({ describe: async (s, id) => ((asked = [s, id]), 'Helps users discover skills') })
    expect(await m.describe('vercel-labs/skills', 'find-skills')).toBe('Helps users discover skills')
    expect(asked).toEqual(['vercel-labs/skills', 'find-skills'])
  })

  it('returns null when Skills.sh has no description', async () => {
    expect(await manager({}).describe('a/b', 'c')).toBeNull()
  })

  it('passes a network failure through as a NetworkError', async () => {
    const m = manager({ describe: async () => { throw new NetworkError('无法连接 Skills.sh') } })
    await expect(m.describe('a/b', 'c')).rejects.toBeInstanceOf(NetworkError)
  })

  it.each([
    ['../..', 'c'],
    ['a/b', '../x'],
    ['a', 'c'],
    ['a/b', '.hidden'],
  ])('rejects source %j / skill id %j without calling Skills.sh', async (source, skillId) => {
    let called = false
    const m = manager({ describe: async () => ((called = true), null) })
    await expect(m.describe(source, skillId)).rejects.toBeInstanceOf(InvalidRequestError)
    expect(called).toBe(false)
  })
})
