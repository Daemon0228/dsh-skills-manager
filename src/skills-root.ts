import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * The Skills Root: DSH's user-level skill directory, the only place this
 * plugin writes to. Mirrors DSH's own rule: `$DSH_HOME/skills`, falling back
 * to `~/.dsh/skills`.
 */
export function resolveSkillsRoot(
  env: Record<string, string | undefined> = process.env,
  home: string = homedir(),
): string {
  const dshHome = env.DSH_HOME
  return dshHome ? join(dshHome, 'skills') : join(home, '.dsh', 'skills')
}
