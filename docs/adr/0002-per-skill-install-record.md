# One Install Record per skill folder

Each **Managed Skill** carries its own `.skills-manager.json` inside its folder instead of a shared lock file in the **Skills Root**. Deleting a folder by hand then also deletes its record, so the list can never show a skill that is not on disk, and folders without a record are treated as **Unmanaged Skills**.

## Considered Options

- A single lock file in the **Skills Root** (like `skills-lock.json`): rejected because it drifts out of sync when users edit the folder by hand.
