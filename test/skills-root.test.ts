import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveSkillsRoot } from '../src/skills-root.js'

describe('resolveSkillsRoot', () => {
  it('uses ~/.dsh/skills when DSH_HOME is not set', () => {
    expect(resolveSkillsRoot({}, '/home/alice')).toBe(join('/home/alice', '.dsh', 'skills'))
  })

  it('uses $DSH_HOME/skills when DSH_HOME is set', () => {
    expect(resolveSkillsRoot({ DSH_HOME: '/opt/dsh' }, '/home/alice')).toBe(join('/opt/dsh', 'skills'))
  })

  it('ignores an empty DSH_HOME', () => {
    expect(resolveSkillsRoot({ DSH_HOME: '' }, '/home/alice')).toBe(join('/home/alice', '.dsh', 'skills'))
  })
})
