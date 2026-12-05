# UX heuristics review, round 10

Review of the Aurelia panel (`src/panel`), the Elements pane (`src/sidebar`) and the glossary in `design-constraints.md` §10, done on 2026-12-06 on `feat/aurelia-panel`. No code was changed.

Round 10 goal from the user: "more user friendly, don't-make-me-think, no curiosity". A developer who opens the panel for the first time should know what they are looking at, what they can do and what a click will do. They should not need the docs, tooltips or trial and error. Lens: Krug (self-evident, then self-explanatory; omit needless words; one name per thing) and Nielsen (visibility of status, match with the real world, recognition rather than recall, consistency, minimalist design, help users recover from errors).

Rule for every fix: **prefer removing, merging and renaming over adding.** This round adds no new insight features. Where a finding needs new copy, the exact copy is given.

Findings are ranked by user impact. "H" names the Nielsen heuristic.

---

## 1. Property rows hide all their actions, and editing is double-click only (highest)

**Where.** `property-list.html`, `sidebar-app.css` `.row-action { opacity: 0 }` shown only on `.property-row:hover` / `:focus-visible`. Used by Bindables, Properties, Custom attributes, Store state, Services state, Router details, Timeline payloads.

**Problem.** Each row can have up to four actions: Watch (eye icon), Break on change (tag icon), Copy (two squares) and Log (`>_` icon). All are invisible until hover. Editing a value starts only on **double-click** on the value (`dblclick.trigger="beginEdit"`), and nothing says so: the value's `title` is the value itself. The core promise of the sidebar, "Property editing", is undiscoverable. The eye and tag icons do not say "log on change" or "pause on change" (H6 recognition, H4 consistency: Chrome's own "break on" lives in a context menu with words).

**Simplify.**
- Edit on a **single click** on an editable value (DevTools Styles pane does the same). Keep double-click working. Remove nothing else.
- Merge Watch and Break into one row action with words in a small menu, so the row shows at most **two** icons (Copy, More):
  - Row: `Copy` icon (keep), `⋯` "More" icon (new, replaces Watch, Break and Log icons).
  - Menu items: `Edit value`, `Log to console`, `Log changes to console`, `Pause when it changes`, `Copy as JSON`.
- Keep the row actions hidden until hover (density), but show the **More** icon on the selected/focused row always, so keyboard and first-time users see that the row has actions.
- Set `title` on editable values to `Click to edit` instead of repeating the value; the full value stays visible in the expanded view.
- A watched row keeps its visible marker, but as text: `logs changes` / `pauses on change` (the sr-only description today), shown as a small badge instead of a filled icon.

Copy: menu labels above; badge `logs changes`, `pauses on change`; value tooltip `Click to edit`.

## 2. The component header has five icons plus a "…" menu that repeats four of them (high)

**Where.** `inspector-view.html` lines 16-101.

**Problem.** Header row: Reveal (`< >`), Sources (`{ }`), Editor (pencil), Log (`>_`), Services (nested squares, panel only), then `⋯` with Reveal, Scroll into view, Open in Sources, Open in editor, Copy component as JSON, Log to console. In the Elements pane (`compact`) the icons have no text, and `< >` vs `{ }` is a guess. Two routes to the same four actions make users wonder whether they differ (H4, H8). "Scroll into view" and "Copy as JSON" exist only in the menu. The Services icon has no text in either surface.

**Simplify.**
- Header shows **three labelled buttons in both surfaces**: `Elements`, `Sources`, `Editor` (show the text labels in the pane too; it is the primary action row, worth 3 words).
- Move Log, Show in Services, Scroll into view and Copy as JSON into the `⋯` menu, and **remove** Reveal / Open in Sources / Open in editor from the menu. One place per action.
- Rename the menu button tooltip from the long list (`moreActionsTitle`) to `More actions`.
- Menu items in order: `Scroll into view`, `Log to console`, `Copy as JSON`, `Show in Services`.

## 3. "Flash components on update", update counts, Clear counts, Recent updates: four faces of one feature (high)

