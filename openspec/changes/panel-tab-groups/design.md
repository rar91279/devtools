## Context

User request 2026-12-18: group Components, Services, Resources and Profiler, Memory, Timeline. Explored by the Project Owner (PO) and the UX expert on HEAD `a987cbae`. Pieces this change touches: `PANEL_TABS` in `src/panel/panel-app.ts`, the shared `tab-bar` (`src/sidebar/components/tab-bar.ts|html`, `overflowingTabs`, styles in `src/panel/panel-app.css`), `barTabs` (Alt+[ / Alt+] and the command palette "Go to" entries read it). Contracts (`docs/team/architecture.md` section 4): none touched; no `src/shared/types.ts` addition. `PanelTab` and `TabDefinition` gain an optional `group` string.

## What each tab is for, and its links (counted from the code)

| Tab | Purpose | Links out (target: entry point) |
| --- | --- | --- |
| Overview | one card per app: version, root, router, store, plugins, counts | Components (Show root), Router, Store (`showTab`) |
| Components | tree and inspector of the selected component | Services (Show container; Show in Services per dependency), Router (Show in Router), Timeline (Recent updates "Caused by") |
| Services | DI registrations per container | none |
| Resources | registered elements, attributes, converters, behaviors | Components (used by), Services (Show in Services) |
| Timeline | events, bus messages, navigations, errors over time | Components, Profiler (`showProfilerAt`), Router (navigation row), Messaging (BUS channel) |
| Profiler | activate, deactivate, update durations | Components, Timeline (`showTimelineAt`) |
| Memory | counts, snapshots, leak check, creations | none |
| Router | current route, route table, history | Components |
| Store | state, actions, time travel | Timeline (moment; "Caused by" row) |
| Messaging | event aggregator messages and subscribers | Components (subscriber owner), Timeline ("Caused by") |
| Plugins | panels from plugins | none |

18 tab-to-tab links. Components is the main target (6 tabs link in: Overview, Resources, Timeline, Profiler, Router, Messaging); Timeline the second (4: Components, Profiler, Store, Messaging). Inside the proposed groups: Inspect 3 links (Components to Services, Resources to Components, Resources to Services), Performance 2 (Timeline and Profiler both ways), App state 0. Memory has no link at all: it joins Performance by purpose, not by links. `di-first-class` adds Services "Used by" to Components, a fourth Inspect link.

## Comparison with other DevTools (from knowledge, not re-checked)

- Chrome DevTools: Elements, Console, Sources, Network, Performance, Memory, Application, ... Inspect first, Performance then Memory next to each other, app state (Application) after them, extension panels at the end. The main tab bar has no group labels; toolbars mark groups with a 1 px vertical divider.
- React DevTools: two tabs, Components then Profiler.
- Vue DevTools 7: vertical icon bar, Overview and Components first, Timeline, then Pinia and Router; plugin tabs after the built-ins with a divider.
- Angular DevTools: Components, Profiler, Injector Tree, Router Tree (DI as its own top tab).
- All four: inspector first, performance next or soon after, app state and plugins later.

## Options (mockup evidence)

A throwaway Playwright spec (deleted, not committed) opened the real panel through `openBridgedPanel` on the v2 fixture (`/`, 10 tabs) and `/forms?plugins` (11 tabs), reordered `vm.tabs` and injected CSS, measured, and took tab-bar screenshots in light and dark at 1280, 760, 554 and 360 px. Tab bar width = panel width minus 143 px (logo, version, actions). The 10 tabs need 619 px (673 with Plugins) in every order.

