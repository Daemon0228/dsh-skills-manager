window.__ModuleLoader__.load({
	id: "dsh-skills-manager",
	factory: (require) => {
var module = { exports: {} };
var exports = module.exports;
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
let react = require("react");
let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
let react_jsx_runtime = require("react/jsx-runtime");
// src/client/api.ts
const API_PREFIX = "/dsh-skills-manager/api";
var ApiError = class extends Error {
	code;
	existing;
	constructor(message, code, existing) {
		super(message);
		this.code = code;
		this.existing = existing;
	}
};
function errorMessage(error) {
	return error instanceof Error ? error.message : String(error);
}
async function request(path, init = {}) {
	let response;
	try {
		response = await fetch(`${API_PREFIX}${path}`, {
			credentials: "same-origin",
			...init
		});
	} catch {
		throw new ApiError("无法连接插件后端", "network");
	}
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new ApiError(body.error ?? `HTTP ${response.status}`, body.code, body.existing);
	return body;
}
function post(path, body) {
	return request(path, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body)
	});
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
async function listManaged() {
	const { skills } = await request("/managed");
	return skills;
}
async function installSkill(source, skillId, confirm) {
	const { skill } = await post("/install", {
		source,
		skillId,
		confirm
	});
	return skill;
}
async function checkUpdates() {
	const { checks } = await request("/check-updates");
	return checks;
}
async function updateSkill(name, confirm) {
	const { skill } = await post("/update", {
		name,
		confirm
	});
	return skill;
}
async function uninstallSkill(name, confirm) {
	await post("/uninstall", {
		name,
		confirm
	});
}
// src/client/ConfirmDialog.tsx
/** DSH's Modal with 取消 and a confirm action, shown before a destructive action (ADR 0004). */
function ConfirmDialog(props) {
	const { title, children, confirmLabel, busy, onConfirm, onCancel } = props;
	return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
		open: true,
		tone: "warning",
		title,
		closeLabel: "取消",
		onClose: () => !busy && onCancel(),
		footer: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
			variant: "outline",
			disabled: busy,
			onClick: onCancel,
			children: "取消"
		}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
			variant: "primary",
			disabled: busy,
			onClick: onConfirm,
			children: busy ? "处理中…" : confirmLabel
		})] }),
		children
	});
}
// src/client/styles.ts
const border = "1px solid rgba(128,128,128,0.3)";
const tab = {
	padding: "4px 12px",
	fontSize: 13,
	border: "none",
	borderBottom: "2px solid transparent",
	background: "transparent",
	color: "inherit",
	cursor: "pointer",
	opacity: .7
};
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
	tabs: {
		display: "flex",
		gap: 4,
		borderBottom: border
	},
	tab,
	tabActive: {
		...tab,
		borderBottomColor: "currentColor",
		opacity: 1,
		fontWeight: 600
	},
	actions: {
		display: "flex",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
		marginTop: 4
	},
	badge: {
		fontSize: 12,
		padding: "1px 6px",
		borderRadius: 4,
		border,
		opacity: .8
	},
	badgeAttention: {
		fontSize: 12,
		padding: "1px 6px",
		borderRadius: 4,
		border: "1px solid #d48806",
		color: "#d48806"
	},
	warning: {
		color: "#d4380d",
		fontWeight: 600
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
// src/client/ManagedView.tsx
/** The 已安装 view: every Managed Skill with its Source, install time and Skills.sh page, plus update checks. */
function ManagedView({ skills, onChanged }) {
	const [check, setCheck] = (0, react.useState)({ state: "idle" });
	function runCheck() {
		setCheck({ state: "checking" });
		checkUpdates().then((checks) => setCheck({
			state: "done",
			checks: new Map(checks.map((c) => [c.name, c]))
		})).catch((error) => setCheck({
			state: "error",
			message: errorMessage(error)
		}));
	}
	/** After an update the skill is up to date with no Local Modification, so record that without a new check. */
	function markUpdated(name) {
		if (check.state === "done") {
			const checks = new Map(check.checks);
			checks.set(name, {
				name,
				status: "up-to-date",
				localModification: false
			});
			setCheck({
				state: "done",
				checks
			});
		}
		onChanged();
	}
	if (skills.length === 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: styles.muted,
		children: "还没有通过本插件安装的技能。在「搜索」里找到技能后点「安装」。"
	});
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: styles.column,
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: styles.actions,
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				style: styles.button,
				disabled: check.state === "checking",
				onClick: runCheck,
				children: check.state === "checking" ? "正在检查…" : "检查更新"
			}), check.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				role: "alert",
				style: styles.error,
				children: ["检查更新失败：", check.message]
			})]
		}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
			style: styles.list,
			children: skills.map((skill) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ManagedCard, {
				skill,
				check: check.state === "done" ? check.checks.get(skill.name) : void 0,
				onUpdated: () => markUpdated(skill.name),
				onUninstalled: onChanged,
				onRetryCheck: runCheck
			}, skill.name))
		})]
	});
}
function ManagedCard({ skill, check, onUpdated, onUninstalled, onRetryCheck }) {
	const [update, setUpdate] = (0, react.useState)({ state: "idle" });
	const [removal, setRemoval] = (0, react.useState)({ state: "idle" });
	async function confirmUpdate() {
		setUpdate({
			state: "confirm",
			busy: true
		});
		try {
			await updateSkill(skill.name, true);
			setUpdate({ state: "idle" });
			onUpdated();
		} catch (error) {
			const message = error instanceof ApiError && error.code === "source-gone" ? "Skills.sh 上已找不到这个技能，已保留当前版本" : errorMessage(error);
			setUpdate({
				state: "error",
				message
			});
		}
	}
	async function confirmUninstall() {
		setRemoval({
			state: "confirm",
			busy: true
		});
		try {
			await uninstallSkill(skill.name, true);
			onUninstalled();
		} catch (error) {
			const message = error instanceof ApiError && error.code === "not-managed" ? "这个技能已不在技能目录里，或已不是本插件管理的技能" : errorMessage(error);
			setRemoval({
				state: "error",
				message
			});
			if (error instanceof ApiError && error.code === "not-managed") onUninstalled();
		}
	}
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
					check && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckBadge, { check })
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: styles.meta,
				children: [
					"安装于 ",
					formatTime(skill.installedAt),
					skill.updatedAt !== skill.installedAt && ` · 更新于 ${formatTime(skill.updatedAt)}`
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
				style: styles.link,
				href: skill.pageUrl,
				target: "_blank",
				rel: "noreferrer noopener",
				children: "在 Skills.sh 查看"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: styles.actions,
				children: [
					check?.status === "update-available" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						style: styles.button,
						onClick: () => setUpdate({
							state: "confirm",
							busy: false
						}),
						children: "更新"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						style: styles.button,
						onClick: () => setRemoval({
							state: "confirm",
							busy: false
						}),
						children: "卸载"
					}),
					check?.status === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						role: "alert",
						style: styles.error,
						children: ["检查失败：", check.message]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						style: styles.button,
						onClick: onRetryCheck,
						children: "重试"
					})] })
				]
			}),
			update.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				style: styles.error,
				children: ["更新失败：", update.message]
			}),
			removal.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				style: styles.error,
				children: ["卸载失败：", removal.message]
			}),
			removal.state === "confirm" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ConfirmDialog, {
				title: `卸载「${skill.name}」？`,
				confirmLabel: "卸载",
				busy: removal.busy,
				onConfirm: () => void confirmUninstall(),
				onCancel: () => setRemoval({ state: "idle" }),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [
					"将删除技能文件夹「",
					skill.name,
					"」及其中的所有文件，DSH 之后不会再发现这个技能。"
				] }), check?.localModification && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					style: styles.warning,
					children: "这个技能的文件被手动改过，这些改动也会一起删除。"
				})]
			}),
			update.state === "confirm" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ConfirmDialog, {
				title: `更新「${skill.name}」？`,
				confirmLabel: "更新",
				busy: update.busy,
				onConfirm: () => void confirmUpdate(),
				onCancel: () => setUpdate({ state: "idle" }),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [
					"将从 Skills.sh 下载 ",
					skill.source,
					" 的最新版本，替换这个技能文件夹里的所有文件。"
				] }), check?.localModification && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					style: styles.warning,
					children: "这个技能的文件被手动改过，更新后这些改动会丢失。"
				})]
			})
		]
	});
}
function CheckBadge({ check }) {
	const label = {
		"up-to-date": "已是最新",
		"update-available": "有更新",
		"source-gone": "来源已失效",
		error: "检查失败"
	}[check.status];
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
		style: check.status === "up-to-date" ? styles.badge : styles.badgeAttention,
		children: label
	}), check.localModification && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
		style: styles.badgeAttention,
		children: "本地已修改"
	})] });
}
function formatTime(iso) {
	const date = new Date(iso);
	return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("zh-CN", { hour12: false });
}
// src/client/InstallButton.tsx
/**
* Install one Catalog Skill. The first request never confirms; if the server
* answers that the folder exists, the dialog names what is there and only
* then retries with `confirm: true` (ADR 0004).
*/
function InstallButton({ skill, managed, onInstalled }) {
	const [install, setInstall] = (0, react.useState)({ state: "idle" });
	async function run(confirm) {
		setInstall(confirm && install.state === "confirm" ? {
			...install,
			busy: true
		} : { state: "installing" });
		try {
			onInstalled(await installSkill(skill.source, skill.skillId, confirm));
			setInstall({ state: "idle" });
		} catch (error) {
			if (error instanceof ApiError && error.code === "confirm" && error.existing) {
				setInstall({
					state: "confirm",
					existing: error.existing,
					busy: false
				});
				return;
			}
			setInstall({
				state: "error",
				...describeFailure(error)
			});
		}
	}
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: styles.actions,
		children: [
			managed && install.state !== "installing" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				style: styles.badge,
				children: "已安装"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				style: styles.button,
				disabled: install.state === "installing",
				onClick: () => void run(false),
				children: install.state === "installing" ? "安装中…" : managed ? "覆盖安装" : "安装"
			}),
			install.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				role: "alert",
				style: styles.error,
				children: [
					"安装失败：",
					install.message,
					install.retryable && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						style: styles.button,
						onClick: () => void run(false),
						children: "重试"
					})
				]
			}),
			install.state === "confirm" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ConfirmDialog, {
				title: `覆盖「${install.existing.name}」？`,
				confirmLabel: "覆盖",
				busy: install.busy,
				onConfirm: () => void run(true),
				onCancel: () => setInstall({ state: "idle" }),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [
						"技能目录里已有同名文件夹「",
						install.existing.name,
						"」，覆盖后其中所有文件都会被替换。"
					] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: ["现有：", install.existing.source ? `${install.existing.source}（插件安装）` : "手写的技能（不是本插件安装的）"] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: ["新的：", skill.source] })
				]
			})
		]
	});
}
/** The message to show, and whether trying again can help: only for network and unexpected failures. */
function describeFailure(error) {
	const code = error instanceof ApiError ? error.code : void 0;
	if (code === "source-gone") return {
		message: "Skills.sh 上已找不到这个技能（来源已失效）",
		retryable: false
	};
	return {
		message: errorMessage(error),
		retryable: code === void 0 || code === "network" || code === "internal"
	};
}
// src/client/SearchView.tsx
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;
function SearchView({ managed, onInstalled }) {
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
				message: errorMessage(error)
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
				children: result.skills.map((skill) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillCard, {
					skill,
					managed: managed.find((m) => m.source === skill.source && m.skillId === skill.skillId),
					onInstalled
				}, `${skill.source}/${skill.skillId}`))
			})
		]
	});
}
function SkillCard({ skill, managed, onInstalled }) {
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
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstallButton, {
				skill,
				managed,
				onInstalled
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
	const [managed, setManaged] = (0, react.useState)({ state: "loading" });
	const [tab, setTab] = (0, react.useState)("search");
	const refreshManaged = (0, react.useCallback)(() => {
		listManaged().then((value) => setManaged({
			state: "ok",
			value
		})).catch((error) => setManaged({
			state: "error",
			message: errorMessage(error)
		}));
	}, []);
	(0, react.useEffect)(() => {
		getStatus().then((value) => setStatus({
			state: "ok",
			value
		})).catch((error) => setStatus({
			state: "error",
			message: errorMessage(error)
		}));
		refreshManaged();
	}, [refreshManaged]);
	const managedSkills = managed.state === "ok" ? managed.value : [];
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
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "tablist",
				style: styles.tabs,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabButton, {
					active: tab === "search",
					onClick: () => setTab("search"),
					children: "搜索"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(TabButton, {
					active: tab === "managed",
					onClick: () => setTab("managed"),
					children: ["已安装", managed.state === "ok" ? `（${managedSkills.length}）` : ""]
				})]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				hidden: tab !== "search",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SearchView, {
					managed: managedSkills,
					onInstalled: refreshManaged
				})
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				hidden: tab !== "managed",
				children: [
					managed.state === "loading" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: styles.muted,
						children: "加载中…"
					}),
					managed.state === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						role: "alert",
						style: styles.error,
						children: [
							"无法读取已安装的技能：",
							managed.message,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								style: styles.button,
								onClick: refreshManaged,
								children: "重试"
							})
						]
					}),
					managed.state === "ok" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ManagedView, {
						skills: managed.value,
						onChanged: refreshManaged
					})
				]
			})
		]
	});
}
function TabButton({ active, onClick, children }) {
	return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
		role: "tab",
		"aria-selected": active,
		style: active ? styles.tabActive : styles.tab,
		onClick,
		children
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