**Where.** Settings (`Flash components on update`, Alt+U), Components toolbar `Clear counts` / `×0` (only shown while the setting is on), tree badges with counts, inspector section `Recent updates` (always shown, with a "Turn on" when off).

**Problem.** One feature, three names (flash, update highlight, counts) and a `×0` button whose meaning cannot be guessed. A toolbar button that appears and disappears with a setting moves the search field (H4). The always-present "Recent updates" section shows an empty "Turn on …" state on every component for users who never asked for it (H8 noise).

**Simplify.**
- One name: **Track updates**. Settings label `Track updates`, help text `Outlines a component on the page when it re-renders, counts updates in the tree and lists them under Updates.`
- Inspector section: rename `Recent updates` to `Updates`, and **hide it while Track updates is off** (no "Turn on" teaser). On Aurelia 1, hide it too; the Timeline is already the answer.
- Toolbar: drop the short `×0` form; keep `Clear counts` as text and keep the button's place reserved (disabled, not removed) while tracking is off, so the toolbar does not shift. Tooltip when off: `Turn on Track updates in Settings to count updates`.
- Glossary: add `Track updates` / not "flash", "update highlight", "update counts".

## 4. Messaging uses four names for subscribers and two for the feature (high)

**Where.** Panel tab `Messaging`, sub-tab `Subscribers`, Timeline layer `Event bus` / tag `BUS`, Timeline button `Show listeners`, detail `No listeners.`, list label "listeners", `Delivered to`, `Nobody was subscribed.`, tree groups `Channels` / signals, tab tooltip "event aggregator".

**Problem.** Subscriber, listener, delivered-to and "channels and signals" all mean the same thing to a user; Event bus, event aggregator and Messaging name one feature (H2, H4). Users wonder whether "Show listeners" opens something other than Subscribers.

**Simplify.**
- Feature name everywhere: **Messaging** (tab), Timeline layer label `Messages` (tag `MSG`). Tooltips may say "event aggregator" once, in the tab title only.
- Receiver name everywhere: **Subscribers**. `Show listeners` → `Show subscribers`; `No listeners.` → `No subscribers.`; `Delivered to` → `Received by`; `Nobody was subscribed.` → `No subscribers received it.`
- Settings checkbox `Record where actions and messages come from` stays (it already says "messages").

## 5. Clear and Pause are icon-only in three tabs but labelled in two (high)

**Where.** Timeline `⊘ Clear` (text), Profiler `⊘ Clear` (text), Store `⊘` (icon only), Messaging `⊘` and `⏸`/`▶` (icon only), Router History `⊘` (icon only).

**Problem.** Same action, two presentations (H4). The bare `⊘` reads as "blocked" or "disabled" to many users; `⏸` next to it has no context of what is paused.

**Simplify.** Use the Timeline pattern everywhere: icon plus text `Clear`. Messaging pause becomes a text toggle `Pause` / `Resume` (aria-pressed stays). Router history: `Clear history`.
- Also fix the Store clear button's `aria-keyshortcuts="Control+L Control+K"`: Ctrl+K was removed (commit 8306725); make it `Control+L`.

## 6. Shift+click, double-click and Shift+Enter carry real actions nobody can see (high)

**Where.**
- `stack-trace.html`: Shift+click a frame opens it in the editor (title `Open in Sources (Shift+click: open in your editor)`). Used in Timeline, Store "Dispatched from", Messaging "Published from".
- Router: double-click the route tree prefills Navigate (`dblclick.trigger="prefill()"`); Shift+Enter in the tree does the same; Shift+Enter in Navigate runs Test.
- Store log: double-click (and Enter) jumps to the state.
- Timeline: double-click selects the component.
- Messaging subscribers: double-click runs the "primary" action.
- Tree rows: double-click / Alt+Enter "opens" the row, which means a different thing per tree (Reveal in Elements, jump to binding).
- Split panes: double-click the splitter resets.

**Problem.** These are recall-only (H6). A mouse user never finds Open in editor for a stack frame; a Router user never learns that the path can be copied into Navigate.

