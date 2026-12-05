## Why

Each tab orders its toolbar differently, Refresh is an icon in some tabs, a text button in Plugins and missing in Router and Store, and the Services detail section headers are the only section headers that cannot collapse (`ux-audit-round-7.md` finding 11, `backlog.md` round-8 candidate 6). Users have to relearn every toolbar.

Roadmap feature id: `toolbar-consistency` (roadmap "Next: round 8", item 4; architecture §14 R8-4).
Dependencies: round 7 `plain-words` (glossary, Ctrl+L, renamed labels) must be merged first, because both touch every tab template; items 2 and 3 of round 8 (their new buttons are part of the screenshot pass).

## What Changes

- **One order** in every tab toolbar: scope selector (sub-tabs, store picker) if any; primary actions (Record, Reload and record, Pause, Dispatch…, Reset); Clear; filter field with its regex toggle (or the tree search with its count and step buttons); category chips and view options; spacer; count; Refresh.
- **One Refresh.** A shared `<refresh-button>` element: the same icon, `aria-label` "Refresh <things>", title "Reload <things> from the page". Used by Components, Services, Messaging (Channels and Signals), Router (new), Store (new) and Plugins (replaces its text button).
- Two-row toolbars in Services and Store become one row that wraps at narrow widths (container query).
- **Services detail sections** "Registration" and "State" become toggle buttons like every other section header (disclosure, `aria-expanded`), expanded by default, state kept while the tab lives.
- **Screenshot pass**: the Antora screenshots are regenerated and checked by eye in light and dark.
- Aurelia 1: every tab that shows on Aurelia 1 gets the same order; Store Refresh works with aurelia-store.

Out of scope: new counts where a tab has none, text labels beside icons (round-8 candidate 5), toolbar overflow menus, keyboard shortcuts for Refresh.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-states`: ADDED toolbar order and the shared Refresh button.
- `services-tab`: ADDED collapsible detail sections.
- `panel-router-tab`: ADDED Refresh.
- `store-tab`: ADDED Refresh.

## Impact

- New `src/sidebar/components/refresh-button.ts|html`, registered in `src/panel/main.ts`.
- Templates and CSS: `components-tab`, `services-tab`, `messaging-tab`, `timeline-tab`, `store-tab`, `router-tab`, `profiler-tab`, `plugins-tab` (`.html`, `.css`), `sidebar-app.css` (shared `.toolbar-spacer`, wrap rules).
- `services-tab.ts` (`expandedSections`), `router-tab.ts` and `store-tab.ts` (Refresh announcements).
- Tests: `tests/refresh-button.spec.ts`, tab unit specs; e2e selectors that use the old Refresh labels; docs screenshots.
- No new dependency, no manifest change, no hook change.
