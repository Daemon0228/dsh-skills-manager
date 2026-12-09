import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { INSTALL_RECORD } from '../src/install-record.js'
import { UnsafePathError } from '../src/path-guard.js'
import {
  ConfirmationRequiredError,
  createSkillsManager,
  InvalidRequestError,
  type SkillsManager,
} from '../src/skills-manager.js'
import { NetworkError, SourceGoneError, type SkillFile, type SkillsShClient } from '../src/skills-sh.js'

let sandbox: string
let skillsRoot: string

beforeEach(async () => {
  // The Skills Root sits inside a sandbox so tests can assert nothing was written next to it.
  sandbox = await mkdtemp(join(tmpdir(), 'dsh-skills-manager-'))
  skillsRoot = join(sandbox, 'skills')
})

afterEach(async () => {
  await rm(sandbox, { recursive: true, force: true })
})

const findSkills = { source: 'vercel-labs/skills', skillId: 'find-skills' }
const skillMd = '---\nname: find-skills\ndescription: Find skills\n---\n# Find skills\n'
const files: SkillFile[] = [
  { path: 'SKILL.md', contents: skillMd },
  { path: 'rules/a.md', contents: 'rule a' },
]

function manager(download: SkillsShClient['download'], now = () => new Date('2026-12-09T10:00:00.000Z')): SkillsManager {
  return createSkillsManager({
    skillsRoot,
    skillsSh: { search: async () => [], describe: async () => null, download },
    now,
  })
}

const serves = (served: SkillFile[]) => async () => ({ files: served })

