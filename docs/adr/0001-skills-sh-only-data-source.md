# Skills.sh is the only online data source

The exam allows only https://www.skills.sh/ as an online data source, so search uses `/api/search`, install and update use `/api/download/<owner>/<repo>/<skill>` (which returns every file plus a hash), and descriptions are read from the skill's Skills.sh page. We never contact GitHub, even though the official `skills` CLI clones repos from it.

## Consequences

- An **Update** is detected by re-hashing the downloaded files and comparing against the **Install Record**, not by Git commits.
- **Source Gone** is detected by a 404 from the download API. Skill pages return 200 even for unknown skills, so their status is not used.
