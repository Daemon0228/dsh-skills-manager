/**
 * Check the wrapped client bundle after build: it calls
 * window.__ModuleLoader__.load(), exports name/inject/apply, and requires
 * nothing outside the modules DSH provides.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const bundlePath = fileURLToPath(new URL('../client/client.js', import.meta.url))
const code = readFileSync(bundlePath, 'utf8')

const ALLOWED = new Set(['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'])

let loaded = null
const sandbox = { window: { __ModuleLoader__: { load: descriptor => (loaded = descriptor) } }, console }
vm.createContext(sandbox)
vm.runInContext(code, sandbox)

if (loaded === null) throw new Error('check-client: bundle did not call window.__ModuleLoader__.load()')
if (loaded.id !== 'dsh-skills-manager') throw new Error(`check-client: unexpected bundle id ${loaded.id}`)

const required = new Set()
const fakeRequire = id => {
  required.add(id)
  if (!ALLOWED.has(id)) throw new Error(`check-client: bundle requires disallowed module ${id}`)
  return { createElement: () => null, jsx: () => null, jsxs: () => null, Fragment: 'Fragment' }
}
const result = loaded.factory(fakeRequire)

if (result.name !== 'dsh-skills-manager') throw new Error('check-client: missing or wrong name export')
if (!Array.isArray(result.inject) || !result.inject.includes('slots')) throw new Error('check-client: inject must include slots')
if (typeof result.apply !== 'function') throw new Error('check-client: missing apply export')

console.log(`check-client: ok (requires ${[...required].join(', ') || 'nothing'})`)
