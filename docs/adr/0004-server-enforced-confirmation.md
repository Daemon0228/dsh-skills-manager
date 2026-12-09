# The server enforces confirmation for destructive actions

**Overwrite**, **Update** and uninstall need user confirmation. The WebUI shows a confirmation dialog, and the HTTP API also rejects these requests unless they carry `confirm: true`. Calling the API directly therefore cannot skip the confirmation step. The API runs on `ctx.webServer` routes, which DSH does not access-check for third-party plugins, so every route also rejects cross-origin requests.
