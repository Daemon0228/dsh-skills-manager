/**
 * The only network module: everything online comes from Skills.sh (ADR 0001).
 */

export const SKILLS_SH_ORIGIN = 'https://www.skills.sh'
export const SEARCH_LIMIT = 20
export const MIN_QUERY_LENGTH = 2

/** A Skill as listed on Skills.sh. */
export interface CatalogSkill {
  /** `owner/repo` that publishes the skill. */
  source: string
  skillId: string
  name: string
  installs: number
  pageUrl: string
}

/** Skills.sh could not be reached, or answered with an error. */
export class NetworkError extends Error {
  override name = 'NetworkError'
}

export interface SkillsShClient {
  search(query: string): Promise<CatalogSkill[]>
  /** The skill's description, or null when Skills.sh has none for it. */
  describe(source: string, skillId: string): Promise<string | null>
}

export interface SkillsShClientOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

const SOURCE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const SKILL_ID = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/

export function isValidSource(source: unknown): source is string {
  return typeof source === 'string' && SOURCE.test(source) && !source.split('/').some(part => part === '..' || part === '.')
}

export function isValidSkillId(skillId: unknown): skillId is string {
  return typeof skillId === 'string' && SKILL_ID.test(skillId) && !skillId.includes('..')
}

export function skillPageUrl(source: string, skillId: string): string {
  return `${SKILLS_SH_ORIGIN}/${source}/${encodeURIComponent(skillId)}`
}

export function createSkillsShClient(options: SkillsShClientOptions = {}): SkillsShClient {
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? 15_000

  async function get(url: string): Promise<Response> {
    let response: Response
    try {
      response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      throw new NetworkError(`无法连接 Skills.sh：${error instanceof Error ? error.message : String(error)}`)
    }
    return response
  }

  return {
    async search(query) {
      const q = query.trim()
      if (q.length < MIN_QUERY_LENGTH) return []

      const url = `${SKILLS_SH_ORIGIN}/api/search?${new URLSearchParams({ q, limit: String(SEARCH_LIMIT) })}`
      const response = await get(url)
      if (!response.ok) throw new NetworkError(`Skills.sh 搜索失败（HTTP ${response.status}）`)
      const body = (await response.json().catch(() => null)) as { skills?: unknown } | null
      if (!body || !Array.isArray(body.skills)) throw new NetworkError('Skills.sh 返回了无法识别的搜索结果')

      return body.skills.flatMap((entry: Record<string, unknown>): CatalogSkill[] => {
        const { source, skillId } = entry
        if (!isValidSource(source) || !isValidSkillId(skillId)) return []
        return [{
          source,
          skillId,
          name: typeof entry.name === 'string' ? entry.name : skillId,
          installs: typeof entry.installs === 'number' ? entry.installs : 0,
          pageUrl: skillPageUrl(source, skillId),
        }]
      }).slice(0, SEARCH_LIMIT)
    },

    async describe(source, skillId) {
      const response = await get(skillPageUrl(source, skillId))
      if (!response.ok) throw new NetworkError(`Skills.sh 页面请求失败（HTTP ${response.status}）`)
      const html = await response.text()
      const content = metaDescription(html)
      if (content === null) return null
      const description = decodeEntities(content)
      // Skills.sh answers 200 for unknown skills, with a generated placeholder description.
      if (description.endsWith(`published by ${source}.`) && description.includes('an installable skill for AI agents')) {
        return null
      }
      return description
    },
  }
}

/** The content of `<meta name="description">`, whatever the attribute order or quoting. */
function metaDescription(html: string): string | null {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map(
      [...tag.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1]!.toLowerCase(), m[2] ?? m[3] ?? '']),
    )
    if (attrs.get('name')?.toLowerCase() === 'description') return attrs.get('content') ?? null
  }
  return null
}

function decodeEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}
