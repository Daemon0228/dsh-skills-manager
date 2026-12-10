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
var ApiError = class extends Error {
	code;
	constructor(message, code) {
		super(message);
		this.code = code;
	}
};
async function request(path) {
	let response;
	try {
		response = await fetch(`${API_PREFIX}${path}`, { credentials: "same-origin" });
	} catch {
		throw new ApiError("无法连接插件后端", "network");
	}
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new ApiError(body.error ?? `HTTP ${response.status}`, body.code);
	return body;
}
function getStatus() {
	return request("/status");
}
async function searchSkills(q) {
	const { skills } = await request(`/search?${new URLSearchParams({ q })}`);
	return skills;
}
async function describeSkill(source, skillId) {
	const { description } = await request(`/describe?${new URLSearchParams({
		source,
		skillId
	})}`);
	return description;
}
// src/client/styles.ts
const border = "1px solid rgba(128,128,128,0.3)";
const styles = {
	column: {
		display: "flex",
		flexDirection: "column",
		gap: 12
	},
	muted: {
		fontSize: 13,
		opacity: .7
	},
	error: {
		fontSize: 13,
		color: "#d4380d",
		display: "flex",
		gap: 8,
		alignItems: "center"
	},
	input: {
		padding: "6px 10px",
		fontSize: 14,
		border,
		borderRadius: 6,
		background: "transparent",
		color: "inherit",
		width: "100%",
		boxSizing: "border-box"
	},
	list: {
		display: "flex",
		flexDirection: "column",
		gap: 8,
		margin: 0,
		padding: 0,
		listStyle: "none"
	},
	card: {
		border,
		borderRadius: 8,
		padding: "10px 12px",
		display: "flex",
		flexDirection: "column",
		gap: 4
	},
	cardHeader: {
		display: "flex",
		alignItems: "baseline",
		gap: 8,
		flexWrap: "wrap"
	},
	name: {
		fontSize: 14,
		fontWeight: 600
	},
	meta: {
		fontSize: 12,
		opacity: .65
	},
	description: {
		fontSize: 13,
		opacity: .85
	},
	link: {
		fontSize: 12,
		color: "inherit",
		opacity: .8
	},
	button: {
		padding: "3px 10px",
		fontSize: 12,
		border,
		borderRadius: 4,
		background: "transparent",
		color: "inherit",
		cursor: "pointer"
	}
};
// src/client/SearchView.tsx
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;
function SearchView() {
	const [query, setQuery] = (0, react.useState)("");
	const [result, setResult] = (0, react.useState)({ state: "idle" });
	const [retryCount, setRetryCount] = (0, react.useState)(0);
	(0, react.useEffect)(() => {
		const q = query.trim();
		if (q.length < MIN_QUERY_LENGTH) {
			setResult({ state: "idle" });
			return;
		}
		setResult({ state: "loading" });
		let cancelled = false;
		const timer = setTimeout(() => {
			searchSkills(q).then((skills) => !cancelled && setResult({
				state: "ok",
				query: q,
				skills
			})).catch((error) => !cancelled && setResult({
				state: "error",
				message: error instanceof Error ? error.message : String(error)
			}));
		}, DEBOUNCE_MS);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [query, retryCount]);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: styles.column,
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
				style: styles.input,
				type: "search",
				placeholder: "搜索 Skills.sh 技能，至少 2 个字符",
				value: query,
				onChange: (event) => setQuery(event.target.value)
			}),
			result.state === "idle" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: styles.muted,
				children: "输入关键词开始搜索。"
			}),
			result.state === "loading" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: styles.muted,
				children: "正在搜索…"
			}),
			result.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				style: styles.error,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: ["搜索失败：", result.message] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					style: styles.button,
					onClick: () => setRetryCount((n) => n + 1),
					children: "重试"
				})]
			}),
			result.state === "ok" && result.skills.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: styles.muted,
				children: [
					"没有找到与「",
					result.query,
					"」相关的技能。"
				]
			}),
			result.state === "ok" && result.skills.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
				style: styles.list,
				children: result.skills.map((skill) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillCard, { skill }, `${skill.source}/${skill.skillId}`))
			})
		]
	});
}
function SkillCard({ skill }) {
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
		style: styles.card,
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: styles.cardHeader,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: styles.name,
						children: skill.name
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: styles.meta,
						children: skill.source
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: styles.meta,
						children: [skill.installs.toLocaleString("zh-CN"), " 次安装"]
					})
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Description, {
				source: skill.source,
				skillId: skill.skillId
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
				style: styles.link,
				href: skill.pageUrl,
				target: "_blank",
				rel: "noreferrer noopener",
				children: "在 Skills.sh 查看"
			})
		]
	});
}
function Description({ source, skillId }) {
	const [text, setText] = (0, react.useState)(void 0);
	(0, react.useEffect)(() => {
		let cancelled = false;
		describeSkill(source, skillId).then((description) => !cancelled && setText(description)).catch(() => !cancelled && setText(null));
		return () => {
			cancelled = true;
		};
	}, [source, skillId]);
	if (text === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: styles.muted,
		children: "简介加载中…"
	});
	if (text === null) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: styles.muted,
		children: "简介暂不可用"
	});
	return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: styles.description,
		children: text
	});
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
			message: error instanceof Error ? error.message : String(error)
		}));
	}, []);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: styles.column,
		children: [
			status.state === "loading" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: styles.muted,
				children: "加载中…"
			}),
			status.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				style: styles.error,
				children: ["无法连接插件后端：", status.message]
			}),
			status.state === "ok" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: styles.muted,
				children: ["技能目录：", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: status.value.skillsRoot })]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SearchView, {})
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
