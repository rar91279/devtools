## Why

On a page that runs two Aurelia apps every tab mixes both: the Components tree has two roots, Services two root containers, Messaging "App 1" and "App 2". The Overview review (backlog "Overview review" row 2, option C) proposed turning the toolbar's "Aurelia 2" label into an app switcher; the user picked it for round 68 on 2026-12-19. Its two open points are settled here: the narrow dock (the switcher must not take the tab bar's room at 420 px) and what "scope" means per tab.

Feature id: `app-switcher` (backlog "Overview review" row 2; round 68 item 2). Dependencies: `overview-tab` and `overview-at-a-glance` (archived; `appCards` is reused), `two-app-fixture` (archived; `?twoApps` on both fixtures).

## What Changes

- On a frame with two or more apps the toolbar shows an app switcher before the version label: "All apps ▾" by default, "<root name> ▾ 1 of 2" once one is picked. A page with one app shows today's "Aurelia 2" label and no switcher.
- The switcher opens a menu: "All apps", then one item per app of the selected frame with its root name and one fact line (component count, router, store names), read when the menu opens.
- Picking an app scopes three tabs, the ones that already group by app: Components shows only that app's root, Services only that app's containers, Messaging only that app's group and its messages. Every other tab stays page-wide (Overview lists every app by design; Timeline, Profiler and Memory record the page; Router and Store already show the app that has one; Resources, i18n, Validation and Plugins are page-wide registrations). The menu says so in one line.
- Below 720 px of panel width the switcher is a single icon button in the panel actions (the version label already hides there), so the tab bar loses at most that button's width, and only on pages with two or more apps.
- The scope is not saved: a page navigation, a frame change or the picked app going away resets it to All apps.

Aurelia 1: the same; both fixtures run `?twoApps`, and the three tabs group v1 apps the same way.

## Capabilities

### Modified Capabilities
- `devtools-panel`: the toolbar app switcher and its narrow form.
- `multi-app-pages`: the scoped Components, Services and Messaging tabs.

## Impact

- `src/panel/panel-app.ts|html|css` (switcher, menu, `appScope`), `src/panel/tabs/components-tab.ts`, `services-tab.ts`, `messaging-tab.ts` (one filter each, reading the shell's scope), `src/panel/tabs/overview-tab.ts` (`appCards` reused, unchanged).
- Tests: `tests/panel-app*.spec.ts`, the three tab specs; e2e `app-switcher-devtools.spec.ts` (new, both fixtures with `?twoApps`).
- Docs: `docs/user-guide.md` (toolbar, multi-app pages), Antora `index.adoc` and `overview.adoc`.
- Hook bytes: 0 (only `getApps()` and `getComponentTreeV2()`, which exist). No new dependency, permission, manifest or pre-hook change.
