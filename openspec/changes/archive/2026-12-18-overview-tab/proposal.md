## Why

The panel shows the Aurelia version and frame in its toolbar, but nothing lists the apps on the page and what each one uses. With two apps in one document (round 63 item 1) the user cannot see which app has the router or the store. The user approved an Overview page on 2026-12-18 (round 63 decision C): a first panel tab listing each app on the page (version, root, router, store, plugins, component counts), reusing existing hook calls panel-side, with any hook growth small.

Feature id: round 63 decision C; parity research gap 3 (backlog Post-RC1). Dependencies: `two-app-fixture` (its `?twoApps` page is the e2e page).

## What Changes

- A new panel tab "Overview", first in the tab bar. The panel still opens on the remembered tab and falls back to Components.
- One row (a small card) per app, in start order: "App N", Aurelia version, root component (name and host tag), router (yes, with the route count, or "No router"), stores (names, or "No store"), plugins (i18n, dialog, validation as the Plugins tab detects them, or "None"), and component counts (custom elements and custom attributes in the app's tree).
- Each app's root component is a link button (Components-header button style) "Show root" that selects it in Components; the router and store values link to the Router and Store tabs when present. No button points at Overview.
- Data: the existing `getApps` hook call gains three small per-app fields (`router`, `stores`, `plugins`); the root and counts come from the tree the panel already reads (`getComponentTreeV2`, one top-level node per app in the same order); the route count from `getRouterSnapshot`. The tab reads when shown and when the tree changes; no polling.
- Docs: guide section, Antora page with a screenshot, the panel tab list in specs.

Aurelia 1 and 2: both (`getAppRecords` covers both; v1 has no store registry name, its store shows as `default`, as in the Store tab).

## Capabilities

### New Capabilities
- `overview-tab`: the Overview tab.

### Modified Capabilities
- `devtools-panel`: Overview first in the tab list.

## Impact

- `src/hook/apps.ts`, `src/hook/store.ts` (export the per-app store lookup), `src/shared/types.ts` (`AppSummary`), `src/sidebar/sidebar-debug-host.ts` (`getApps`), new `src/panel/tabs/overview-tab.ts|html|css`, `src/panel/panel-app.ts`, `src/panel/main.ts` if registration is needed.
- Tests: `tests/hook-apps.spec.ts` (or the existing apps test), `tests/overview-tab.spec.ts`, panel tab-list tests, `e2e/tests/overview-devtools.spec.ts`, `e2e/docs/screenshots.spec.ts`.
- Docs: `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/overview.adoc` and nav, `openspec/specs/devtools-panel/spec.md`.
- `build/hook.js`: budget 350 bytes. No dependency, permission, manifest or pre-hook change.
