## Context

Round 63 built the Overview (`overview-tab`): `getApps` (`AppSummary`: version, host, rootId, router, stores, plugins), the component tree (`getComponentTreeV2`) for roots and counts, `getRouterSnapshot` for the route count. Shot: `docs/antora/modules/ROOT/images/overview.png`. Contracts used (docs/team/architecture.md section 4): pull calls through `IDebugHost` only; no new push channel. No `types.ts` addition.

## Review (Project Owner and UX Expert, 2026-12-18)

Ranked problems with today's tab:

1. It answers the wrong question. A developer opening the panel wants "which app, where is it now, is anything wrong", then a jump. Today: installed parts only. No current route, no errors, no recording state, no iframe apps, though the panel already has all of them.
2. "App 1" / "App 2" as titles. The root name (`app`, `second-app`) is the thing a developer knows; it sits in a value cell with its button.
3. Rows of nothing: "Plugins: None", "No router", "No store", and "Version: Aurelia 2", which the toolbar already shows. On the fixture 5 of 12 rows carry no information.
4. Counts without meaning, and wrong against the panel: "20 custom elements, 7 custom attributes" while the Components toolbar says "22 components · 27 attributes" on the same page (Components counts template controllers as attributes and says "components"). Two words and two numbers for one thing.
5. Uneven rhythm: rows with a button are taller than plain rows (text-btn height in a `gap` grid), the label column wastes width, and the bordered cards plus page margin read as a form, not as a DevTools pane. Two thirds of a 720 px panel stay empty.
6. Links hide as values: "Router, 5 routes" and "default" are buttons styled as text with an arrow; the eye cannot tell fact from action.
7. Accessibility: sections are labelled "App 1" (meaningless to a screen reader user); the `dl` is fine. Keyboard order is fine (buttons only). Dark and narrow (420 px) are fine today; nothing breaks, it is just sparse.

UX Expert wanted a full health list (leak check result, slow interactions, store action count). Project Owner cut it to what the panel already holds for free: the leak result lives only inside a Memory run, slow interactions only inside a profile, and the store action count needs `getStoreSnapshot`, which carries state. They agreed on errors, recording and frames.

## How other devtools do it (from knowledge, not re-checked today)

- Vue DevTools 7: an app selector at the top (name, Vue version, one row per app); the Overview page shows Vue version, component count and the active route, with tabs per area. No "None" rows.
- React DevTools: no overview at all; a renderer/root selector only when several roots exist; the Components tree is the landing page.
- Angular DevTools: lands on the Components tab; a top strip shows Angular version and dev mode; the Injector Tree is its own tab (relevant to `di-first-class`).
- Svelte DevTools: lands on the component tree; no summary.
- Redux DevTools: instance selector in the top bar, then the action log; the "landing" is the live log, not facts.
- Chrome Application > Frames / Manifest: a key-value report grouped under bold section headers on a toolbar-coloured strip, only filled fields shown. Lighthouse summary and Performance insights: status items with a coloured dot and a link to details.
- Aurelia 1 legacy devtools: an Elements sidebar only, no overview.

Read-out: landing views either do not exist (tree first) or show live state with jumps (route, counts, warnings). None shows a full facts form with empty rows.

## Options (probe 2026-12-18, HEAD `a987cbae`, throwaway Playwright spec on the bridged panel, v2 fixture `/?twoApps`, deleted, not committed)

