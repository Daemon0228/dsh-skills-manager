// Must match API_PREFIX in src/routes.ts; the client bundle cannot import host code.
const API_PREFIX = '/dsh-skills-manager/api'

export interface Status {
  ok: boolean
  skillsRoot: string
}

/** Mirrors CatalogSkill in src/skills-sh.ts. */
export interface CatalogSkill {
  source: string
  skillId: string
  name: string
  installs: number
  pageUrl: string
}

export class ApiError extends Error {
  constructor(message: string, readonly code: string | undefined) {
    super(message)
  }
}

async function request<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, { credentials: 'same-origin' })
  } catch {
    throw new ApiError('无法连接插件后端', 'network')
  }
  const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string }
  if (!response.ok) throw new ApiError(body.error ?? `HTTP ${response.status}`, body.code)
  return body as T
}

export function getStatus(): Promise<Status> {
  return request<Status>('/status')
}

export async function searchSkills(q: string): Promise<CatalogSkill[]> {
  const { skills } = await request<{ skills: CatalogSkill[] }>(`/search?${new URLSearchParams({ q })}`)
  return skills
}

export async function describeSkill(source: string, skillId: string): Promise<string | null> {
  const { description } = await request<{ description: string | null }>(
    `/describe?${new URLSearchParams({ source, skillId })}`,
  )
  return description
}