async function tree(dir: string): Promise<string[]> {
  const out: string[] = []
  async function walk(d: string, prefix: string) {
    let entries
    try {
      entries = await readdir(d, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name
      if (e.isDirectory()) await walk(join(d, e.name), rel)
      else out.push(rel)
    }
  }
  await walk(dir, '')
  return out.sort()
}

async function writeSkill(name: string, extra: Record<string, string> = {}) {
  await mkdir(join(skillsRoot, name), { recursive: true })
  await writeFile(join(skillsRoot, name, 'SKILL.md'), `---\nname: ${name}\n---\nhand-written\n`)
  for (const [path, contents] of Object.entries(extra)) await writeFile(join(skillsRoot, name, path), contents)
}

describe('install', () => {
  it('writes the skill files and an Install Record into the Skills Root', async () => {
    const installed = await manager(serves(files)).install(findSkills, { confirm: false })

    expect(await tree(skillsRoot)).toEqual(['find-skills/.skills-manager.json', 'find-skills/SKILL.md', 'find-skills/rules/a.md'])
    expect(await readFile(join(skillsRoot, 'find-skills', 'SKILL.md'), 'utf8')).toBe(skillMd)
    const record = JSON.parse(await readFile(join(skillsRoot, 'find-skills', INSTALL_RECORD), 'utf8'))
    expect(record).toMatchObject({
      source: 'vercel-labs/skills',
      skillId: 'find-skills',
      pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
      installedAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
    })
    expect(record.contentHash).toMatch(/^[0-9a-f]{64}$/)
    expect(installed).toMatchObject({ name: 'find-skills', source: 'vercel-labs/skills' })
  })

  it('creates the Skills Root when it does not exist yet', async () => {
    await manager(serves(files)).install(findSkills, { confirm: false })
    expect(await readdir(sandbox)).toEqual(['skills'])
  })

  it('lists the installed skill as a Managed Skill', async () => {
    const m = manager(serves(files))
    await m.install(findSkills, { confirm: false })
    expect(await m.listManaged()).toEqual([
      {
        name: 'find-skills',
        source: 'vercel-labs/skills',
        skillId: 'find-skills',
        pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
        installedAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
      },
    ])
  })

  it('needs confirmation to install a skill that is already installed, naming its Source', async () => {
    const m = manager(serves(files))
    await m.install(findSkills, { confirm: false })
    const error = await m.install(findSkills, { confirm: false }).catch(e => e)
    expect(error).toBeInstanceOf(ConfirmationRequiredError)
    expect(error.existing).toEqual({ name: 'find-skills', source: 'vercel-labs/skills' })
  })

  it('needs confirmation to overwrite an Unmanaged Skill, and leaves it untouched without it', async () => {
    await writeSkill('find-skills', { 'notes.md': 'mine' })
    let downloaded = false
    const m = manager(async () => ((downloaded = true), { files }))

    const error = await m.install(findSkills, { confirm: false }).catch(e => e)

    expect(error).toBeInstanceOf(ConfirmationRequiredError)
    expect(error.existing).toEqual({ name: 'find-skills', source: null })
    expect(downloaded).toBe(false)
    expect(await tree(skillsRoot)).toEqual(['find-skills/SKILL.md', 'find-skills/notes.md'])
  })

  it('replaces the whole folder on a confirmed Overwrite', async () => {
    await writeSkill('find-skills', { 'notes.md': 'mine' })
    await manager(serves(files)).install(findSkills, { confirm: true })
    expect(await tree(skillsRoot)).toEqual(['find-skills/.skills-manager.json', 'find-skills/SKILL.md', 'find-skills/rules/a.md'])
  })

  it('does not list Unmanaged Skills, dot folders or loose files', async () => {
    await writeSkill('hand-written')
    await mkdir(join(skillsRoot, '.system'), { recursive: true })
    await writeFile(join(skillsRoot, 'loose.md'), 'x')
    const m = manager(serves(files))
    await m.install(findSkills, { confirm: false })
    expect((await m.listManaged()).map(s => s.name)).toEqual(['find-skills'])
  })

  it('treats a folder with a corrupt Install Record as Unmanaged', async () => {
    await writeSkill('find-skills', { [INSTALL_RECORD]: '{not json' })
    expect(await manager(serves(files)).listManaged()).toEqual([])
  })

  it('returns an empty list when the Skills Root does not exist', async () => {
    expect(await manager(serves(files)).listManaged()).toEqual([])
  })

  it('reports Source Gone and leaves the Skills Root unchanged', async () => {
    await writeSkill('other')
    const m = manager(async () => { throw new SourceGoneError('gone') })
    await expect(m.install(findSkills, { confirm: false })).rejects.toBeInstanceOf(SourceGoneError)
    expect(await tree(skillsRoot)).toEqual(['other/SKILL.md'])
  })

  it('leaves the existing skill in place when the download fails during a confirmed Overwrite', async () => {
    await writeSkill('find-skills', { 'notes.md': 'mine' })
    const m = manager(async () => { throw new NetworkError('无法连接 Skills.sh') })
    await expect(m.install(findSkills, { confirm: true })).rejects.toBeInstanceOf(NetworkError)
    expect(await tree(skillsRoot)).toEqual(['find-skills/SKILL.md', 'find-skills/notes.md'])
  })

  it('rejects a download without a SKILL.md', async () => {
    const m = manager(serves([{ path: 'README.md', contents: 'x' }]))
    await expect(m.install(findSkills, { confirm: false })).rejects.toBeInstanceOf(UnsafePathError)
    expect(await tree(sandbox)).toEqual([])
  })

  it('rejects a malformed Source or skill id without downloading', async () => {
    let downloaded = false
    const m = manager(async () => ((downloaded = true), { files }))
    await expect(m.install({ source: '../..', skillId: 'x' }, { confirm: false })).rejects.toBeInstanceOf(InvalidRequestError)
    expect(downloaded).toBe(false)
  })
})

describe('path safety', () => {
  it.each([
    ['an absolute POSIX path', '/etc/evil'],
    ['an absolute Windows path', 'C:\\evil.txt'],
    ['a drive-relative Windows path', 'C:evil.txt'],
    ['a UNC path', '\\\\host\\share\\evil'],
    ['a parent traversal', '../evil.md'],
    ['a nested parent traversal', 'rules/../../evil.md'],
    ['a backslash traversal', 'rules\\..\\..\\evil.md'],
    ['the Install Record', INSTALL_RECORD],
    ['the Install Record in another case', '.Skills-Manager.JSON'],
    ['an empty path', ''],
    ['a NUL byte', 'a\0.md'],
  ])('aborts the whole install on %s and writes nothing anywhere', async (_label, path) => {
    const m = manager(serves([...files, { path, contents: 'pwned' }]))
    await expect(m.install(findSkills, { confirm: false })).rejects.toBeInstanceOf(UnsafePathError)
    expect(await tree(sandbox)).toEqual([])
  })

  it('aborts on a duplicate file path', async () => {
    const m = manager(serves([...files, { path: 'rules/a.md', contents: 'again' }]))
    await expect(m.install(findSkills, { confirm: false })).rejects.toBeInstanceOf(UnsafePathError)
  })

  it.each([
    ['a dot folder', '.hidden'],
    ['a parent folder', '..'],
    ['a trailing dot', 'skill.'],
  ])('refuses %s as the skill folder name', async (_label, skillId) => {
    const m = manager(serves(files))
    await expect(m.install({ source: 'a/b', skillId }, { confirm: false })).rejects.toBeInstanceOf(Error)
    expect(await tree(sandbox)).toEqual([])
  })

  it('leaves no staging folder behind after a successful install', async () => {
    await manager(serves(files)).install(findSkills, { confirm: false })
    expect(await readdir(skillsRoot)).toEqual(['find-skills'])
  })
})