Shots in the session scratchpad `C:\Users\R3128~1.MER\AppData\Local\Temp\claude\0edd4bd9fdcc6608\49fd25d5-1a1b-4a92-9a5a-a27b54507362\scratchpad\overview-review\`, each as `<name>-wide|narrow-light|dark.png` (1280 and 420 px):

- `0-today`: the current tab.
- A, `A-table`: one table row per app (the Memory table style): App (root as a "select" button), Aurelia, Route, Router, Store, Elements, Attributes, Plugins. Densest and scales to many apps; at 420 px it scrolls sideways and hides Store, counts and plugins; still nothing about errors or recording.
- B, `B-header-status` and `B2-header-status-busy` (2 errors, Timeline recording): per app a toolbar-coloured header strip (root name, host tag, "Aurelia 2", "Show root" right), then only existing facts (Route with "5 routes" link, Store, Components with errors in red, Plugins when any), "No router, no store" for a bare app; then "This page" with dot items. Reads top-down at 420 px without scrolling; dark keeps contrast (danger and accent dots from tokens).
- C, `C-switcher`: no tab; the toolbar "Aurelia 2" label becomes an app switcher ("app ▾ 1 of 2 · Aurelia 2") with a popover of apps and one fact line each. Elegant at 1280 px; at 420 px it takes the tab bar's room (only "Components" and the overflow button stay) and the facts are hidden behind a click. It also means picking an app scopes the other tabs, a bigger change than asked.

## Decision

B. It answers "which app, where, anything wrong" in the first screen, at any width, with the existing tab and with 0 hook bytes. A stays a fallback if a user shows a page with more than 4 apps (none known). C is out: it fights the tab bar for room, which the parallel tab-regroup work is trying to free.

## User decisions (2026-12-18)

- "This page" gets no leak-check result and no store action count (confirms the cut above).
- Counts: try the Components toolbar rule (template controllers such as `if` and `repeat` count as attributes; the word "components"). Keep it only if it reads well in the refreshed `overview.png`; otherwise keep the round 63 wording ("N custom elements, N custom attributes") and write why here (task 3.2).
- The app switcher (option C) is not built now; it is a separate backlog idea.

## Counts line judged (task 3.2, 2026-12-18)

Kept "N components · N attributes". In the refreshed `overview.png` and in throwaway shots at 420 px light and dark it reads as one short line ("20 components · 27 attributes" and "2 components" for an app without attributes, as the toolbar drops a zero), and the sum over both apps (22 · 27) now matches the Components toolbar on the same page.

## Decisions

- D1 Header: `<h2>` root name, muted `<host>` when it differs, muted "Aurelia N", "Show root" (`select` icon, Components-header button style) pushed right. Section `aria-label` "<root> app". Not started: the host tag and "Not started".
- D2 Facts: a `dl` with only present facts. Route: `RouterSnapshot.current.path` (already fetched for the route count) as code, then "N routes" (`go-to`, opens Router). Only the app that owns the router snapshot (today's `routerAt`) shows Route; other router apps show "Router" linking to Router. Store: names (`go-to`, opens Store). Components: counted with the Components toolbar's rule (`custom-element` = component, every other non-synthetic node = attribute) and words ("components", "attributes"). Errors: the sum of `getErrorCounts()` over the app's tree ids, "N errors" in `--danger`, a `go-to` to Components. Plugins: only when non-empty.
- D3 Rows have one height: `min-height: var(--row)`, buttons inside rows lose their extra padding (the existing `margin-left` trick), no row gap.
- D4 "This page" (`<section aria-label="This page">`, `ul`): errors total or "No lifecycle errors"; Timeline and Profiler from the shell tabs' `recording` flags (the tab-bar dot already uses them), with a link while recording; frames from the shell's `frames` (apps per frame and labels). A dot (8 px, `--danger`, `--accent` for recording, `--ok` for no errors, `--text-faint` otherwise) is decoration only (`aria-hidden`); the text carries the meaning.
- D5 Reads: `getApps`, `getComponentTreeV2`, `getRouterSnapshot` (as today) and `getErrorCounts` (existing, one extra call per load). Shell state is read, not pulled. No polling.
- D6 Styles: panel-only `overview-tab.css`, tokens and spacing tokens only; header strip `--bg-toolbar` with `--divider-soft` under it, no card borders, no outer margin.

## Fit with parallel work

- `panel-tab-groups` (Overview | Inspect | Performance | App state | Plugins, separators only, ids and labels unchanged): Overview stays first in its own group; this change links by tab id (`components`, `router`, `store`, `timeline`, `profiler`) and names tabs by their labels, both unchanged there. The two changes touch different files (`overview-tab.*` against `PANEL_TABS` order and `tab-bar`); both wait for `overview-tab` to be archived. Their screenshot refreshes overlap: whichever lands second refreshes `overview.png` once more.
- `di-first-class`: no overlap in files or specs. If DI later wants a top-level fact, the facts list takes a "Services" row linking to the Services tab without layout change; not part of this change.

## Risks

- Errors are only counted while the hook keeps them (as the Components badges). Same source, same numbers.
- The route shown is the router snapshot's current path; with two router apps only the first has one (as today's route count).
