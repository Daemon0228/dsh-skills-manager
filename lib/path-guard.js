/**
 * Every write and delete under the Skills Root goes through these checks first.
 * Rules are strict on purpose: the same names must be safe on Windows, macOS and Linux.
 */
import { INSTALL_RECORD } from './install-record.js';
/** A skill folder name or file path that could escape its folder or clobber the Install Record. */
export class UnsafePathError extends Error {
    name = 'UnsafePathError';
}
const WINDOWS_RESERVED = /^(con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i;
// Control characters plus characters Windows forbids in names; `:` also blocks drive paths and NTFS streams.
// eslint-disable-next-line no-control-regex
const FORBIDDEN_CHARS = /[\x00-\x1f<>:"|?*\\/]/;
/** Whether one path segment is safe to create on every platform. */
function isSafeSegment(segment) {
    return (segment.length > 0 &&
        segment.length <= 255 &&
        segment !== '.' &&
        segment !== '..' &&
        !FORBIDDEN_CHARS.test(segment) &&
        !/[. ]$/.test(segment) &&
        !WINDOWS_RESERVED.test(segment));
}
/** Reject a skill folder name that is not a plain, visible, single-segment name. */
export function assertSafeFolderName(name) {
    if (!isSafeSegment(name) || name.startsWith('.')) {
        throw new UnsafePathError(`不安全的技能文件夹名：${JSON.stringify(name)}`);
    }
}
/**
 * Validate the relative paths of a skill's files as a whole.
 * @returns The paths split into segments, in input order.
 * @throws {UnsafePathError} when any path is unsafe, repeats another, or SKILL.md is missing.
 */
export function safeFilePaths(paths) {
    const seen = new Set();
    const result = paths.map(path => {
        const segments = path.split('/');
        if (!segments.every(isSafeSegment))
            throw new UnsafePathError(`不安全的文件路径：${JSON.stringify(path)}`);
        const key = path.toLowerCase();
        if (key === INSTALL_RECORD)
            throw new UnsafePathError(`技能文件不能覆盖安装记录：${JSON.stringify(path)}`);
        // Case-insensitive file systems would merge these into one file.
        if (seen.has(key))
            throw new UnsafePathError(`重复的文件路径：${JSON.stringify(path)}`);
        seen.add(key);
        return segments;
    });
    // `a` and `a/b` cannot both exist: one would have to be a file and a folder at once.
    for (const key of seen) {
        const parts = key.split('/');
        for (let depth = 1; depth < parts.length; depth++) {
            const folder = parts.slice(0, depth).join('/');
            if (seen.has(folder))
                throw new UnsafePathError(`文件路径与文件夹冲突：${JSON.stringify(folder)}`);
        }
    }
    if (!paths.includes('SKILL.md'))
        throw new UnsafePathError('技能缺少 SKILL.md');
    return result;
}
