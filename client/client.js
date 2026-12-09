window.__ModuleLoader__.load({
	id: "dsh-skills-manager",
	factory: (require) => {
var module = { exports: {} };
var exports = module.exports;
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
let react = require("react");
let react_jsx_runtime = require("react/jsx-runtime");
// src/client/api.ts
const API_PREFIX = "/dsh-skills-manager/api";
async function request(path, init) {
	const response = await fetch(`${API_PREFIX}${path}`, {
		credentials: "same-origin",
		...init,
		headers: {
			"content-type": "application/json",
			...init?.headers
		}
	});
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
	return body;
}
function getStatus() {
	return request("/status");
}
// src/client/Section.tsx
function Section() {
	const [status, setStatus] = (0, react.useState)({ state: "loading" });
	(0, react.useEffect)(() => {
		getStatus().then((value) => setStatus({
			state: "ok",
			value
		})).catch((error) => setStatus({
			state: "error",
			message: String(error)
		}));
	}, []);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			display: "flex",
			flexDirection: "column",
			gap: 12
		},
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				style: {
					margin: 0,
					fontSize: 18,
					fontWeight: 600
				},
				children: "技能管理"
			}),
			status.state === "loading" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { children: "加载中…" }),
			status.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				children: ["无法连接插件后端：", status.message]
			}),
			status.state === "ok" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					fontSize: 13,
					opacity: .8
				},
				children: ["技能目录：", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: status.value.skillsRoot })]
			})
		]
	});
}
// src/client/index.ts
/**
* dsh-skills-manager client: registers the「技能管理」settings section.
* Built by tsdown, then wrapped into the __ModuleLoader__ factory bundle at
* client/client.js. The only externals are the loader's react entries.
*/
const name = "dsh-skills-manager";
const inject = ["slots"];
function apply(ctx) {
	ctx.slots.inject("settings.section", () => ctx.slots.register({
		name: "settings.section",
		id: "skills-manager",
		order: 40,
		label: () => "技能管理"
	}, () => (0, react.createElement)(Section)));
}
exports.apply = apply;
exports.inject = inject;
exports.name = name;

return module.exports;
	}
});
