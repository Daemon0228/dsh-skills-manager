import { mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { contentHash, INSTALL_RECORD, readInstallRecord, serializeInstallRecord } from './install-record.js';
import { assertSafeFolderName, safeFilePaths } from './path-guard.js';
import { isValidSkillId, isValidSource, skillPageUrl } from './skills-sh.js';
/** The request names something that cannot be a Skills.sh skill. */
export class InvalidRequestError extends Error {
    name = 'InvalidRequestError';
}
/** The action would replace or delete something, and the caller did not pass `confirm: true` (ADR 0004). */
export class ConfirmationRequiredError extends Error {
    existing;
    name = 'ConfirmationRequiredError';
    constructor(message, 
    /** What is in the way: its folder name and Source, or null Source for an Unmanaged Skill. */
    existing) {
        super(message);
        this.existing = existing;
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
    function assertValidRef(source, skillId) {
        if (!isValidSource(source) || !isValidSkillId(skillId)) {
            throw new InvalidRequestError('无效的来源或技能 ID');
        }
    }
    /**
     * Move a fully written folder into place at `target`, replacing what is there.
     * The old folder is moved aside first and moved back if the swap fails.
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
            if (hadPrevious)
                await renameWithRetry(previous, target);
            throw error;
        }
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
        async listManaged() {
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
        },
        async install({ source, skillId }, { confirm }) {
            assertValidRef(source, skillId);
            const name = skillId;
            assertSafeFolderName(name);
            const target = join(skillsRoot, name);
            if (!confirm && (await exists(target))) {
                const record = await readInstallRecord(target);
                throw new ConfirmationRequiredError(`技能目录里已有「${name}」，需要确认覆盖`, {
                    name,
                    source: record?.source ?? null,
                });
            }
            const { files } = await skillsSh.download(source, skillId);
            const segments = safeFilePaths(files.map(file => file.path));
            const encoded = files.map(file => ({ path: file.path, bytes: Buffer.from(file.contents, 'utf8') }));
            const timestamp = now().toISOString();
            const record = {
                source,
                skillId,
                pageUrl: skillPageUrl(source, skillId),
                contentHash: contentHash(encoded),
                installedAt: timestamp,
                updatedAt: timestamp,
            };
            await mkdir(skillsRoot, { recursive: true });
            const staging = await mkdtemp(join(skillsRoot, STAGING_PREFIX));
            try {
                const payload = join(staging, PAYLOAD);
                for (const [index, file] of encoded.entries()) {
                    const path = join(payload, ...segments[index]);
                    await mkdir(join(path, '..'), { recursive: true });
                    await writeFile(path, file.bytes, { flag: 'wx' });
                }
                await writeFile(join(payload, INSTALL_RECORD), serializeInstallRecord(record), { flag: 'wx' });
                await swapInto(staging, target);
            }
            finally {
                await rm(staging, { recursive: true, force: true });
            }
            return toManagedSkill(name, record);
        },
    };
}
function toManagedSkill(name, record) {
    const { source, skillId, pageUrl, installedAt, updatedAt } = record;
    return { name, source, skillId, pageUrl, installedAt, updatedAt };
}
async function exists(path) {
    return stat(path).then(() => true, () => false);
}
/** Windows briefly locks folders that a watcher or virus scanner is reading; retry those renames. */
async function renameWithRetry(from, to) {
    for (let attempt = 0;; attempt++) {
        try {
            await rename(from, to);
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
