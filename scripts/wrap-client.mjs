/**
 * Wrap the tsdown CJS chunk into the __ModuleLoader__ factory DSH's client
 * module system expects:
 *
 *   window.__ModuleLoader__.load({ id: "dsh-skills-manager", factory: (require) => { ... } })
 *
 * The factory's `require` resolves DSH's external module table (react, ...).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const bundlePath = fileURLToPath(new URL('../client/client.js', import.meta.url))
const code = readFileSync(bundlePath, 'utf8')

const wrapped = `window.__ModuleLoader__.load({
	id: "dsh-skills-manager",
	factory: (require) => {
var module = { exports: {} };
var exports = module.exports;
${code}
return module.exports;
	}
});
`

writeFileSync(bundlePath, wrapped)
console.log(`wrap-client: client/client.js wrapped (${wrapped.length} bytes)`)
