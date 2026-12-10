# Phase 02 — Development Environment Reliability

## Scope

Make the Windows development launcher reliable when the project and dependencies reside on different drives. Preserve existing listeners, select ports safely, isolate Next.js output for primary and fallback servers, add focused runtime tests, and document troubleshooting.

No application features, production configuration, database records, or deployment settings are changed in this phase.

## Files and responsibilities

- `scripts/dev.mjs` — detects cross-drive installs, mirrors source/config files, watches for source edits, selects a port, and launches Next.js.
- `scripts/dev-runtime.mjs` — side-effect-free IPv4/IPv6-aware port probe, primary/fallback selection, per-port mirror path, and child process wrapper.
- `scripts/dev-runtime.test.mjs` — Node built-in tests for free/occupied ports, IPv4/IPv6 listener detection, selection, both-occupied error, mirror isolation, and startup failure.
- `package.json` — `dev` launcher and `test` command.
- `README.md` — main setup, URLs, mirror behavior, and troubleshooting commands.
- `docs/phase-01/README.md` — links the foundation setup to these reliability notes.

## Port selection and safety

1. Probe port `3003`. On Windows, query the TCP listening table with `Get-NetTCPConnection`, which reports IPv4 and IPv6 listeners. On other platforms, attempt to bind `::` with `ipv6Only: false`.
2. If `3003` is occupied, probe `3004` the same way.
3. If both are occupied, exit with `Ports 3003 and 3004 are both occupied; PostMitra was not started.` No existing process is stopped or modified.
4. If a race occupies the selected port after probing, Next.js reports its bind error and the launcher exits with its non-zero status; it does not kill the new listener.

On Windows the probe only reads the TCP listening table. On other platforms it briefly opens and closes its own socket when the bind succeeds. It does not connect to, terminate, or reconfigure existing listeners.

## Development mirror isolation

When the resolved `node_modules` drive differs from the project drive, source/config files are copied to `%LOCALAPPDATA%\PostMitra\dev-3003` or `%LOCALAPPDATA%\PostMitra\dev-3004`, depending on the selected port. Each mirror has its own `node_modules` junction and `.next` build/cache output. Shared read-only installed dependencies are not copied; generated output is not shared between mirrors.

The launcher syncs changes from `src/`, `public/`, and its watched root configuration files into the selected mirror. It does not mirror `.git`, `.next`, or the source `node_modules` directory.
If `POSTMITRA_DEV_DIR` points to a different drive than the installed dependencies, startup fails with a clear error rather than creating another cross-drive mirror.

## URLs

- Primary: `http://localhost:3003/dashboard`
- Fallback: `http://localhost:3004/dashboard`

## Commands and tests

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

The test suite uses Node's built-in `node:test` and requires no additional package. Port-boundary tests allocate ephemeral ports rather than occupying `3003`/`3004` or disrupting other services.

## Runtime verification checklist

- Check listener ownership read-only with `Get-NetTCPConnection -State Listen -LocalPort 3003,3004`.
- Request `/`, `/dashboard`, and a direct tool route at the selected URL.
- Navigate between dashboard pages and refresh a nested route.
- Check static asset requests and browser console errors.
- Confirm each port maps to its own mirror and `.next` path.
- Check server output for successful compilation and HTTP 200 responses.

Do not terminate a process to make a port available. If both ports are occupied, inspect the owner and choose a different time or coordinate with that service's owner.

## Troubleshooting

### Port 3003 or 3004 is occupied

Run:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3003,3004
```

The launcher selects the other configured port if available. If both are occupied, it prints a clear error; do not stop an unknown process.

### Module resolution or generated files appear in the wrong workspace

Check the `Using same-drive development mirror` path printed by the launcher. Verify that the selected port has a distinct `dev-<port>` directory and that its `.next` directory is not shared with another mirror.

### Dashboard does not load

Check the selected URL and server logs. Confirm successful route compilation and request a nested route directly, for example `http://localhost:3004/dashboard`. `npm test` exercises port probing and startup error handling without using the configured application ports.

## Known limitations

- Port probing and server bind are separate operations; another process can claim a port in the small interval between the probe and Next.js bind. In that case, the child process reports its bind error and exits non-zero.
- Source sync uses filesystem watchers and a short debounce. If a platform does not support recursive watching, the launcher reports the watcher error and exits rather than silently serving stale files.
- The launcher mirrors root configuration files it explicitly watches; additional root-level runtime files must be added to `rootFiles` if the application starts depending on them.

## Completion boundary

Phase 02 is complete when the test suite, lint, typecheck, and build pass; primary/fallback selection and IPv4/IPv6 detection are verified; mirrors remain separate; and runtime routes load without errors. No later phase is included.
