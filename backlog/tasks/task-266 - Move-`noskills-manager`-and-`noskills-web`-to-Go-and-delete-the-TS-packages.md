---
id: TASK-266
title: Move `noskills manager` and `noskills web` to Go and delete the TS packages
status: Done
assignee: []
created_date: '2026-10-15 20:38'
updated_date: '2026-11-19 21:55'
labels:
  - go
  - noskills
  - cleanup
milestone: m-5
dependencies:
  - TASK-265
  - TASK-262
priority: medium
ordinal: 266000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Implement both commands in cmd/noskills on the Go server. Then delete noskills-web, mux and the remaining internal TS noskills modules, after checking that agents and other packages no longer import them.

Plan key: M5-T4. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both commands work from the Go binary
- [x] #2 The deleted packages have no importers; the gate is green
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
watch, web and manager (mgr) run in cmd/noskills: watch.go (byte-identical boxes and JSON line to the TypeScript renderers, checked against their output), web.go on the dashboard run shared with noskills-server web (noskillsserverfx/dashboard_run.go: ParseDashboardFlags, RunDashboard, OpenInBrowser; the URL line now names the bound port), and manager*.go on muxfx with the spec list, monitor strip, session binding and the same keys.

Manager differences from the TypeScript one, all fixes: tabs bind to sessions by the pane's sessionId meta, sidebar clicks open the clicked row (scroll included), the scrollbar sits on the inner rows, corrupt-state warnings stay off the screen while the TUI runs, and ctx cancel exits 130 after restoring the terminal.

forward.go and the TypeScript CLI lookup are gone (NOSKILLS_TS_CLI, NOSKILLS_TS_BUNDLE, NOSKILLS_VIA_NPX, NOSKILLS_NO_FORWARD); an unknown word fails with the clifx error. errForward and noskillsfx.ErrNeedsTypeScript were never returned and are removed. selfCommand moved to self_command.go.

Deleted pkg/@eserstack/noskills, noskills-web and mux. noskills-client carries the mux frame types it used (mux-protocol.ts; they lag the Go protocol, TASK-407). The noskills npm package (noskills-bin) has no dependencies; its README and README-HOW.md hold the user docs moved from the TypeScript package. The concerns test checks the embedded files only. Docs, the npm-launchers preflight (now checks npx noskills web --help), the manifest generator, the build.yml comment, AGENTS.md counts (54 packages, 34 libraries; HEAD had 57) and CHANGELOG Migration are updated.

Verified: go test -race over cmd/noskills, cmd/noskills-server, noskillsfx and noskillsserverfx; watch and manager tests -count=20 by their authors; pnpm ok passes; on a built binary manager --dry-run, watch -o json (exit 130 on SIGINT), web flags and an unknown command behave as described. manager was not tried in a real terminal.
<!-- SECTION:NOTES:END -->
