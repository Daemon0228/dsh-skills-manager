import { isValidSkillId, isValidSource, type CatalogSkill, type SkillsShClient } from './skills-sh.js'

/** The request names something that cannot be a Skills.sh skill. */
export class InvalidRequestError extends Error {
  override name = 'InvalidRequestError'
}

export interface SkillsManagerDeps {
  skillsRoot: string
  skillsSh: SkillsShClient
}

/** Everything the settings UI can do; HTTP routes only translate to and from it. */
export interface SkillsManager {
  readonly skillsRoot: string
  search(query: string): Promise<CatalogSkill[]>
  /** The Catalog Skill's description, or null when Skills.sh has none. */
  describe(source: string, skillId: string): Promise<string | null>
}

export function createSkillsManager(deps: SkillsManagerDeps): SkillsManager {
  return {
    skillsRoot: deps.skillsRoot,

    search(query) {
      return deps.skillsSh.search(query)
    },

    async describe(source, skillId) {
      if (!isValidSource(source) || !isValidSkillId(skillId)) {
        throw new InvalidRequestError('无效的来源或技能 ID')
      }
      return deps.skillsSh.describe(source, skillId)
    },
  }
}