| Option | Width cost | 554 px (bar 468): in "»" |
| --- | --- | --- |
| Today | 0 | Resources, Store, Messaging (7 shown) |
| (a) Reorder, Inspect then Performance then App state, 1 px separators | 0 px | Memory, Router, Store, Messaging (6 shown) |
| (a2) Reorder, Inspect then App state then Performance | 0 px | Messaging, Timeline, Profiler, Memory (6 shown) |
| (b) Group labels (INSPECT, PERFORMANCE, APP) | +183 px | Timeline, Profiler, Memory, Router, Store, Messaging (4 shown) |
| (c) Two-level tabs (group row above tab row) | +26 px height | n/a; one more click per switch |

At 760 px: today and (a) hide Messaging only; (b) hides four. At 360 px every option shows 2-3 tabs. No order fits at the default 554 px width, today or after. All tabs fit from about 765 px panel width (about 820 px with Plugins).

Screenshots (session scratchpad, temporary): `C:\Users\R3128~1.MER\AppData\Local\Temp\claude\0edd4bd9fdcc6608\49fd25d5-1a1b-4a92-9a5a-a27b54507362\scratchpad\tab-groups\`, files `<v2|plugins>-<1280|760|554|360>-<current|a-separators|a2-alt-order|b-labels>-<light|dark>.png`, `<v2|plugins>-554-c-two-level-<light|dark>.png` and the measurements `v2-measure.json`, `plugins-measure.json`. Key shots: `v2-1280-a-separators-light.png`, `v2-1280-a-separators-dark.png`, `v2-554-a-separators-light.png`, `v2-554-current-light.png`, `v2-1280-b-labels-light.png`, `v2-554-c-two-level-dark.png`.

## PO and UX discussion

- Groups (agree): the user's two groups hold. Inspect = Components, Services, Resources (what the app is made of; 3 links inside). Performance = Timeline, Profiler, Memory (recording and measuring). The rest: Overview stays first and alone (landing page, links into three groups); Router, Store, Messaging form "App state" (what the app is doing: route, state, messages); Plugins stays last, alone, as Chrome keeps extension panels last.
- Order inside Performance (agree; user confirmed Timeline first on 2026-12-18): the user wrote "Profiler, Memory and Timeline". UX keeps Timeline first: it is the record-everything entry, it links to Profiler, it is the second link hub, and today's users already find it there. Ask the user only if they meant the order.
- Group order (disagreed): PO first preferred (a2), App state next to Inspect, because Overview and Components link to Router. UX preferred (a): Chrome's order (Performance, Memory, then Application), Timeline is the busier hub, and at 554 px (a2) pushes the whole Performance group into "»" while (a) keeps Timeline and Profiler visible. PO accepts (a).
- Labels (disagreed): PO liked labels for discoverability. UX rejects them: +183 px hides two more tabs at the default width, a label inside a `role=tablist` is not a tab (ARIA owns only tabs there), and Chrome's own tab bar has none. PO accepts; the docs name the groups instead.
- Two-level tabs (agree, rejected): an extra click for every switch, a taller header, Alt+[ / Alt+] and the command palette lose their flat list, nested tablists read badly in screen readers, and every docs shot and tab e2e changes. L for no gain.
- Separators in the "More tabs" menu: UX would add `role=separator` lines between groups (valid in a menu). PO first left them out. User decision 2026-12-18: group lines also appear in the menu (D3b).
- Muscle memory (agree): only Services and Resources move. Timeline, Profiler and Memory shift two places right; Store and Messaging keep their places; Alt+] from Components now reaches Services instead of Timeline. Tab ids and the remembered tab are unchanged, so nobody lands on a different tab after the update.

## Decisions

**D1 Order.** `PANEL_TABS`: overview, components, services, resources, timeline, profiler, memory, router, store, messaging, plugins.

**D2 Groups.** Each `PANEL_TABS` entry gets `group`: `overview`, `inspect` (components, services, resources), `performance` (timeline, profiler, memory), `app` (router, store, messaging), `plugins`. `TabDefinition.group?: string`.

**D3 Separator.** `tab-bar` gets a getter `groupStarts: Record<string, true>`: a shown tab (not in `overflow`) whose `group` differs from the group of the shown tab before it; never the first shown tab. The tab button binds `class="tab ${groupStarts[tab.id] ? 'group-start' : ''}"`. CSS in `src/panel/panel-app.css`: `.tab.group-start::before` with empty `content`, `position: absolute`, `left: 0`, `top` and `bottom` `var(--space-2)`, `width: 1px`, `background: var(--divider)`. `.tab` already has `position: relative` and `var(--space-3)` side padding, so the line sits in the gap and adds no width; `overflowingTabs` is unchanged. Computing over the shown tabs keeps a line where an active tab from a later group stands next to a tab of another group (for example Messaging active at 554 px). The mockup used 6 px insets; pick `--space-2` or `--space-3` by the refreshed shot.

**D3b Menu separators (user decision 2026-12-18).** `tab-bar` gets `menuGroupStarts: Record<string, true>` over `overflowTabs` (same rule as D3: a menu item whose group differs from the item before it, never the first). `tab-bar.html` renders the menu items through `<template repeat.for="tab of overflowTabs">` with `<div if.bind="menuGroupStarts[tab.id]" role="separator" class="menu-separator"></div>` before the item button. CSS in `src/panel/panel-app.css`: `height: 1px`, `margin: var(--space-1) 0`, `background: var(--divider)`. `role=separator` is valid inside `role=menu` and not focusable; the menu keyboard code already queries only `[role="menuitemradio"]`, so arrow keys skip it.

**D4 Accessibility.** The line is a pseudo-element with empty content: not announced, not focusable, no new role inside the tablist. Tab names, titles, `aria-selected`, roving tabindex and Home/End are unchanged. The group is not announced; the tab titles already say what each tab shows.

**D5 Docs.** Guide and Antora list the tabs in the new order and add one sentence: "Thin lines group the tabs: Overview; Components, Services and Resources (what the app is made of); Timeline, Profiler and Memory (recording and measuring); Router, Store and Messaging (what the app is doing); Plugins." The guide moves its "Services tab" and "Resources tab" sections (with their Contents entries) to just before "Timeline tab"; the Antora nav follows the tab order. Every panel screenshot is refreshed by the screenshot run.

## DI promotion (`di-first-class`)

`di-first-class` adds no tab: it moves "Dependency injection" to a top-level inspector section, adds an "Injected services" list and adds Services "Used by" (a link to Components). This regroup puts Services right after Components, which supports "DI is a first-level citizen" without a new tab, and its new link stays inside the Inspect group. No shared openspec file: that change modifies `component-inspector`, `di-introspection` and `services-tab`; this one `devtools-panel`. Its open question, renaming Services to "Dependency injection" or "DI", interacts here: "Dependency injection" is about 70 px wider (estimate) and would push one more tab into "»" at 554 px; "DI" or "Services" do not. If a rename is built, it changes the same label arrays in `tests/panel-app.spec.ts`, `e2e/tests/panel.spec.ts` and `e2e/tests/aurelia1-devtools.spec.ts`; whichever change lands second updates them. Either build order works.

## Risks / Trade-offs

- At 554 px one more tab sits in "»" than today (Memory, Router, Store, Messaging instead of Resources, Store, Messaging): Resources is wider than Router. Accepted by the user (2026-12-18): Services and Resources become visible, and the active tab always stays in the bar.
- Users who learned positions (Alt+] count, eye position) relearn two tabs. Accepted by the user's request.
- `overview-tab` is still an open change that modifies "Tabs the page can use"; archive it first, then this change's delta applies to the synced text.
- The "Wrap and Home/End" scenario still named Components as the first tab from before Overview; the MODIFIED requirement below corrects it to Overview, as the code and `e2e/tests/panel.spec.ts` already do.

## Migration

None: tab ids and the stored `au-devtools.panel.tab` value are unchanged. Rollback: restore the `PANEL_TABS` order and drop the `group-start` class.
