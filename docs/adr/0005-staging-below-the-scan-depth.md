# Stage installs one level below where DSH looks for skills

Installs and updates are written to `<Skills Root>/.skills-manager-staging-XXXX/payload/` and then renamed to `<Skills Root>/<name>`. DSH only reads `<Skills Root>/<folder>/SKILL.md` (and loose `<Skills Root>/*.md`), so a file at `<staging>/payload/SKILL.md` is never discovered while it is half written.

## Considered Options

- A `.`-prefixed staging folder holding the skill files directly: rejected. On DSH 0.2.2-rc.5 a test folder `<Skills Root>/.skills-manager-staging-probe/SKILL.md` was listed in the chat `/` suggestions within seconds. `dsh-skill-filesystem` skips only `.system`, not dot folders in general.
- Writing SKILL.md last: rejected, because DSH would still discover the folder for the moment between the last write and the rename, and a crash in between leaves a discoverable half-skill.
- Staging in the OS temp dir: rejected. The final rename must stay on one volume to be atomic, and the plugin may only write inside the Skills Root.

## Consequences

- The swap is two renames: the old folder moves into the staging folder, then the payload moves into place. If the second rename fails, the old folder is moved back.
- On Windows a watcher or virus scanner can briefly lock a folder, so renames retry on `EPERM`/`EBUSY`/`EACCES` with backoff.
- A crash can leave a `.skills-manager-staging-*` folder behind. It holds no top-level SKILL.md, so DSH ignores it, and the 已安装 list skips dot folders.
