import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { INSTALL_RECORD } from '../src/install-record.js'
import { UnsafePathError } from '../src/path-guard.js'
import { ConfirmationRequiredError, createSkillsManager, NotManagedError } from '../src/skills-manager.js'
import { NetworkError, SourceGoneError, type SkillFile, type SkillsShClient } from '../src/skills-sh.js'

let sandbox: string
let skillsRoot: string

beforeEach(async () => {
  sandbox = await mkdtemp(join(tmpdir(), 'dsh-skills-manager-'))
  skillsRoot = join(sandbox, 'skills')
})

afterEach(async () => {
  await rm(sandbox, { recursive: true, force: true })
})

const findSkills = { source: 'vercel-labs/skills', skillId: 'find-skills' }
const v1: SkillFile[] = [
  { path: 'SKILL.md', contents: '---\nname: find-skills\n---\nv1\n' },
  { path: 'rules/a.md', contents: 'rule a' },
]
const v2: SkillFile[] = [
  { path: 'SKILL.md', contents: '---\nname: find-skills\n---\nv2\n' },
  { path: 'rules/b.md', contents: 'rule b' },
]

/** A Skills.sh stand-in whose download answer the test can change between calls. */
function setup() {
  let next: () => Promise<{ files: SkillFile[] }> = async () => ({ files: v1 })
  let clock = new Date('2026-12-09T10:00:00.000Z')
  const skillsSh: SkillsShClient = {
    search: async () => [],
    describe: async () => null,
    download: () => next(),
  }
  const manager = createSkillsManager({ skillsRoot, skillsSh, now: () => clock })
  return {
    manager,
    serve(files: SkillFile[]) {
      next = async () => ({ files })
    },
    fail(error: Error) {
      next = async () => {
        throw error
      }
    },
    tick(iso: string) {
      clock = new Date(iso)
    },
  }
}

const read = (path: string) => readFile(join(skillsRoot, 'find-skills', path), 'utf8')

async function files(): Promise<string[]> {
  return (await readdir(join(skillsRoot, 'find-skills'), { recursive: true })).map(p => p.replaceAll('\\', '/')).sort()
}

describe('checkUpdates', () => {
  it('reports up to date when Skills.sh serves the same files', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    expect(await manager.checkUpdates()).toEqual([{ name: 'find-skills', status: 'up-to-date', localModification: false }])
  })

  it('reports an Update when Skills.sh serves different files', async () => {
    const { manager, serve } = setup()
    await manager.install(findSkills, { confirm: false })
    serve(v2)
    expect(await manager.checkUpdates()).toEqual([{ name: 'find-skills', status: 'update-available', localModification: false }])
  })

  it('flags a Local Modification when a file was edited by hand', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    await writeFile(join(skillsRoot, 'find-skills', 'rules', 'a.md'), 'my edit')
    expect(await manager.checkUpdates()).toEqual([{ name: 'find-skills', status: 'up-to-date', localModification: true }])
  })

  it('flags a Local Modification when a file was added by hand', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    await writeFile(join(skillsRoot, 'find-skills', 'notes.md'), 'mine')
    expect((await manager.checkUpdates())[0]).toMatchObject({ localModification: true })
  })

  it('does not count the Install Record as a Local Modification', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    const record = JSON.parse(await read(INSTALL_RECORD))
    await writeFile(join(skillsRoot, 'find-skills', INSTALL_RECORD), JSON.stringify(record))
    expect((await manager.checkUpdates())[0]).toMatchObject({ localModification: false })
  })

  it('reports Source Gone on a 404, and the skill stays in place', async () => {
    const { manager, fail } = setup()
    await manager.install(findSkills, { confirm: false })
    fail(new SourceGoneError('gone'))
    expect(await manager.checkUpdates()).toEqual([{ name: 'find-skills', status: 'source-gone', localModification: false }])
    expect(await read('SKILL.md')).toContain('v1')
  })

  it('reports a failed check with its reason on a network error', async () => {
    const { manager, fail } = setup()
    await manager.install(findSkills, { confirm: false })
    fail(new NetworkError('无法连接 Skills.sh'))
    expect(await manager.checkUpdates()).toEqual([
      { name: 'find-skills', status: 'error', localModification: false, message: '无法连接 Skills.sh' },
    ])
  })

  it('checks every Managed Skill and skips Unmanaged ones', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    await manager.install({ source: 'a/b', skillId: 'other' }, { confirm: false })
    await rm(join(skillsRoot, 'other', INSTALL_RECORD))
    expect((await manager.checkUpdates()).map(c => c.name)).toEqual(['find-skills'])
  })
})

