// Must match API_PREFIX in src/routes.ts; the client bundle cannot import host code.
const API_PREFIX = '/dsh-skills-manager/api'

export interface Status {
  ok: boolean
  skillsRoot: string
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_PREFIX}${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
  const body = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`)
  return body as T
}

export function getStatus(): Promise<Status> {
  return request<Status>('/status')
}