**Simplify.** Every modifier or double-click action must also be a visible control at the place where it applies; the hidden gesture stays as an accelerator.
- Stack frame: show two link buttons per frame on hover/focus: `Sources` and `Editor`. Tooltip `Open in Sources` / `Open in editor`. Drop the Shift+click instruction from the tooltip.
- Router detail toolbar: add `Use in Navigate` next to `Select in Components` (it already has the space). Remove Shift+Enter from the tree (keep double-click).
- Store: `Jump to state` already exists in the detail toolbar; keep it, nothing to add.
- Timeline: `Select in Components` already exists in the detail (the component link). Rename the link's tooltip from `Select in Components (Alt+Enter)` to `Select in Components`; shortcuts live in the shortcut list.
- Tree "open": the Components tree's double-click equals the header `Elements` button; say so in the row tooltip `Double-click to reveal in Elements`. Other trees: drop the double-click if no visible button does the same.

## 7. The inspector has up to 17 sections; seven are rarely needed and compete with state (high)

**Where.** `inspector-view.html`: Bindables, Properties, Recent updates, Repeat context, Controller, Custom attributes, Errors, Lifecycle hooks, Computed, Reactivity, Dependency injection, Route, Slots, Definition, Template, plugin sections, Evaluate.

**Problem.** Rounds 7-9 added Recent updates, Reactivity (List/Graph), Definition, hook links and DI links. The user opens the inspector to see and change state; the first screen is mostly collapsed headers of framework internals (H8). `Controller` and `Definition` both describe the component's metadata; `Computed` and `Reactivity` both describe getters and what they depend on.

**Simplify.**
- Order: Errors (only when present, at the top, not in the middle), Bindables, Properties, Custom attributes, Repeat context, Route, then a divider, then the rest.
- Merge `Controller` into `Definition` (one section "Definition": name, kind, containerless, shadow, controller state).
- Merge `Computed` into `Reactivity`: the getter list is the List view of Reactivity; the section name is `Computed and dependencies`, List is the default view and Graph is a secondary link `Show as graph`.
- Section `Lifecycle hooks` shows only the implemented hooks; drop the `3/12` count and the greyed-out unimplemented rows (`hook-row off`). Count becomes the number of implemented hooks.
- `Dependency injection` title is fixed (today it flips to `Dependencies` on Aurelia 1). Drop `Available services` from the inspector; the `Show in Services` button is the way there (see 8).
- Template meta tags (`has slots`, `containerless`) move into Definition.

## 8. Three ways to "Show in Services" from one component (medium)

**Where.** Header icon (Alt+S), per-dependency `Show in Services` link, `Show in Services` button at the bottom of the DI section, plus the inline `Available services` list.

**Simplify.** Keep the per-dependency link (it goes to a specific registration) and one `Show in Services` in the `⋯` menu (finding 2). Remove the bottom button and the Available services sub-list. Rename the per-dependency link to the dependency name itself (a link-styled name), tooltip `Show <Name> in Services`, so each row is not a repeated phrase.

## 9. Empty, loading and unsupported states that break the glossary or give no next step (medium)

| Where | Today | Change to |
|---|---|---|
| Messaging tab on Aurelia 1 | `Not supported in this version` / `The Messaging tab supports Aurelia 2.` | Heading `Messaging needs Aurelia 2`, text `This page runs Aurelia 1. The Timeline shows its event aggregator messages.`, button `Show in Timeline` |
| Profiler on Aurelia 1 | button `Open Timeline` | `Show in Timeline` (glossary) |
| Store loading | `Loading store...` | `Loading store…` |
| Messaging loading | `Loading channels and signals...` | `Loading subscribers…` |
| Store | `Time travel unavailable on this page` | `Time travel is off: this store does not keep past states.` |
| Store | `State not kept` | `This store does not keep the state of past actions.` |
| Router | `Select a route in the tree` | `Select a route to see its config, params and hooks.` |
| Router section with no rows | `None` | `No params`, `No query params`, `No data` (per section title) |
| Messaging subscribers | `No listeners.` | `No subscribers.` (finding 4) |
| Reactivity | `No reactive dependencies` | `This component has no getters that depend on observed values.` |
| Inspector live notice | `Changes are checked every 0.5 s because live updates are not available on this page.` | Remove the notice: polling is an implementation detail the user cannot act on. |
| Timeline Aurelia 1 note | `Aurelia 1: only Event bus, Navigation and Errors are recorded.` | `Aurelia 1 records messages, navigations and errors only.` and grey out the other chips (already done) |
| Store error | `Could not read store.` (state-notice with retry-label `store`) | pass retry-label `the store`: `Could not read the store.` |
| Activation pending | `Activation pending for 2.3 s.` | `Still activating (2.3 s).` and `Waiting for <name>.` (keep link). "Activation" is framework jargon in the first word. |

