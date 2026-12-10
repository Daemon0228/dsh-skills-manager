/**
 * The Install Record: one `.skills-manager.json` inside each Managed Skill (ADR 0002).
 */

import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const INSTALL_RECORD = '.skills-manager.json'

export interface InstallRecord {
  source: string
  skillId: string
  pageUrl: string
  /** Content Hash of the files as installed, Install Record excluded. */
  contentHash: string
  installedAt: string
  updatedAt: string
}

const STRING_FIELDS = ['source', 'skillId', 'pageUrl', 'contentHash', 'installedAt', 'updatedAt'] as const

/**
 * Read a folder's Install Record.
 * @returns The record, or null when the folder has none or it is unreadable (an Unmanaged Skill).
 */
export async function readInstallRecord(skillDir: string): Promise<InstallRecord | null> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await readFile(join(skillDir, INSTALL_RECORD), 'utf8'))
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
  const record = parsed as Record<string, unknown>
  if (!STRING_FIELDS.every(field => typeof record[field] === 'string')) return null
  return Object.fromEntries(STRING_FIELDS.map(field => [field, record[field]])) as unknown as InstallRecord
}

export function serializeInstallRecord(record: InstallRecord): string {
  return `${JSON.stringify(record, null, 2)}\n`
}

/**
 * Read every file of a skill folder for hashing, Install Record excluded.
 * Paths are `/`-separated and relative, as Skills.sh serves them. Anything
 * that is not a plain file or folder (a link) makes the read fail, so it
 * shows up as a Local Modification instead of being followed.
 */
export async function readSkillFiles(skillDir: string): Promise<Array<{ path: string; bytes: Uint8Array }>> {
  const files: Array<{ path: string; bytes: Uint8Array }> = []
  async function walk(dir: string, prefix: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name
      if (path === INSTALL_RECORD) continue
      if (entry.isDirectory()) await walk(join(dir, entry.name), path)
      else if (entry.isFile()) files.push({ path, bytes: await readFile(join(dir, entry.name)) })
      else throw new Error(`不是普通文件：${path}`)
    }
  }
  await walk(skillDir, '')
  return files
}

/**
 * Content Hash: sha256 over the files sorted by path, each framed as
 * `path NUL byteLength NUL bytes` so no two file sets can collide by concatenation.
 */
export function contentHash(files: Array<{ path: string; bytes: Uint8Array }>): string {
  const hash = createHash('sha256')
  const sorted = [...files].sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)))
  for (const file of sorted) {
    hash.update(file.path).update('\0').update(String(file.bytes.byteLength)).update('\0').update(file.bytes)
  }
  return hash.digest('hex')
}
