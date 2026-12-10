# The server enforces confirmation for destructive actions

**Overwrite**, **Update** and uninstall need user confirmation. The WebUI shows a confirmation dialog, and the HTTP API also rejects these requests unless they carry `confirm: true`. Calling the API directly therefore cannot skip the confirmation step. The API runs on `ctx.webServer` routes, which DSH does not access-check for third-party plugins, so every route also rejects cross-origin requests.

## Consequences

- Comparing `Origin` with `Host` is not enough on its own: under DNS rebinding both name the attacker's domain. Routes therefore also require `Host` to be a loopback name (`127.0.0.1`, `localhost`, `[::1]`).
- The API only works when the WebUI is opened through a loopback address. Running `dsh web --host <LAN IP>` or behind `--public-url` will make every route return 403.