## 10. Settings: three settings whose defaults could remove them, and help text for presets that do not use it (medium)

**Where.** `settings-page.html`.

- **Record where actions and messages come from** (default off). Users only discover it from the "Open Settings" link under an empty "Dispatched from" / "Published from". Keep the setting but make the in-place notice a one-click switch: replace `Open Settings` with button `Record origins` that turns the setting on and says `Recording origins from now on. Dispatch again to see where it came from.` No trip to Settings.
- **Timeline buffer size** (number field, own group). Only reached from the "older events dropped" notice. Keep the field; move it into the General group and remove the `Timeline` fieldset legend (one setting does not need a group).
- **Components tree: three Hide checkboxes**. Keep, but they are the reason for the note `The selected component is hidden by a tree setting.` Add a button to that note: `Show it` (turns the matching Hide off). No new setting.
- **Editor group**: `Placeholders: {path}, {relativePath}, {line}, {column}` shows for every preset; show it only for `Custom URL`. The `Link handling` paragraph (DevTools > Preferences > Extensions) is a different feature; move it to the user guide and remove it from Settings.
- `Show Aurelia in the Performance panel` help text has two instructions; keep only `Adds an Aurelia track to Performance recordings.` and move "Show custom tracks" to the guide, if current Chrome shows custom tracks without that switch (unverified, see Not checked).
- **Keyboard shortcuts table** (32 rows, inside Settings, opened with `?`). Settings and the shortcut list compete on one page. Keep the `?` route but make the shortcut list a separate view of Settings with its own heading `Keyboard shortcuts` and Back; Settings itself ends with the link `Keyboard shortcuts`.

## 11. Toolbar icons in the shell (medium)

**Where.** Panel header: picker (arrow), hover highlight (dashed square), settings (gear). Pane toolbar: picker, search, follow selection (chain link), settings.

**Problem.** Arrow and gear are DevTools-standard. The dashed square ("Highlight on hover") and the chain link ("Follow Elements selection") are not; their state (on/off) is only `aria-pressed` plus a colour change (H1, H6).

**Simplify.**
- Remove the hover-highlight toggle from the panel toolbar. It is on by default, almost nobody turns it off, and Settings already has it (Alt+H stays).
- Pane: keep Follow selection, but it is also in Settings and on by default; remove it from the pane toolbar too. If the user turns it off in Settings, show a one-line strip under the toolbar: `Not following the Elements selection.` button `Follow again`. The off state then explains itself, and the default state has no unexplained icon.
- Result: both toolbars have only picker, search (pane) and settings.

## 12. Two names for one thing elsewhere (medium)

