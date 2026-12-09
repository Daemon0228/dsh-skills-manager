# DSH Skills Manager

A DSH plugin that lets a user find skills on Skills.sh and install, update and remove them on their own machine, from the DSH WebUI settings.

## Language

**Skill**:
A folder holding a `SKILL.md` and supporting files that DSH loads as an agent capability.
_Avoid_: Plugin, extension

**Catalog Skill**:
A **Skill** as listed on Skills.sh, identified by its **Source** and skill id.
_Avoid_: Remote skill, search hit

**Source**:
The `owner/repo` that publishes a **Catalog Skill** on Skills.sh.
_Avoid_: Origin, repo URL

**Skills Root**:
The single DSH user-level skill directory (`~/.dsh/skills`, or `$DSH_HOME/skills`) that this plugin is allowed to write to.
_Avoid_: Install dir, skills folder

**Managed Skill**:
A **Skill** in the **Skills Root** that this plugin installed, recognised by its **Install Record**.
_Avoid_: Installed skill, local skill

**Unmanaged Skill**:
A **Skill** in the **Skills Root** without an **Install Record**, typically written by hand. Never listed, and only replaced after the user confirms an **Overwrite**.

**Install Record**:
The marker file inside a **Managed Skill** that records its **Source**, Skills.sh page, **Content Hash** and install time.
_Avoid_: Manifest, lock file

**Content Hash**:
A hash of a **Skill**'s files, compared between the **Install Record** and Skills.sh to detect an **Update**.

**Update**:
A newer version of a **Managed Skill** on Skills.sh, detected when the **Content Hash** differs.

**Overwrite**:
Installing a **Catalog Skill** whose folder name already exists in the **Skills Root**.
_Avoid_: Reinstall, replace

**Source Gone**:
The state of a **Managed Skill** whose **Catalog Skill** Skills.sh no longer serves.
_Avoid_: Broken, deleted upstream

**Local Modification**:
A change the user made by hand to a **Managed Skill**, detected when its files no longer match the **Content Hash** in its **Install Record**.
_Avoid_: Dirty, drift