describe('update', () => {
  it('needs confirmation, and changes nothing without it', async () => {
    const { manager, serve } = setup()
    await manager.install(findSkills, { confirm: false })
    serve(v2)
    const error = await manager.update('find-skills', { confirm: false }).catch(e => e)
    expect(error).toBeInstanceOf(ConfirmationRequiredError)
    expect(await read('SKILL.md')).toContain('v1')
  })

  it('replaces the files, keeps the install time and moves the update time', async () => {
    const { manager, serve, tick } = setup()
    await manager.install(findSkills, { confirm: false })
    serve(v2)
    tick('2026-12-10T08:00:00.000Z')

    const updated = await manager.update('find-skills', { confirm: true })

    expect(await files()).toEqual([INSTALL_RECORD, 'SKILL.md', 'rules', 'rules/b.md'])
    expect(await read('SKILL.md')).toContain('v2')
    expect(updated).toMatchObject({ installedAt: '2026-12-09T10:00:00.000Z', updatedAt: '2026-12-10T08:00:00.000Z' })
    expect(await manager.checkUpdates()).toEqual([{ name: 'find-skills', status: 'up-to-date', localModification: false }])
  })

  it('downloads from the Source in the Install Record', async () => {
    const asked: string[] = []
    const manager = createSkillsManager({
      skillsRoot,
      skillsSh: {
        search: async () => [],
        describe: async () => null,
        download: async (source, skillId) => (asked.push(`${source}/${skillId}`), { files: v1 }),
      },
    })
    await manager.install(findSkills, { confirm: false })
    await manager.update('find-skills', { confirm: true })
    expect(asked).toEqual(['vercel-labs/skills/find-skills', 'vercel-labs/skills/find-skills'])
  })

  it.each([
    ['Source Gone', new SourceGoneError('gone'), SourceGoneError],
    ['a network error', new NetworkError('无法连接 Skills.sh'), NetworkError],
  ])('keeps the old version on %s', async (_label, thrown, expected) => {
    const { manager, fail } = setup()
    await manager.install(findSkills, { confirm: false })
    fail(thrown)
    await expect(manager.update('find-skills', { confirm: true })).rejects.toBeInstanceOf(expected)
    expect(await files()).toEqual([INSTALL_RECORD, 'SKILL.md', 'rules', 'rules/a.md'])
    expect(await readdir(skillsRoot)).toEqual(['find-skills'])
  })

  it('keeps the old version when the new files are unsafe', async () => {
    const { manager, serve } = setup()
    await manager.install(findSkills, { confirm: false })
    serve([...v2, { path: '../escape.md', contents: 'x' }])
    await expect(manager.update('find-skills', { confirm: true })).rejects.toBeInstanceOf(UnsafePathError)
    expect(await read('SKILL.md')).toContain('v1')
    expect(await readdir(sandbox)).toEqual(['skills'])
  })

  it('refuses an Unmanaged Skill or a missing one', async () => {
    const { manager } = setup()
    await manager.install(findSkills, { confirm: false })
    await rm(join(skillsRoot, 'find-skills', INSTALL_RECORD))
    await expect(manager.update('find-skills', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
    await expect(manager.update('nope', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
  })

  it('refuses an unsafe name', async () => {
    const { manager } = setup()
    await expect(manager.update('..', { confirm: true })).rejects.toBeInstanceOf(UnsafePathError)
  })
})