| Concept | Names in use | Keep |
|---|---|---|
| Tree search | panel aria `Search components`, placeholder `Find component`; pane `Find component` | `Find component` (glossary); change aria-label |
| Opening the panel from the pane | `Open in Aurelia panel`, `Switch to the Aurelia tab` | `Open in Aurelia panel`; on fallback, announce `Click the Aurelia tab at the top of DevTools`, keep the link text unchanged |
| Pause on change | `Break on change`, `Pause the debugger when … changes`, `breaks on change` | `Pause when it changes` (finding 1) |
| Clear | `Clear`, `Clear timeline`, `Clear action log`, `Clear messages`, `Clear history`, `Clear errors` | text `Clear`; aria-label names the thing, as today |
| Console reference | header `== $au1 in the Console`, tree hint `== $au1`, Evaluate hint `$au1 is this component` | header text `In the Console: $au1` with tooltip `Type $au1 in the Console to use this component`; tree keeps `$au1` without `==` |
| Store actions | `Dispatch…` (Store toolbar), `Dispatch` (Messaging signals) | fine: same verb, same meaning |
| Store | `Jump to state` button, double-click, Enter | fine (visible button exists) |
| Badge `template` | means template controller | `if`, `repeat`, `with` … use the controller name itself as the badge (`if`, `repeat ×3`), drop the generic `template` word |

## 13. Chips with abbreviations (low)

**Where.** Services chips `App / Fw / Res`, Messaging chip `Framework / Fw`, Timeline chips. At narrow widths the short forms appear.

**Simplify.** Drop the short forms; let the chip row wrap (`toolbar-wrap` is already used in Services and Store). `Fw` and `Res` are not words a first-time user can read.

## 14. Evaluate has two buttons and a hint for one task (low)

**Where.** Evaluate section: input, `Run`, `Log result to console`, hint `For a full object viewer, use …`.

**Simplify.** One button `Run`. Show the result inline as today, and under it a link `Log to console` (only after a result). Remove the hint paragraph; the link is the hint.

## 15. Small things that make users wonder (low)

- Store toolbar `Hide matching` chip next to the filter: invert-filter is rare. Move it into the filter's regex-style toggle group as a second small toggle `!` with label `Invert filter`, or remove it. Recommendation: remove.
- Components toolbar `Pending only` chip is always visible, disabled on Aurelia 1. Show it only while at least one activation is pending, with the count: `Pending (2)`. When none are pending, the empty state `No pending activations…` cannot occur.
- Router `Show full paths` checkbox has its own toolbar row. Make it the default (full paths are what users type into Navigate) and remove the checkbox.
- Router header `url /x` and `title X` with lower-case prefixes read as code. Use `URL` and `Title`, or drop the URL when it equals the path (already done via `showCurrentUrl`).
- Profiler `Awaited` column header explains itself only via tooltip. Rename to `Waiting` and keep the tooltip.
- `Reload and record` in Timeline is fine; but the Store and Messaging "needs reload" notices say `The extension was not active when this page loaded…`. Keep, they already have the `Reload page` button.

---

## What to remove this round (summary)

1. Watch, Break and Log row icons (into a More menu).
2. Duplicate Reveal / Sources / Editor items in the inspector `⋯` menu.
3. Recent updates section while tracking is off; the `×0` short label.
4. `Available services` list and the extra `Show in Services` button in the DI section.
5. Hover-highlight toggle (panel) and Follow-selection toggle (pane) from the toolbars.
6. `Controller` section (into Definition), `Computed` section (into Reactivity), unimplemented hook rows.
7. Live-updates polling notice.
8. Placeholder hint for presets, Link handling paragraph, second Performance help sentence.
9. `Show full paths` checkbox, `Hide matching` chip, short chip labels.

## Glossary additions for design-constraints.md §10

| Use | Not |
|---|---|
| Track updates | Flash components on update, update highlight, update counts |
| Subscribers, Received by | listeners, Delivered to, channels and signals (as a list name) |
| Messaging (tab), Messages (Timeline layer) | Event bus, event aggregator (except in one tooltip) |
| Pause when it changes | Break on change, break |
| Still activating | Activation pending |
| Clear (visible text on every clear button) | an icon-only `⊘` |

## Not checked

- Screen-reader output beyond reading the templates' aria attributes.
- Behaviour at 200px pane width; findings 2 and 11 change what fits and need a look at that width.
- Whether current Chrome shows custom Performance tracks without "Show custom tracks" (finding 10); verify before removing the help sentence.
- `Pending only` chip (finding 15): check that hiding it while nothing is pending does not break the pending e2e tests' flow.
