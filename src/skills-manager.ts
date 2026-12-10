import { lstat, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { contentHash, INSTALL_RECORD, readInstallRecord, readSkillFiles, serializeInstallRecord, type InstallRecord } from './install-record.js'
import { assertSafeFolderName, safeFilePaths } from './path-guard.js'
import { isValidSkillId, isValidSource, skillPageUrl, SourceGoneError, type CatalogSkill, type SkillsShClient } from './skills-sh.js'

/** The request names something that cannot be a Skills.sh skill. */
export class InvalidRequestError extends Error {
  override name = 'InvalidRequestError'
}

/** A folder already in the Skills Root: its name and Source, or null Source for an Unmanaged Skill. */
export interface ExistingSkill {
  name: string
  source: string | null
}

/** The action would replace or delete something, and the caller did not pass `confirm: true` (ADR 0004). */
export class ConfirmationRequiredError extends Error {
  override name = 'ConfirmationRequiredError'
  constructor(
    message: string,
    readonly existing: ExistingSkill,
  ) {
    super(message)
  }
}

/** The named folder is not a Managed Skill: it has no Install Record, or does not exist. */
export class NotManagedError extends Error {
  override name = 'NotManagedError'
}

/**
 * The swap failed and the old folder could not be moved back. It is kept,
 * not deleted, at `keptAt` so nothing the user had is lost.
 */
export class SwapFailedError extends Error {
  override name = 'SwapFailedError'
  constructor(
    message: string,
    readonly keptAt: string,
  ) {
    super(message)
  }
}

/** A Managed Skill as the settings UI lists it. */
export interface ManagedSkill {
  /** Folder name inside the Skills Root. */
  name: string
  source: string
  skillId: string
  pageUrl: string
  installedAt: string
  updatedAt: string
}

/** The result of checking one Managed Skill against Skills.sh. */
export type UpdateCheck = {
  name: string
  /** The files on disk no longer match the Content Hash in the Install Record. */
  localModification: boolean
} & (
  | { status: 'up-to-date' | 'update-available' | 'source-gone' }
  | { status: 'error'; message: string }
)

export interface SkillRef {
  source: string
  skillId: string
}

export interface SkillsManagerDeps {
  skillsRoot: string
  skillsSh: SkillsShClient
  now?: () => Date
  /** Test seam for the swap's failure paths; defaults to fs.promises.rename. */
  rename?: (from: string, to: string) => Promise<void>
}

/** Everything the settings UI can do; HTTP routes only translate to and from it. */
export interface SkillsManager {
  readonly skillsRoot: string
  search(query: string): Promise<CatalogSkill[]>
  /** The Catalog Skill's description, or null when Skills.sh has none. */
  describe(source: string, skillId: string): Promise<string | null>
  listManaged(): Promise<ManagedSkill[]>
  /**
   * Download a Catalog Skill into `<Skills Root>/<skillId>`.
   * @throws {ConfirmationRequiredError} when that folder exists and `confirm` is false (Overwrite).
   */
  install(skill: SkillRef, options: { confirm: boolean }): Promise<ManagedSkill>
  /** Download every Managed Skill again and compare Content Hashes; changes nothing on disk. */
  checkUpdates(): Promise<UpdateCheck[]>
  /**
   * Replace a Managed Skill with what Skills.sh serves now, from the Source in its Install Record.
   * @throws {ConfirmationRequiredError} when `confirm` is false.
   * @throws {NotManagedError} for an Unmanaged Skill or a missing folder.
   */
  update(name: string, options: { confirm: boolean }): Promise<ManagedSkill>
  /**
   * Delete a Managed Skill's whole folder, Install Record included.
   * @throws {ConfirmationRequiredError} when `confirm` is false.
   * @throws {NotManagedError} for an Unmanaged Skill, a link, or a missing folder.
   */
  uninstall(name: string, options: { confirm: boolean }): Promise<void>
}

// Staged files sit one level deeper than DSH looks for SKILL.md (`<root>/<dir>/SKILL.md`),
// so a half-written skill is never discovered.
const STAGING_PREFIX = '.skills-manager-staging-'
const PAYLOAD = 'payload'
const PREVIOUS = 'previous'

/** A downloaded file whose path passed the path guard. */
interface StagedFile {
  path: string
  segments: string[]
  bytes: Uint8Array
}

export function createSkillsManager(deps: SkillsManagerDeps): SkillsManager {
  const { skillsRoot, skillsSh } = deps
  const now = deps.now ?? (() => new Date())
  const renameOnce = deps.rename ?? rename
  // One operation per skill folder at a time, so a confirmation check cannot go stale before its swap.
  const locks = new Map<string, Promise<unknown>>()

  function serialized<T>(name: string, operation: () => Promise<T>): Promise<T> {
    const key = name.toLowerCase()
    const run = (locks.get(key) ?? Promise.resolve()).catch(() => {}).then(operation)
    locks.set(key, run)
    return run.finally(() => {
      if (locks.get(key) === run) locks.delete(key)
    })
  }

  /** Windows briefly locks folders that a watcher or virus scanner is reading; retry those renames. */
  async function renameWithRetry(from: string, to: string): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await renameOnce(from, to)
        return
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        if (attempt >= 5 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw error
        await new Promise(resolve => setTimeout(resolve, 50 * 2 ** attempt))
      }
    }
  }

  function assertValidRef(source: string, skillId: string): void {
    if (!isValidSource(source) || !isValidSkillId(skillId)) {
      throw new InvalidRequestError('无效的来源或技能 ID')
    }
  }

  /**
   * Move `<staging>/payload` into place at `target`, replacing what is there.
   * The old folder is moved aside first and moved back if the swap fails. The
   * staging folder is deleted only when nothing of the user's is left in it.
   */
  async function swapInto(staging: string, target: string): Promise<void> {
    const payload = join(staging, PAYLOAD)
    const previous = join(staging, PREVIOUS)
    const hadPrevious = await exists(target)
    if (hadPrevious) await renameWithRetry(target, previous)
    try {
      await renameWithRetry(payload, target)
    } catch (error) {
      if (hadPrevious) {
        try {
          await renameWithRetry(previous, target)
        } catch {
          throw new SwapFailedError(`替换失败，原有文件已保留在 ${previous}`, previous)
        }
      }
      await removeStaging(staging)
      throw error
    }
    await removeStaging(staging)
  }

  /** Write the files plus the Install Record to a fresh staging folder, then swap it into `<root>/<name>`. */
  async function stageAndSwap(name: string, files: StagedFile[], record: InstallRecord): Promise<void> {
    await mkdir(skillsRoot, { recursive: true })
    const staging = await mkdtemp(join(skillsRoot, STAGING_PREFIX))
    try {
      const payload = join(staging, PAYLOAD)
      for (const file of files) {
        const path = join(payload, ...file.segments)
        await mkdir(dirname(path), { recursive: true })
        await writeFile(path, file.bytes, { flag: 'wx' })
      }
      await writeFile(join(payload, INSTALL_RECORD), serializeInstallRecord(record), { flag: 'wx' })
    } catch (error) {
      await removeStaging(staging)
      throw error
    }
    await swapInto(staging, join(skillsRoot, name))
  }

  /** Download a Catalog Skill and check every path, without touching the disk. */
  async function fetchFiles(source: string, skillId: string): Promise<{ files: StagedFile[]; hash: string }> {
    const { files } = await skillsSh.download(source, skillId)
    const segments = safeFilePaths(files.map(file => file.path))
    const staged = files.map((file, index) => ({
      path: file.path,
      segments: segments[index]!,
      bytes: Buffer.from(file.contents, 'utf8'),
    }))
    return { files: staged, hash: contentHash(staged) }
  }

  async function listManaged(): Promise<ManagedSkill[]> {
    let entries
    try {
      entries = await readdir(skillsRoot, { withFileTypes: true })
    } catch {
      return []
    }
    const managed: ManagedSkill[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      const record = await readInstallRecord(join(skillsRoot, entry.name))
      if (record) managed.push(toManagedSkill(entry.name, record))
    }
    return managed.sort((a, b) => a.name.localeCompare(b.name))
  }

  return {
    skillsRoot,

    search(query) {
      return skillsSh.search(query)
    },

    async describe(source, skillId) {
      assertValidRef(source, skillId)
      return skillsSh.describe(source, skillId)
    },

    listManaged,

    async checkUpdates() {
      const managed = await listManaged()
      return Promise.all(
        managed.map(async (skill): Promise<UpdateCheck> => {
          const dir = join(skillsRoot, skill.name)
          const record = await readInstallRecord(dir)
          const localModification = record === null || (await localHash(dir)) !== record.contentHash
          try {
            const { hash } = await fetchFiles(skill.source, skill.skillId)
            return { name: skill.name, status: hash === record?.contentHash ? 'up-to-date' : 'update-available', localModification }
          } catch (error) {
            if (error instanceof SourceGoneError) return { name: skill.name, status: 'source-gone', localModification }
            const message = error instanceof Error ? error.message : String(error)
            return { name: skill.name, status: 'error', localModification, message }
          }
        }),
      )
    },

    async update(name, { confirm }) {
      assertSafeFolderName(name)
      return serialized(name, async () => {
        const record = await managedRecord(join(skillsRoot, name))
        if (record === null) throw new NotManagedError(`「${name}」不是本插件安装的技能`)
        if (!confirm) {
          throw new ConfirmationRequiredError(`更新「${name}」需要确认`, { name, source: record.source })
        }
        const { files, hash } = await fetchFiles(record.source, record.skillId)
        const updated: InstallRecord = { ...record, contentHash: hash, updatedAt: now().toISOString() }
        await stageAndSwap(name, files, updated)
        return toManagedSkill(name, updated)
      })
    },

    async uninstall(name, { confirm }) {
      assertSafeFolderName(name)
      const target = join(skillsRoot, name)
      return serialized(name, async () => {
        const record = await managedRecord(target)
        if (record === null) throw new NotManagedError(`「${name}」不是本插件安装的技能`)
        if (!confirm) {
          throw new ConfirmationRequiredError(`卸载「${name}」需要确认`, { name, source: record.source })
        }
        // Move the folder out of DSH's sight in one rename, then delete it at leisure.
        const staging = await mkdtemp(join(skillsRoot, STAGING_PREFIX))
        try {
          await renameWithRetry(target, join(staging, PREVIOUS))
        } catch (error) {
          await removeStaging(staging)
          throw error
        }
        await removeStaging(staging)
      })
    },

    async install({ source, skillId }, { confirm }) {
      assertValidRef(source, skillId)
      const name = skillId
      assertSafeFolderName(name)
      const target = join(skillsRoot, name)

      return serialized(name, async () => {
        if (!confirm && (await exists(target))) {
          const record = await readInstallRecord(target)
          throw new ConfirmationRequiredError(`技能目录里已有「${name}」，需要确认覆盖`, {
            name,
            source: record?.source ?? null,
          })
        }

        const { files, hash } = await fetchFiles(source, skillId)
        const timestamp = now().toISOString()
        const record: InstallRecord = {
          source,
          skillId,
          pageUrl: skillPageUrl(source, skillId),
          contentHash: hash,
          installedAt: timestamp,
          updatedAt: timestamp,
        }
        await stageAndSwap(name, files, record)
        return toManagedSkill(name, record)
      })
    },
  }
}

