## Why

The user (2026-12-18): "Review the Overview pane. I'm not happy with its UX. Compare it with others." The round 63 Overview shows one bordered card per app titled "App 1", "App 2", six label rows each (Version, Root, Router, Store, Plugins, Components) and nothing below. It answers "what is installed", not "what is going on": it names no current route, no errors, no recording, no iframe apps; it repeats the version the toolbar already shows; it prints "None", "No router" and "No store" rows; and its attribute count disagrees with the Components toolbar on the same page (7 against 27 on the v2 fixture, because Components also counts template controllers).

Feature id: user request 2026-12-18 (Overview review), follows `overview-tab` (round 63 decision C). Dependencies: `overview-tab` archived first (this change modifies its spec); `two-app-fixture` (`?twoApps` is the e2e page).

## What Changes

- Each app is a section headed by its root name (host tag when it differs) and "Aurelia N", with "Show root" at the right of the header strip. "App N" goes.
- Under the header, only the facts that exist: Route (the current path, then "N routes" linking to Router), Store (names, linking to Store), Components ("N components · N attributes", counted the way the Components toolbar counts, and "N errors" in the danger colour when the app's components have lifecycle errors), Plugins (only when some are detected). An app with neither router nor store gets one muted line "No router, no store". No "None" rows, no Version row.
- A "This page" list after the apps: lifecycle errors (or "No lifecycle errors"), Timeline recording or not (a "Timeline" link while recording), Profiler recording or idle, and the apps in iframes ("2 apps in the top frame, no iframe apps" or "1 more app in <frame label>").
- Same tab, same place (first), same reads plus two existing calls; no hook change.

Aurelia 1 and 2: both (the same fields; v1 route from the aurelia-router snapshot, store `default`).

Not changed: the toolbar version label, the tab order, the Refresh button, the empty and error states.

User decisions (2026-12-18): "This page" gets no leak-check result and no store action count; the Components toolbar count rule is tried and kept only if it reads well in the screenshot; the app switcher becomes a separate backlog idea.

## Capabilities

### Modified Capabilities
- `overview-tab`: per-app sections named by root, current route, matching counts, errors; a page status list.

## Impact

- `src/panel/tabs/overview-tab.ts|html|css`, `src/panel/panel-app.ts` (the shell passes its tabs' recording flags and frames through `OverviewShell`).
- Tests: `tests/overview-tab.spec.ts`, `e2e/tests/overview-devtools.spec.ts`, `e2e/docs/screenshots.spec.ts`.
- Docs: `docs/user-guide.md` Overview section, `docs/antora/modules/ROOT/pages/overview.adoc`, the shot `docs/antora/modules/ROOT/images/overview.png`.
- `build/hook.js`: 0 bytes. No dependency, permission, manifest or pre-hook change.
