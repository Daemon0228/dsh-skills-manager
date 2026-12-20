# dsh-skills-manager

[![CI](https://github.com/Daemon0228/dsh-skills-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/Daemon0228/dsh-skills-manager/actions/workflows/ci.yml)

[English](README_EN.md) · 在 DeepSeek Harness (DSH) 的 WebUI 设置页里搜索、安装、更新和卸载 [Skills.sh](https://www.skills.sh/) 技能的插件。

![dsh-skills-manager 24 秒演示：搜索安装、检查更新与安全卸载](docs/screenshots/demo.gif)

## 安装

```sh
dsh plugin --profile web add github:Daemon0228/dsh-skills-manager
```

然后运行 `dsh web`，打开 设置 →「技能管理」。

**前置条件**

- DSH `>=0.2.2-rc.3 <0.4.0-0`（已在空白 Windows 11 环境下实测 `0.2.2-rc.5` 与 `0.3.0-rc.4`）：`npm i -g @deepseek-ai/dsh`
- Node.js 满足所用 DSH 版本的要求（`DSH 0.3.0+` 需 `^24.22.3` 或 `>=26.13.1`；`DSH 0.2.2-rc.5` 需 `>=24.9.0`）
- `dsh plugin` 会调用系统里的 `pnpm`，需要先装好：`npm i -g pnpm@11`

仓库里提交了构建产物（`lib/`、`client/`），从 GitHub 安装时不需要构建，也不会触发 pnpm 的构建脚本拦截（见 `docs/adr/0003-commit-build-output.md`）。

## 功能

设置 →「技能管理」有两个标签页：

- **搜索**：按关键词搜索 Skills.sh，显示名称、简介、来源、安装量和 Skills.sh 链接。点「安装」后，DSH 立刻能发现这个技能。同名文件夹已存在时，会先弹窗确认是否覆盖。
- **已安装**：列出本插件安装的技能。可以「检查更新」，显示已是最新、有更新、来源已失效、检查失败，以及「本地已修改」。可以确认后更新或卸载单个技能。

插件不会动手写的技能：覆盖要确认，更新和卸载只对本插件安装的技能可用。

![搜索并安装](docs/screenshots/install-done.png)

![检查更新](docs/screenshots/update-check.png)

![卸载确认](docs/screenshots/uninstall-dialog.png)

## 技能装在哪里

插件只在 DSH 的用户级技能目录里读写：设置了 `DSH_HOME` 时是 `$DSH_HOME/skills`，否则是 `~/.dsh/skills`。DSH 会监视这个目录，新装的技能会被自动发现。

## 开发

```sh
npm install
npm run build      # 编译后端到 lib/，打包前端到 client/client.js
npm run typecheck  # 后端、前端、测试三套 tsconfig
npm test           # vitest
```

改完代码后要运行 `npm run build`，并把 `lib/` 和 `client/` 一起提交。

本地联调：

```sh
dsh plugin --profile web add link:<本仓库的绝对路径>
dsh web
```

要用 `link:`。`file:` 会在安装时复制一份快照，之后新增的文件不会出现。改了后端代码要重启 `dsh web`。

## 文档

- 术语：`GLOSSARY.md`
- 关键决策：`docs/adr/`
- 需求规格：[Issue #1](https://github.com/Daemon0228/dsh-skills-manager/issues/1)
