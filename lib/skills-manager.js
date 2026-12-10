import { isValidSkillId, isValidSource } from './skills-sh.js';
/** The request names something that cannot be a Skills.sh skill. */
export class InvalidRequestError extends Error {
    name = 'InvalidRequestError';
}
export function createSkillsManager(deps) {
    return {
        skillsRoot: deps.skillsRoot,
        search(query) {
            return deps.skillsSh.search(query);
        },
        async describe(source, skillId) {
            if (!isValidSource(source) || !isValidSkillId(skillId)) {
                throw new InvalidRequestError('无效的来源或技能 ID');
            }
            return deps.skillsSh.describe(source, skillId);
        },
    };
}
