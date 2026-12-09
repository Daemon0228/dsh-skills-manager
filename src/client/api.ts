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

/** Mirrors ManagedSkill in src/skills-manager.ts. */
export interface ManagedSkill {
  name: string
  source: string
  skillId: string
  pageUrl: string
  installedAt: string
  updatedAt: string
}

/** Mirrors UpdateCheck in src/skills-manager.ts. */
export type UpdateCheck = { name: string; localModification: boolean } & (
  | { status: 'up-to-date' | 'update-available' | 'source-gone' }
  | { status: 'error'; message: string }
)

/** Mirrors ExistingSkill in src/skills-manager.ts: a folder in the way, with null Source for a hand-written skill. */
export interface ExistingSkill {
  name: string
  source: string | null
}

/** `code` mirrors errorResponse() in src/routes.ts. */
export type ErrorCode = 'invalid' | 'confirm' | 'not-managed' | 'source-gone' | 'unsafe' | 'network' | 'swap-failed' | 'internal'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: ErrorCode | undefined,
    readonly existing?: ExistingSkill,
  ) {
    super(message)
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, { credentials: 'same-origin', ...init })
  } catch {
    throw new ApiError('无法连接插件后端', 'network')
  }
  const body = (await response.json().catch(() => ({}))) as { error?: string; code?: ErrorCode; existing?: ExistingSkill }
  if (!response.ok) throw new ApiError(body.error ?? `HTTP ${response.status}`, body.code, body.existing)
  return body as T
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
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

export async function listManaged(): Promise<ManagedSkill[]> {
  const { skills } = await request<{ skills: ManagedSkill[] }>('/managed')
  return skills
}

export async function installSkill(source: string, skillId: string, confirm: boolean): Promise<ManagedSkill> {
  const { skill } = await post<{ skill: ManagedSkill }>('/install', { source, skillId, confirm })
  return skill
}

export async function checkUpdates(): Promise<UpdateCheck[]> {
  const { checks } = await request<{ checks: UpdateCheck[] }>('/check-updates')
  return checks
}

export async function updateSkill(name: string, confirm: boolean): Promise<ManagedSkill> {
  const { skill } = await post<{ skill: ManagedSkill }>('/update', { name, confirm })
  return skill
}

export async function uninstallSkill(name: string, confirm: boolean): Promise<void> {
  await post<{ ok: true }>('/uninstall', { name, confirm })
}
