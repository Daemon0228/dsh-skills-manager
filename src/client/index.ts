/**
 * dsh-skills-manager client: registers the「技能管理」settings section.
 * Built by tsdown, then wrapped into the __ModuleLoader__ factory bundle at
 * client/client.js. The only externals are the loader's react entries.
 */

import { createElement as h } from 'react'
import { Section } from './Section'

/** The subset of the slots service this plugin touches. */
interface SlotsService {
  inject(slot: string, register: () => unknown): void
  register(meta: Record<string, unknown>, component: () => unknown): unknown
}

/** The client Cordis context shape this plugin relies on (structural, to stay free of DSH-internal types). */
interface ClientContext {
  slots: SlotsService
}

export const name = 'dsh-skills-manager'
export const inject = ['slots']

export function apply(ctx: ClientContext): void {
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: 'skills-manager',
        order: 40,
        label: () => '技能管理',
      },
      () => h(Section),
    ),
  )
}
