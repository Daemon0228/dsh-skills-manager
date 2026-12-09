import { lstat, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { contentHash, INSTALL_RECORD, readInstallRecord, readSkillFiles, serializeInstallRecord } from './install-record.js';
import { assertSafeFolderName, safeFilePaths } from './path-guard.js';
import { isValidSkillId, isValidSource, skillPageUrl, SourceGoneError } from './skills-sh.js';
/** The request names something that cannot be a Skills.sh skill. */
export class InvalidRequestError extends Error {
    name = 'InvalidRequestError';
}
/** The action would replace or delete something, and the caller did not pass `confirm: true` (ADR 0004). */
export class ConfirmationRequiredError extends Error {
    existing;
    name = 'ConfirmationRequiredError';
    constructor(message, existing) {
        super(message);
        this.existing = existing;
    }
}
/** The named folder is not a Managed Skill: it has no Install Record, or does not exist. */
export class NotManagedError extends Error {
    name = 'NotManagedError';
}
/**
 * The swap failed and the old folder could not be moved back. It is kept,
 * not deleted, at `keptAt` so nothing the user had is lost.
 */
export class SwapFailedError extends Error {
    keptAt;
    name = 'SwapFailedError';
    constructor(message, keptAt) {
        super(message);
        this.keptAt = keptAt;
    }
}
// Staged files sit one level deeper than DSH looks for SKILL.md (`<root>/<dir>/SKILL.md`),
// so a half-written skill is never discovered.
const STAGING_PREFIX = '.skills-manager-staging-';
const PAYLOAD = 'payload';
const PREVIOUS = 'previous';
export function createSkillsManager(deps) {
    const { skillsRoot, skillsSh } = deps;
    const now = deps.now ?? (() => new Date());
    const renameOnce = deps.rename ?? rename;
    // One operation per skill folder at a time, so a confirmation check cannot go stale before its swap.
    const locks = new Map();
    function serialized(name, operation) {
        const key = name.toLowerCase();
        const run = (locks.get(key) ?? Promise.resolve()).catch(() => { }).then(operation);
        locks.set(key, run);
        return run.finally(() => {
            if (locks.get(key) === run)
                locks.delete(key);
        });
    }
    /** Windows briefly locks folders that a watcher or virus scanner is reading; retry those renames. */
    async function renameWithRetry(from, to) {
        for (let attempt = 0;; attempt++) {
            try {
                await renameOnce(from, to);
                return;
            }
            catch (error) {
                const code = error.code;
                if (attempt >= 5 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES'))
                    throw error;
                await new Promise(resolve => setTimeout(resolve, 50 * 2 ** attempt));
            }
        }
    }
    function assertValidRef(source, skillId) {
        if (!isValidSource(source) || !isValidSkillId(skillId)) {
            throw new InvalidRequestError('无效的来源或技能 ID');
        }
    }
    /**
     * Move `<staging>/payload` into place at `target`, replacing what is there.
     * The old folder is moved aside first and moved back if the swap fails. The
     * staging folder is deleted only when nothing of the user's is left in it.
     */
    async function swapInto(staging, target) {
        const payload = join(staging, PAYLOAD);
        const previous = join(staging, PREVIOUS);
        const hadPrevious = await exists(target);
        if (hadPrevious)
            await renameWithRetry(target, previous);
        try {
            await renameWithRetry(payload, target);
        }
        catch (error) {
            if (hadPrevious) {
                try {
                    await renameWithRetry(previous, target);
                }
                catch {
                    throw new SwapFailedError(`替换失败，原有文件已保留在 ${previous}`, previous);
                }
            }
            await removeStaging(staging);
            throw error;
        }
        await removeStaging(staging);
    }
    /** Write the files plus the Install Record to a fresh staging folder, then swap it into `<root>/<name>`. */
    async function stageAndSwap(name, files, record) {
        await mkdir(skillsRoot, { recursive: true });
        const staging = await mkdtemp(join(skillsRoot, STAGING_PREFIX));
        try {
            const payload = join(staging, PAYLOAD);
            for (const file of files) {
                const path = join(payload, ...file.segments);
                await mkdir(dirname(path), { recursive: true });
                await writeFile(path, file.bytes, { flag: 'wx' });
            }
            await writeFile(join(payload, INSTALL_RECORD), serializeInstallRecord(record), { flag: 'wx' });
        }
        catch (error) {
            await removeStaging(staging);
            throw error;
        }
        await swapInto(staging, join(skillsRoot, name));
    }
    /** Download a Catalog Skill and check every path, without touching the disk. */
    async function fetchFiles(source, skillId) {
        const { files } = await skillsSh.download(source, skillId);
        const segments = safeFilePaths(files.map(file => file.path));
        const staged = files.map((file, index) => ({
            path: file.path,
            segments: segments[index],
            bytes: Buffer.from(file.contents, 'utf8'),
        }));
        return { files: staged, hash: contentHash(staged) };
    }
    async function listManaged() {
        let entries;
        try {
            entries = await readdir(skillsRoot, { withFileTypes: true });
        }
        catch {
            return [];
        }
        const managed = [];
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.startsWith('.'))
                continue;
            const record = await readInstallRecord(join(skillsRoot, entry.name));
            if (record)
                managed.push(toManagedSkill(entry.name, record));
        }
        return managed.sort((a, b) => a.name.localeCompare(b.name));
    }
    return {
        skillsRoot,
        search(query) {
            return skillsSh.search(query);
        },
        async describe(source, skillId) {
            assertValidRef(source, skillId);
            return skillsSh.describe(source, skillId);
        },
        listManaged,
        async checkUpdates() {
            const managed = await listManaged();
            return Promise.all(managed.map(async (skill) => {
                const dir = join(skillsRoot, skill.name);
                const record = await readInstallRecord(dir);
                const localModification = record === null || (await localHash(dir)) !== record.contentHash;
                try {
                    const { hash } = await fetchFiles(skill.source, skill.skillId);
                    return { name: skill.name, status: hash === record?.contentHash ? 'up-to-date' : 'update-available', localModification };
                }
                catch (error) {
                    if (error instanceof SourceGoneError)
                        return { name: skill.name, status: 'source-gone', localModification };
                    const message = error instanceof Error ? error.message : String(error);
                    return { name: skill.name, status: 'error', localModification, message };
                }
            }));
        },
        async update(name, { confirm }) {
            assertSafeFolderName(name);
            return serialized(name, async () => {
                const record = await managedRecord(join(skillsRoot, name));
                if (record === null)
                    throw new NotManagedError(`「${name}」不是本插件安装的技能`);
                if (!confirm) {
                    throw new ConfirmationRequiredError(`更新「${name}」需要确认`, { name, source: record.source });
                }
                const { files, hash } = await fetchFiles(record.source, record.skillId);
                const updated = { ...record, contentHash: hash, updatedAt: now().toISOString() };
                await stageAndSwap(name, files, updated);
                return toManagedSkill(name, updated);
            });
        },
        async uninstall(name, { confirm }) {
            assertSafeFolderName(name);
            const target = join(skillsRoot, name);
            return serialized(name, async () => {
                const record = await managedRecord(target);
                if (record === null)
                    throw new NotManagedError(`「${name}」不是本插件安装的技能`);
                if (!confirm) {
                    throw new ConfirmationRequiredError(`卸载「${name}」需要确认`, { name, source: record.source });
                }
                // Move the folder out of DSH's sight in one rename, then delete it at leisure.
                const staging = await mkdtemp(join(skillsRoot, STAGING_PREFIX));
                try {
                    await renameWithRetry(target, join(staging, PREVIOUS));
                }
                catch (error) {
                    await removeStaging(staging);
                    throw error;
                }
                await removeStaging(staging);
            });
        },
        async install({ source, skillId }, { confirm }) {
            assertValidRef(source, skillId);
            const name = skillId;
            assertSafeFolderName(name);
            const target = join(skillsRoot, name);
            return serialized(name, async () => {
                if (!confirm && (await exists(target))) {
                    const record = await readInstallRecord(target);
                    throw new ConfirmationRequiredError(`技能目录里已有「${name}」，需要确认覆盖`, {
                        name,
                        source: record?.source ?? null,
                    });
                }
                const { files, hash } = await fetchFiles(source, skillId);
                const timestamp = now().toISOString();
                const record = {
                    source,
                    skillId,
                    pageUrl: skillPageUrl(source, skillId),
                    contentHash: hash,
                    installedAt: timestamp,
                    updatedAt: timestamp,
                };
                await stageAndSwap(name, files, record);
                return toManagedSkill(name, record);
            });
        },
    };
}
function toManagedSkill(name, record) {
    const { source, skillId, pageUrl, installedAt, updatedAt } = record;
    return { name, source, skillId, pageUrl, installedAt, updatedAt };
}
/**
 * The Install Record of a Managed Skill's folder, or null when there is none.
 * A link or junction is never ours to update or delete, even if what it points
 * at has an Install Record; listManaged skips links for the same reason.
 */
async function managedRecord(dir) {
    const isFolder = await lstat(dir).then(stats => stats.isDirectory(), () => false);
    return isFolder ? readInstallRecord(dir) : null;
}
/** Content Hash of the files on disk, Install Record excluded; null when they cannot be read. */
async function localHash(dir) {
    const files = await readSkillFiles(dir).catch(() => null);
    return files === null ? null : contentHash(files);
}
/** lstat, not stat: a dangling link or junction at the target still counts as something in the way. */
async function exists(path) {
    return lstat(path).then(() => true, () => false);
}
/**
 * Best-effort cleanup. A leftover staging folder has no top-level SKILL.md, so
 * DSH ignores it (ADR 0005); failing a finished install over it would be worse.
 */
async function removeStaging(staging) {
    await rm(staging, { recursive: true, force: true }).catch(() => { });
}
