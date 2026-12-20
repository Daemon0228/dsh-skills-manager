# dsh-skills-manager

[![CI](https://github.com/Daemon0228/dsh-skills-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/Daemon0228/dsh-skills-manager/actions/workflows/ci.yml)

[简体中文](README.md) · A DeepSeek Harness (DSH) WebUI settings plugin to search, install, update, and uninstall [Skills.sh](https://www.skills.sh/) skills without leaving the browser.

![24s demo: search, install, check updates, and safe uninstall](docs/screenshots/demo.gif)

## Install

```sh
dsh plugin --profile web add github:Daemon0228/dsh-skills-manager
```

Then run `dsh web` and open **Settings → Skills Manager (`技能管理`)**.

**Prerequisites**

- DSH `>=0.2.2-rc.3 <0.4.0-0` (verified on clean Windows 11 with both `0.2.2-rc.5` and `0.3.0-rc.4`): `npm i -g @deepseek-ai/dsh`
- Node.js matching your DSH version (`^24.22.3` or `>=26.13.1` for DSH `0.3.0+`; `>=24.9.0` for DSH `0.2.2-rc.5`)
- `pnpm@11` installed globally (`dsh plugin` invokes `pnpm`): `npm i -g pnpm@11`

Pre-built artifacts (`lib/`, `client/`) are committed to the repository so installing from GitHub requires no build step and avoids pnpm build-script prompts (see `docs/adr/0003-commit-build-output.md`).

## Features & Safety Guarantees

Two tabs under **Settings → Skills Manager**:

- **Search**: Query Skills.sh with name, summary, source, install counts, and links. Installing makes the skill immediately discoverable by DSH. If a directory with the same name already exists (including hand-written skills), the server requires explicit confirmation before overwriting.
- **Installed**: Lists only skills managed by this plugin. Run **Check Updates** to detect up-to-date, updatable, removed-upstream, failed-check, or **locally modified** skills, with safe swap rollback if an update fails.

Hand-written skills are never touched silently: overwrites require confirmation, and update/uninstall actions apply strictly to plugin-managed skills.

<details>
<summary>Static UI screenshots</summary>

![Search & Install](docs/screenshots/install-done.png)
![Check Updates](docs/screenshots/update-check.png)
![Uninstall Confirmation](docs/screenshots/uninstall-dialog.png)

</details>

## Where Skills Live

Skills are read and written only inside DSH's user skills directory: `$DSH_HOME/skills` when `DSH_HOME` is set, otherwise `~/.dsh/skills`.

## Development

```sh
npm install
npm run build      # Compile backend to lib/ and bundle client to client/client.js
npm run typecheck  # Type-check backend, client, and tests
npm test           # Vitest (133 tests)
```

After editing code, run `npm run build` and commit `lib/` and `client/`.

For local live testing against DSH:

```sh
dsh plugin --profile web add link:<absolute-path-to-repo>
dsh web
```

Use `link:` (not `file:`, which copies a snapshot at install time). Restart `dsh web` after backend changes.

## License

[MIT](LICENSE)
