# Proposal: aurelia-panel-shell

Roadmap feature: **#2 `aurelia-panel-shell` (P1)** in `docs/team/roadmap.md`.
Dependencies: `main-world-early-hook` merges first (ARCH §9). Shared files are `manifest.json`, `vite.config.mjs`, `package.json`, `src/shared/types.ts` and `src/sidebar/sidebar-app.{ts,html}`. This change builds on that change's detection UI (variant A/B, "Reload page", 300ms `checkingDelayElapsed`, DI section error) and moves it into shared components instead of re-implementing it (design D4, D5).
Downstream (blocked by this change): `controller-component-tree` (UI parts), `overlay-highlight-and-reveal`, `app-timeline-tab`, `router-tab`, `state-store-tab`, and the later Services tab change (roadmap #7), which replaces the Services placeholder.

## Why

The only UI today is a single-column Elements sidebar. The tree, the inspector and an in-inspector timeline all share one scroll, and there is no room for the Router and Store views (design-constraints §1). Every later feature needs a wide, tabbed surface. They also need one inspector that both surfaces share, so the inspector markup is not forked. This change builds that layout foundation before any feature tab is filled.

## What Changes

- New top-level **Aurelia** DevTools panel (`panel.html`, `src/panel/*`), created by `devtools.ts` through `chrome.devtools.panels.create`. It uses the same `SidebarDebugHost` as the sidebar, so it can be loaded in Playwright like `sidebar.html`.
- Panel shell with a WAI-ARIA `tablist` of tabs **Components, Timeline, Router, Services, Store** (roadmap #2 A1). The tab list is one data array, so each feature change replaces its placeholder entry and adds no tab markup. Inactive tabs stay mounted and are hidden. The last active tab is remembered.
- A shared resizable `<split-pane>`: a `role=separator` with `aria-valuenow`, keyboard resizing in 16px steps, and Enter to reset. It stacks vertically when the pane is narrower than 720px, using a container query. All five tabs use it. Components shows the existing tree rows and the inspector. Timeline, Router, Services and Store are placeholders ("Coming in a later version.").
- **Extract the inspector** from `sidebar-app` into one custom element, `<inspector-view>`. Both `sidebar.html` and `panel.html` render it. The Timeline section is removed from the inspector.
- **BREAKING (UI):** the Elements sidebar becomes a `$0` quick inspector. Its Components tree block and the Timeline section are removed. It gains a sticky "Open in Aurelia panel" link. It works at 200px with no horizontal scroll.
- One `<state-notice>` element renders every state on both surfaces: detecting (after 300ms, the hook change's timer moved into a shared `DetectionStatus`), not detected variant A and variant B with "Reload page", disabled, extension reloaded, empty, loading, and per-section error with Retry (which absorbs the hook change's DI error). Each document has exactly one `role=status aria-live=polite` region, which replaces the hook change's `aria-live` notice wrapper.
- The panel consumes `OpenPanelMessage` and preselects `componentId` (ARCH §5.1). Panel visibility is exposed only as the `au-devtools:visibility` event. `HookCallError`/`isHookCallError` is the shared error shape for all later changes.
- Tokens move to `src/sidebar/tokens.css`. `--text-faint` is fixed to meet WCAG AA. The duplicated dark block is merged into `:root.dark` only, and the theme class is set from the theme setting, then the DevTools theme, then the OS preference. A unit test checks the 4.5:1 contrast rule.
- A **settings gear** (non-modal dialog) with follow Elements selection, hover highlight (stored only, wired up later) and theme override (Auto/Light/Dark). Settings are saved through try/catch-wrapped `localStorage` and stay in sync between sidebar and panel through the `storage` event.

## Capabilities

### New Capabilities
- `devtools-panel`: the top-level Aurelia panel. Covers registration, tab bar and keyboard, tab persistence, and placeholder tabs.
- `split-pane`: the resizable two-pane layout. Covers separator semantics, keyboard and pointer resizing, reset, persistence, and container-query stacking.
- `component-inspector`: the single shared inspector element used by every surface, and what it contains.
- `elements-sidebar`: the slimmed Elements sidebar. Covers the quick inspector, the open-in-panel link, and the 200px fit.
- `ui-states`: state notices, the loading and per-section error with Retry, and the single live region.
- `ui-theme`: design tokens, theme resolution, and the WCAG AA text contrast rule.
- `devtools-settings`: the settings gear dialog and how settings are persisted and synced.

### Modified Capabilities
None. `openspec/specs/` has no capabilities yet.

## v1 behaviour

Aurelia 1 apps work as before. The Components tab and the sidebar inspector use today's v1 data paths unchanged. The Timeline, Router, Services and Store tabs show the same "Coming in a later version." placeholder for v1 and v2. Their own changes add "Not supported in this version" for v1.

## Impact

- New: `panel.html`, `src/panel/main.ts`, `src/panel/panel-app.{ts,html,css}`, `src/panel/tabs/*-tab.{ts,html}`, `src/sidebar/tokens.css`, `src/sidebar/preferences.ts`, `src/sidebar/theme.ts`, `src/sidebar/detection-status.ts`, `src/sidebar/components/{inspector-view,tab-bar,split-pane,state-notice,settings-popover}.{ts,html}`.
- Changed: `src/sidebar/sidebar-app.{ts,html,css}` (inspector, tree and timeline blocks moved or removed, link added), `src/sidebar/main.ts`, `src/sidebar/sidebar-debug-host.ts` (consumer interface, open-panel message), `src/devtools/devtools.ts` (`panels.create`, `panel.show()`, visibility forwarding), `src/shared/types.ts` (`OpenPanelMessage`), `vite.config.mjs` (`build/panel` input, copy `panel.html`), `manifest.json` (`panel.html` in `web_accessible_resources`).
- Tests: new unit specs for tokens, preferences, tab-bar, split-pane, state-notice, settings-popover, inspector-view and panel-app. `sidebar-app.spec.ts` is updated wherever it asserts the tree or timeline in the sidebar. New `e2e/tests/panel.spec.ts`, and `sidebar.spec.ts` is extended.
- No hook (page-side) changes. No new dependencies.
