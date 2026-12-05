# Design

## Context

Toolbars on `feat/aurelia-panel` after round 7 (`ux-audit-round-7.md` finding 11): Components: find, count, steps, Clear counts, Refresh. Services: chips, Refresh (row 1), filter, regex (row 2). Messaging Messages: filter, regex, Framework chip, Pause, Clear; Channels/Signals: filter, regex, Refresh. Timeline: Record, Clear, Reload and record, filter, regex, layer chips. Store: picker, Dispatch…, Reset, Clear (row 1), filter, regex, Hide matching (row 2), no Refresh. Router: sub-tabs + Clear history, find row, Full path row, no Refresh. Profiler: Record, Clear, view group. Plugins: title, text "Refresh". Services detail section headers are `div.section-header tabindex="-1"`.

## Decisions

**D1 Order.** Left to right, skipping what a tab does not have:
1. Scope selector (sub-tabs, store picker).
2. Primary actions (Record, Reload and record, Pause, Dispatch…, Reset).
3. Clear (Clear, Clear counts, Clear history).
4. Filter field + regex toggle, or tree search + count + Previous/Next match (the count stays attached to the tree search, as DevTools' find bar does).
5. Category chips and view options (layer chips, Framework, Hide matching, service categories, Full path, Flame graph / Ranked).
6. Spacer (`.toolbar-spacer { flex: 1 }`).
7. Count (only where a tab already shows one outside a search).
8. Refresh.

| Tab | Result |
|---|---|
| Components | Clear counts · Find component, count, steps · spacer · Refresh |
| Services | Filter services, regex · category chips · spacer · Refresh |
| Messaging, Messages | Pause · Clear · Filter messages, regex · Framework · spacer |
| Messaging, Channels / Signals | Filter, regex · spacer · Refresh |
| Timeline | Record · Reload and record · Clear · Filter events, regex · layer chips · spacer |
| Store | store picker · Dispatch… · Reset · Clear · Filter actions, regex · Hide matching · spacer · Refresh |
| Router | Routes / History · Clear history (History only) · spacer · Refresh; then the Find route row and Full path option for Routes |
| Profiler | Record · Clear · Flame graph / Ranked · spacer |
| Plugins | plugin name · spacer · Refresh |

**D2 One row that wraps.** Services and Store merge their two rows into one `pane-toolbar` with `flex-wrap: wrap`; below 480px container width (container query on the tab) the filter group takes a full line. Row height stays 26px per line.

**D3 `<refresh-button>`.** Bindables `things: string`, `refresh: () => unknown`, `disabled?: boolean`. Renders `button.icon-btn` with the existing 16×16 circular-arrow SVG at 12px, `aria-label` "Refresh <things>", title "Reload <things> from the page". Values: Components "components", Services "services", Messaging "channels and signals", Router "routes", Store "store state", Plugins "plugin data". The Components tab's empty-state text button "Refresh" stays (it is not in the toolbar).

**D4 New Refresh actions.** Router: `refresh()` (routes and current route; History is a stream and is not reloaded) and announce "Routes reloaded". Store: `refresh(true)` (existing; announces "<n> actions"). Both run only when clicked or on their existing triggers; no new timers.

**D5 Services sections.** `button.section-header` with `.disclosure`, `aria-expanded`, `data-section="registration|state"`, toggled through `expandedSections` (a keyed map read directly in the template, per CLAUDE.md), both `true` by default, kept while the tab lives (not stored). Body hidden with `if.bind` as in the inspector.

**D6 Screenshot pass.** After the change and items 2 and 3, run `bun x playwright test --config=e2e/docs/playwright.config.ts`, look at every regenerated image in `docs/antora/modules/ROOT/images` in light and dark, and fix any layout regressions before committing the images.

## Contracts (architecture §4)

None. No hook change, no `types.ts` change.

## Aurelia 1 vs 2

Same order on both. Store Refresh works for aurelia-store (v1) and @aurelia/state (v2); Router Refresh for both routers.

## Performance

No new page work beyond a click-triggered pull that already exists.

## Risks

- E2E selectors that use "Refresh component tree" or the Plugins text button break: update them in the same commit group (grep `Refresh` in `e2e/`).
- Wrapping toolbars change heights at narrow widths: unit-free check in the screenshot pass at 360px and 720px panel widths.
- Conflicts with round 7 `plain-words` edits in the same templates: start only after it is merged (dependency).

## Out of scope

New counts, text labels beside icons, overflow menus, Refresh shortcut.