function toManagedSkill(name: string, record: InstallRecord): ManagedSkill {
  const { source, skillId, pageUrl, installedAt, updatedAt } = record
  return { name, source, skillId, pageUrl, installedAt, updatedAt }
}

/**
 * The Install Record of a Managed Skill's folder, or null when there is none.
 * A link or junction is never ours to update or delete, even if what it points
 * at has an Install Record; listManaged skips links for the same reason.
 */
async function managedRecord(dir: string): Promise<InstallRecord | null> {
  const isFolder = await lstat(dir).then(stats => stats.isDirectory(), () => false)
  return isFolder ? readInstallRecord(dir) : null
}

/** Content Hash of the files on disk, Install Record excluded; null when they cannot be read. */
async function localHash(dir: string): Promise<string | null> {
  const files = await readSkillFiles(dir).catch(() => null)
  return files === null ? null : contentHash(files)
}

/** lstat, not stat: a dangling link or junction at the target still counts as something in the way. */
async function exists(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false,
  )
}

/**
 * Best-effort cleanup. A leftover staging folder has no top-level SKILL.md, so
 * DSH ignores it (ADR 0005); failing a finished install over it would be worse.
 */
async function removeStaging(staging: string): Promise<void> {
  await rm(staging, { recursive: true, force: true }).catch(() => {})
}
