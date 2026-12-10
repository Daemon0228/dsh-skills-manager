import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { INSTALL_RECORD } from '../src/install-record.js'
import { UnsafePathError } from '../src/path-guard.js'
import { ConfirmationRequiredError, createSkillsManager, NotManagedError } from '../src/skills-manager.js'

let sandbox: string
let skillsRoot: string

beforeEach(async () => {
  sandbox = await mkdtemp(join(tmpdir(), 'dsh-skills-manager-'))
  skillsRoot = join(sandbox, 'skills')
})

afterEach(async () => {
  await rm(sandbox, { recursive: true, force: true })
})

function manager() {
  return createSkillsManager({
    skillsRoot,
    skillsSh: {
      search: async () => [],
      describe: async () => null,
      download: async () => ({ files: [{ path: 'SKILL.md', contents: '# hi' }, { path: 'rules/a.md', contents: 'a' }] }),
    },
  })
}

describe('uninstall', () => {
  it('deletes the whole skill folder, Install Record included', async () => {
    const m = manager()
    await m.install({ source: 'vercel-labs/skills', skillId: 'find-skills' }, { confirm: false })
    await m.uninstall('find-skills', { confirm: true })
    expect(await readdir(skillsRoot)).toEqual([])
    expect(await m.listManaged()).toEqual([])
  })

  it('needs confirmation, and deletes nothing without it', async () => {
    const m = manager()
    await m.install({ source: 'vercel-labs/skills', skillId: 'find-skills' }, { confirm: false })
    const error = await m.uninstall('find-skills', { confirm: false }).catch(e => e)
    expect(error).toBeInstanceOf(ConfirmationRequiredError)
    expect(error.existing).toEqual({ name: 'find-skills', source: 'vercel-labs/skills' })
    expect(await readdir(skillsRoot)).toEqual(['find-skills'])
  })

  it('refuses an Unmanaged Skill even with confirmation', async () => {
    await mkdir(join(skillsRoot, 'mine'), { recursive: true })
    await writeFile(join(skillsRoot, 'mine', 'SKILL.md'), 'hand-written')
    await expect(manager().uninstall('mine', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
    expect(await readdir(join(skillsRoot, 'mine'))).toEqual(['SKILL.md'])
  })

  it('refuses a skill that does not exist', async () => {
    await expect(manager().uninstall('nope', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
  })

  it.each(['..', '../..', '.', '', 'a/b', 'a\\b', '.skills-manager-staging-x', 'C:'])(
    'refuses the unsafe name %j and deletes nothing anywhere',
    async name => {
      // A Managed Skill-looking folder right next to the Skills Root must survive.
      await mkdir(join(sandbox, 'outside'), { recursive: true })
      await writeFile(join(sandbox, 'outside', INSTALL_RECORD), '{}')
      const m = manager()
      await m.install({ source: 'vercel-labs/skills', skillId: 'find-skills' }, { confirm: false })

      await expect(m.uninstall(name, { confirm: true })).rejects.toBeInstanceOf(UnsafePathError)

      expect((await readdir(sandbox)).sort()).toEqual(['outside', 'skills'])
      expect(await readdir(skillsRoot)).toEqual(['find-skills'])
    },
  )
})

describe('a link in the skills folder', () => {
  it('is never updated or uninstalled, even when it points at a Managed Skill', async () => {
    const m = manager()
    // A real Managed Skill outside the skills folder, linked in as `linked`.
    const elsewhere = join(sandbox, 'elsewhere')
    await mkdir(elsewhere)
    await writeFile(join(elsewhere, 'SKILL.md'), '# mine')
    await writeFile(join(elsewhere, INSTALL_RECORD), JSON.stringify({
      source: 'vercel-labs/skills', skillId: 'find-skills', pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
      contentHash: 'x', installedAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    }))
    await mkdir(skillsRoot, { recursive: true })
    await symlink(elsewhere, join(skillsRoot, 'linked'), 'junction')

    await expect(m.uninstall('linked', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
    await expect(m.update('linked', { confirm: true })).rejects.toBeInstanceOf(NotManagedError)
    expect(await readFile(join(elsewhere, 'SKILL.md'), 'utf8')).toBe('# mine')
    expect(await readdir(skillsRoot)).toEqual(['linked'])
  })
})
