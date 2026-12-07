# Backlog

Deferred follow-ups from feature triage. Each entry names the feature it came
from and why it was not done in that iteration.

Deferred rounds 2 and 3 have shipped. Round 3 (Store tools, Errors, Reload
and record with the route tester, tree and inspector polish) is described in
roadmap "Next: deferred round 3"; what did not fit is the ordered list
"deferred-round-3: next round" at the end of this file. The
`globalThis.Aurelia.ListenerBinding` lookup listed below is already gone.

## main-world-early-hook

- **Pre-existing `globalThis.Aurelia.ListenerBinding` lookup in
  `src/hook/install.ts`** (8.2 drift checklist). Reason: predates this feature
  and is outside its scope; handle in a hook cleanup change.
- **E2E coverage for paths only unit-tested**: existing global not replaced,
  `au-stopped` marks the app stopped, `aurelia-composed` gives v1, buffer cap
  at 200/37, Redux shim scenarios, the 300ms detecting delay, DI reasons
  `build`/`v1` and the read-error Retry. Reason: all pass in `bun test`; e2e
  needs new fixture variants (v1, stop, Redux) that are a separate piece of
  work.
- **E2E tooling under bun**: `bunx` is not on PATH in some environments
  (`bun x playwright ...` works). Done: the Playwright `webServer` commands
  run `bun run build && bun run preview` (and `bun x vite` for the docs
  screenshots).

## aurelia-panel-shell

- **E2E for real component inspection through `chrome.devtools.inspectedWindow`**.
  The tree-selection e2e tests stub `debugHost.selectComponentByKey`, because
  extension pages in the suite have no DevTools window. Reason: this predates
  the feature, and covering it needs a harness that drives a real DevTools
  window, which is a separate piece of work.
- **Lint the `e2e/` folder**. Done: `bun run lint` runs ESLint on `src` and
  `e2e` (fixtures excluded) at zero warnings.
- **Manual check in real Chrome** (task 10.3). Load `dist` unpacked and
  confirm: the Aurelia panel appears, the sidebar "Open in Aurelia panel" link
  switches panels on Chrome 140+ or shows the fallback, the theme follows
  DevTools, and the hook gets injected when only the panel is opened. Reason:
  needs a person driving a real DevTools window; each check is covered by unit
  or Playwright tests against extension pages.

## controller-component-tree

- **Manual check in real DevTools** (task 7.5). Walk the checklist in
  `docs/team/ux/controller-component-tree.md` §7 once on the fixture app: live
  inspector update on counter `+`, editing `value`, the `if` row toggling, the
  live sidebar inspector, no batches reaching a second tab's DevTools, and the
  sidebar staying live while the panel is hidden. Reason: needs a person
  driving a real DevTools window; each item is covered by unit or Playwright
  tests against extension pages.

## overlay-highlight-and-reveal

- **Route rows use `highlight-source`** (task 6.3). The Router tab is still a
  placeholder, so no rows were wired (Timeline rows are wired by
  `app-timeline-tab`). `router-tab` already specifies
  `highlight-source.bind="componentId"` on its rows; keep it that way and do
  not call the shell's `highlight` directly (design D6).
- **Tree row follows the picker pointer**. While picking, the panel should
  give the tree row under the page pointer the hover background. Reason:
  needs a new page -> UI hover push from the picker; picking itself works.
- **`[hl]` in a narrow panel overflow**. The UX asks for `[hl]` to move
  into an overflow in narrow panel layouts; it stays in the toolbar today.
  Reason: there is no toolbar overflow component yet.
- **Manual DevTools checklist** (task 9.3): `inspect()` jumps in Elements
  and Sources, Alt+P/E/O/H clashes per OS, overlay contrast on white and
  near-black pages, forced colors, light and dark DevTools themes, and a
  shadow-DOM component (UX §6.3). The e2e tests stub `inspect` and only
  check the node or class it receives. Reason: needs a real DevTools window,
  which the e2e harness cannot drive.
- **E2e coverage for custom attribute and template controller rects**. The
  fixture app has no custom attribute and no template-controller tree row,
  so the `(attr)` rect and the TC/synthetic Range rect, and sidebar
  search-option highlighting, are covered by unit tests only. Reason: needs
  fixture additions; behaviour is unit-tested in `tests/hook-overlay.spec.ts`
  and the search specs.
- **E2e coverage for Aurelia v1 overlay and reveal**. The v1 branches
  (`v1Id`, v1 rects and labels) are unit-tested only. Reason: there is no
  v1 fixture app; it is the same fixture work listed under
  main-world-early-hook.
- **Sidebar search misses containerless and shadow-DOM components**. The
  Elements-sidebar search still uses the `hook.getComponentTree()` DOM scan,
  so `plain-note` (containerless) and `shadow-child` (inside a shadow root)
  can't be found, highlighted or picked from it. The panel tree
  (`getComponentTreeV2`) has them. Reason: this predates the feature, and
  highlighting works for every row the search returns. The fix is to move
  the sidebar search onto the controller tree, which is a separate change.
- **Lint `e2e/`**: done, the overlay spec is linted now (see
  aurelia-panel-shell).

## performance-track

- **Manual check in real Chrome** (task 5.2). Load `dist` unpacked, turn on
  "Show Aurelia in the Performance panel" and Chrome's "Show custom tracks",
  record a counter click and a route change on the fixture, and confirm the
  Aurelia group with its Events, Components, Router, Store and Messages
  tracks, nesting of child activations under their parents, the palette
  colours (`primary`, `primary-dark`, `primary-light`, `secondary`,
  `tertiary`, `tertiary-light`, `error`) and the properties in the Summary
  pane. Record the Chrome version and any colour that fell back to the
  default. Reason: custom tracks render only inside a Performance recording,
  which Playwright cannot read; the e2e suites assert the measures themselves.
- **Manual check: "Reload and record"** (spec: Spans before the hook are
  lost). With the setting on, start a "Reload and record" on the fixture and
  confirm the first app activation has no Components entry while a later
  counter click shows `click → increment()` on Events. Reason: the e2e-cdp
  suite asserts the missing `app activate` measure, but only a real recording
  shows what the user sees in the Aurelia group.
- **Early activation on "Reload and record"** (design Open Questions). The
  first app activation runs before the hook is evaluated and has no entry.
  Reason: capturing it needs the prehook to patch the framework; team lead's
  call. Real DevTools confirmed it: an observer added before reload sees no
  `app activate` entry. Documented in the spec and user guide as a known limit.
- **Settings row order after update-highlighting.** The delta was reworded
  at archive time to the shipped order (Follow, Highlight, Show Aurelia,
  Theme). When update-highlighting lands, its devtools-settings delta must
  keep "Show Aurelia in the Performance panel" as the last checkbox and add
  "Flash components on update" to the shared `.setting-hint` scenario.
  Reason: the main spec only describes rows that ship.
- **No Aurelia 1 e2e fixture.** v1 navigation-only emission, the "Needs
  Chrome 128" disabled state, error revert, sidebar/panel storage sync and
  child-span nesting are covered only by unit tests. Reason: a v1 fixture app
  is a cross-cutting change shared by every tab, not this feature's scope; the
  unit tests encode the requirements.

## app-timeline-tab

- **Manual check in real Chrome DevTools** (task 9.3). On the fixture, confirm:
  Ctrl+E and Ctrl+L inside the Timeline tab are not taken by DevTools, row
  hover highlights `counter` on the page, the component link selects it in
  Components, and closing and reopening the panel while recording catches up
  the missed rows. Reason: needs a person driving a real DevTools window; the
  e2e suite covers the same paths against extension pages.

## router-tab

- **Manual check in real Chrome DevTools** (task 8.3). Load `dist` unpacked,
  open the fixture and the Aurelia panel's Router tab, navigate in the page
  and through the "Navigate to path" input, and confirm the Timeline
  Navigation layer shows `navigation-*` rows. Reason: needs a person driving
  a real DevTools window; the e2e suite covers the same paths through the
  panel bridge.

## services-tab

- **Manual check in real Chrome DevTools** (task 6.3). Load `dist` unpacked,
  open the fixture and the Aurelia panel's Services tab, log in, edit
  `AuthService.loggedIn` in the State section, and use "Show container" from
  the Components tab. Reason: needs a person driving a real DevTools window;
  the e2e suite covers the same paths through the panel bridge.
- **Container popover below 400px** (task 5.5). The narrow layout shortens the
  chips to Fw/Res and hides the origin column, but the container popover
  button is not built. Reason: the list stays usable at 380px without it.
- **Tree counts with a text filter** (task 5.5). Only the selected container's
  tree count reflects the text filter (`shortcut:` in `services-tab.ts`).
  Reason: counting every container needs a registration pull per container.

## state-store-tab

- **Manual check in real Chrome DevTools** (task 6.3). Load `dist` unpacked,
  open the fixture and the Aurelia panel's Store tab, dispatch, jump and
  reset, then repeat with the Redux DevTools extension installed and confirm
  it still shows the app's actions. Reason: needs a person driving a real
  DevTools window; coexistence with a fake `__REDUX_DEVTOOLS_EXTENSION__` is
  covered by unit tests.
- **Remember the selected store per origin** (UX §3.1,
  `au-devtools.store.selected` in `localStorage`). Reason: the openspec spec
  does not require it and the default-store fallback covers the common case of
  a single store.

## console-references

- **Manual checks in real Chrome** (tasks 7.2). Reason: they need a human in
  a real Chrome window; the automatable paths are covered by
  `e2e/tests/console-references-devtools.spec.ts`. Check:
  - Alt+L triggers no Chrome or DevTools action on Windows/Linux; on macOS
    Option+L still types `¬` in the property editor and the Evaluate input.
  - Console "Store as global variable" works on a logged object.
  - The 200px Elements sidebar `⋯` menu has "Log to console".
  - The `== $auN` hint is readable in both light and dark themes.
  - Services State and Store state rows log live values.

## property-watch-and-break

- **Manual checks in real Chrome** (task 6.1, checklist in `docs/user-guide.md`
  "Watch and Break on change"). Reason: they need a human in a real Chrome
  window; the automatable paths are covered by
  `e2e/tests/property-watch-devtools.spec.ts`. Check:
  - Break on `counter.value`, click +, press Shift+F11: the paused frame is the
    fixture code that assigned `value`.
  - W and B toggle on AZERTY and QWERTZ layouts (the printed letter counts).
  - A screen reader reads "watched, breaks on change" for a row with both on.
  - Forced colours: active toggles use ButtonText, inactive ones GrayText, and
    filled and outline shapes stay distinguishable.
  - Light and dark themes: the active toggle colour (`--accent`) is readable on
    a plain and on a selected row.

## update-highlighting

- **Manual checks in real Chrome** (task 7.4, checklist in
  `docs/team/ux/update-highlighting.md` §7). Load `dist` unpacked, turn on
  "Flash components on update" and click counter `+` on the fixture:
  - With OS reduced motion on, the box shows for 600 ms without fading.
  - With forced colours (Windows High Contrast), the box uses the system
    Highlight colour.
  - With the tree pane under 320 px, rows keep `×N` while kind badges hide,
    and `Clear counts` collapses to `×0`.
  - With the hover box and a flash on the same component, the 1px filled
    hover box and the 2px unfilled flash look distinct.

  Reason: these are visual checks of OS modes and rendering that the e2e
  suites do not assert. "Hidden panel keeps flashing" is automated in
  `e2e/tests/update-highlighting-devtools.spec.ts` (Console panel shown, and
  after a reload).

## router-route-details

- **Lazy "not loaded" states are unit-only.** `@aurelia/router` rc.2 resolves
  the fixture's lazy `reports` factory while it configures routes, so the
  scenarios "Lazy route before and after loading" (`not loaded`), "Hooks: Lazy
  not loaded" and "Disabled for a lazy route that has not loaded" cannot be
  reached in e2e. Add an e2e case when the router defers lazy factories (or a
  fixture route can stay unloaded without a custom router build).
  Reason: blocked by router behaviour, already noted in the change's tasks.md;
  fake-host unit tests cover the rendering.
- **Full path e2e uses an injected nested child.** The fixture has no nested
  child routes, so `e2e/tests/router-tab.spec.ts` adds one to the snapshot.
  Add a real nested route to `e2e/fixtures/aurelia-app` together with updating
  the sibling lists that `router-hook.spec` and the component-tree specs assert.
  Reason: the fixture change ripples into unrelated specs; the joined-label
  rendering is covered.
- **Manual checks in real Chrome (QA, task 8.3).** Not run yet; record the
  outcomes in `docs/team/ux/router-route-details.md`:
  - Open in Sources on the `AuditHooks (lifecycle)` row opens the class method;
  - Alt+F opens the Chrome menu;
  - Ctrl+Shift+F opens DevTools search;
  - F3 and Ctrl+G behave as in Chrome;
  - Alt+O on the Router tab does not open the Components selection.

  Reason: these depend on Chrome's own menu, search and Sources panel, which
  the e2e suites do not assert; `preventDefault` is not called for these keys
  (unit tested) and the switch to Sources is covered over CDP.
- ~~**Open in Sources does not check the file or line.**~~ Done (deferred
  round 2): `expectAppSource` in `e2e/helpers/devtools-cdp.ts` asserts that
  the Router tab's Open in Sources lands on `user-detail.ts` and the
  Components inspector's on `user-card.ts`. The lifecycle-method line and the
  Alt+O route are still only checked for the switch to Sources.

## reactivity-graph

- **Manual checks in real Chrome (QA, task 8.2).** Not run yet; record the
  outcomes in `docs/team/ux/reactivity-graph.md`. Load `dist` unpacked and
  select `user-card` on the fixture:
  - In the Elements sidebar pane at its real narrow widths (below 320 px),
    rows show compact `reads·used by` counts, labels ellipsize with the full
    `title`, and the section does not scroll sideways.
  - A screen reader reads the badges with their spoken words (`get`,
    "1 reads", "2 used by") and announces "Showing binding in Template" or
    "Binding is no longer in the template" after an open.
  - Alt+Enter in the Reactivity tree, the Components tree and the Elements
    sidebar does not trigger a Chrome or DevTools action.
  - After a getter's branch changes which properties it reads (the fixture has
    no such getter; use an app with e.g. `get label() { return this.a ? this.b
    : this.c }` and toggle `a`), the section refreshes and the getter's `reads`
    and the keys' `used by` follow the new branch.

  Reason: screen-reader output, Chrome's own shortcuts outside the panel and
  the real sidebar pane width are not asserted by the e2e suites; Alt+Enter
  inside the Aurelia panel is covered over CDP in
  `e2e/tests/reactivity-devtools.spec.ts`.
- **SVG dependency graph (step 2).** Draw the `getReactivity` data as a
  hand-rolled SVG graph in its own change.
  Reason: out of scope for the tree-based first step.

## message-bus-tab

- **Manual check: Open in Sources shows the subscriber's line.** In real
  Chrome, select `counter:changed` on the fixture, pick the page subscriber
  and press Open (and Alt+O); Sources must show the subscriber's own source
  line, not only switch panels.
  Reason: the CDP tests can only assert that DevTools switched to Sources;
  the revealed line is not observable from the test.
- **Manual check: muted rows and arrow subscribers.** In real Chrome, open
  the Messaging tab on the fixture with DevTools in light and then dark
  theme; disposed (muted) rows must stay readable. Open in Sources on an
  arrow-function subscriber must land on the arrow itself.
  Reason: contrast and the revealed source line need a human eye; the e2e
  suite only asserts the switch to Sources.
- **PO review of recorded defaults.** Confirm or flip the defaults the
  change recorded: framework chip shown, growth badge kept, "Root container
  only" title.
  Reason: product decisions, not implementation work.

## cross-cutting

- **Loose expanded-value typing.** `Property.expandedValue` and
  `getExpandedValue()` are typed as `IControllerInfo` but only ever carry
  `properties`. Done: both use `ExpandedValue` (`properties`, plus the Store
  tab's optional path `key`).
- **Stale `devtools-background.html` entry** in `manifest.json`
  `web_accessible_resources` (inherited from upstream). Done: entry removed.
- **Flaky v1 leak check under full-suite load.** In the round 19
  round-18-leftovers full run (529 passed, 1 failed),
  `leak-check-devtools.spec.ts` "reports no leak for a route round trip on
  Aurelia 1" read "3 removed components are still in memory"; the spec
  alone passed 3 of 3 runs right after. Likely garbage collection timing;
  watch whether it repeats. Round 20 `round-19-leftovers` (a): reproduced
  in 7 of about 350 runs (`--repeat-each` 10 to 50, 4 to 6 workers, once
  with the CPU slowed 4x). Cause: garbage collection timing, not a holder. On a
  failing run the extension's own weak references still found the
  components 1 s later, and a CDP `HeapProfiler.collectGarbage` then freed
  all of them; no retaining path. Tried and measured, none removed it, so
  none was kept: `queryObjects` per round (a page probe shows it does not
  free weak-reference targets at all), a 100 ms pause between rounds
  (4/550), small arrays that reach the old generation (33/150 alone,
  2/200 and 2/150 together with the current arrays), a growing ballast kept for the whole check (1/150). A full collection
  on demand needs `chrome.debugger`, which the extension does not ask
  for. Known limit: the Check can rarely report a freshly removed
  component as still in memory; the test stays without retry. Candidate:
  run Check again on a false-looking result in the guide ("Check again"),
  or note the limit in the user guide.

## feedback-round-3

Deferred from [feedback-round-3.md](feedback-round-3.md).

- **Regex toggle on filter fields** (F2). Done: `.*` toggle in the Timeline,
  Messaging and Services filters, remembered per tab.
- **Switch DevTools to the Console after Log to console** (F3). Done: the
  Console drawer opens after a log (`2232962`).
- **In-app redirect marker on navigation-end rows** (F4 remainder). Scheduled:
  deferred round 2, group 2.
- **Containerless components in the Aurelia 1 tree** (F15). Scheduled:
  deferred round 2, group 3.
- **`aurelia-store` (store-v1) in the Store tab** (F15). Done: state, action
  log and time travel on Aurelia 1 (`7aeb5c8`).
- **Minified names in the inspector's Available services**. Scheduled:
  deferred round 2, group 2.
- **Owning component of a message subscription** (F6). Reason: no runtime link
  from a callback to a component; the subscribe site (file:line) is shown.
- **Manual check: live theme switch** (F10). OS dark, DevTools forced Light
  with the panel open: panel and Elements pane turn light without reopening.
  Reason: needs a person in real DevTools if the CDP harness cannot change the
  DevTools theme.

## deferred-round-3: next round

Round 6 (roadmap "Next: round 6", decided 2026-12-04) pulls #30, #34, #35,
#36, #33 and #31 forward, in that build order, as the OpenSpec changes
`tree-virtualisation`, `profiler-tab`, `reactivity-graph-svg`,
`plugin-api-v2`, `open-in-editor` and `iframe-apps`. The rest of the list is
unchanged.

Ordered by user value per effort; take from the top when round 3 is done.
Ideas and sources: [competitive-research.md](competitive-research.md).
Round 3 groups are in roadmap "Next: deferred round 3". None of these needs a
new extension dependency or the `chrome.debugger` permission.

1. **Pending activations.** Mark controllers whose `activate` has not settled
   as `pending 2.3s` in the tree, with a "Pending" filter chip, and show the
   current branch of `promise` template controllers. Aurelia 2 first; v1 only
   router activation. High, M.
   Planned for round 9 (2026-12-05) as item 2 `pending-activations` (Aurelia 2; v1 router activation left).
2. **Recent updates (why did this update).** Behind "Flash components on
   update", keep the last 20 updates per owner (time, binding kind, target,
   expression; no values) and show them as an inspector section and in the
   `×N` tooltip. Aurelia 2. High, S-M.
   Planned for round 9 (2026-12-05) as item 1 `recent-updates`.
3. **Dispatched from / Published from.** Opt-in setting to capture a stack in
   the store dispatch tap and the `publish` patch, shown as a file:line link
   with Open in Sources. High, S.
   Planned for round 9 (2026-12-05) as item 4 `action-origins` (setting off by default).
4. **Watched changes in the Timeline.** Watch also emits a `STATE` Timeline
   row (`component.prop`, old → new preview); never creates observers. Med, S.
5. **Hover an element-valued property** to draw the overlay, plus Reveal in
   Elements on the row. Med, S.
6. **Force template-controller branches.** Show pending / resolved / rejected
   on a `promise` row, Toggle on `if`, case picker on `switch`, with Restore.
   Med, S-M.
7. **Open in Sources for getters, methods and `@watch` callbacks.** Med, S.
8. **Scope chain section**: binding context, override context and parent
   scopes, and which scope wins for a name. Med, S-M.
   Planned for round 21 (2026-12-07) as item 1 `scope-chain` (also fixes Repeat context on Aurelia 1 and 2).
9. **Deep editing**: nested keys, array items, add and delete, through the
   parent object and array methods; also edit a leaf in the Store state as a
   jump. Med-high, M.
   Nested paths done in round 14 (`deep-editing`), Store leaves in round 15. Round 21 item 3 `editing-gaps` (2026-12-07): null/undefined rows, non-finite numbers, invalid-input messages, custom attribute bindables. Map/Set entries and setters in Computed stay candidates (`explore-round-21.md` §6).
10. **Select from the Console**: `inspectAurelia(elementOrViewModel)`; bare
    `$au` stays unused. Med, S.
    Planned for round 9 (2026-12-05) in item 3 `console-interop`.
11. **Watch nested paths and getters** (round-2 later item). Getters only
    when a computed observer already exists. Med, M.
12. **`services-resolution-path`** (round-2 later item): which container
    answers a key and why, never calling `container.get`. Med, S-M.
13. **Live Map and Set updates** (round-2 later item), only through existing
    collection observers. Low-med, M.
14. **Navigation waterfall** from timings the taps already record. Med, M.
15. **Show inactive controllers** (cached `if`, `au-compose`, router reuse)
    as muted rows behind a toggle. Med, S-M.
16. **Statistics and leak snapshot**: counts per kind, snapshot and compare.
    Med, M.
17. **Keep the Store log across reloads** below a "page reload" divider. Med,
    S-M.
18. **Pin** a Store state path, or property names per definition. Med, S-M.
19. **Overview page**: versions, counts, detected plugins, Not supported
    cases in one place (extends round 3 `about-menu`). Med, S-M.
    Closed 2026-12-07 (round 21 exploration, `explore-round-21.md` §4): covered by the Settings footer, the header, Memory and each tab's empty state; framework versions are not readable at runtime.
20. **Resources view**: registered elements, attributes, converters and
    behaviours with instance counts. Low-med, M.
    Explored for round 21 (`explore-round-21.md` §5); planned as roadmap "Draft: round 22" items 2-3.
21. **Compiled template view.** Low-med, S.
22. **Timeline duration threshold** (`≥ N ms`). Low-med, S.
23. **`/` focuses the current Find or Filter field** (check de-DE, Shift+7).
    Low, S.
24. **Command palette.** Needs the key decision (roadmap round 3, ASK USER).
    Med, M.
25. **Declared in (owner view)** for projected, composed and routed content;
    spike first. Med, M.
26. **`@lifecycleHooks` classes per component**, without resolving. Med-low,
    S.
27. **Copy action as test** from a Store row. Med-low, S.
28. **Name-regex rules for the tree**, on top of round 3's kind toggles. Med,
    S.
29. **In-page locator** on a held modifier key, off by default. Med, S-M.
30. **Tree virtualisation** (round-2 later item); measure with a
    1000-component fixture first. Med, M. Done in round 6 (`openspec/changes/tree-virtualisation`).
    Left: a ResizeObserver on a row so a font-size change re-measures before the next scroll;
    virtualising the Timeline, Store log and Messaging log.
31. **`iframe-apps`** (round-2 later item). Med, M. Done in round 6
    (`openspec/changes/iframe-apps`): Frame select in the panel, the Elements
    pane follows the selection into iframes, same-origin and cross-origin.
    Left: a cross-origin iframe whose URL changed before discovery is listed as
    "(cannot inspect)" (the content script could report each frame's current
    URL); telling apart two iframes with the same URL; `about:blank` and
    `srcdoc` frames; Open in Aurelia panel from the pane when the panel is on
    another frame; a merged multi-frame tree.
32. **Child-container event aggregators** (round-2 later item). Low-med, M.
33. **Open in editor** (`source-navigation` phase 2). Med, M-L. Done in round 6
    (`openspec/changes/open-in-editor`). Left: the `SourceMap:` header, index
    maps, inline scripts, opening HTML views, a keyboard shortcut, and checking
    in a headed Chrome that `vscode://` reaches the OS from the panel.
34. **`profiler-tab`**, including flame graph, ranked chart and commit views.
    Med, L. Done in round 6 (`openspec/changes/profiler-tab`): frames, flame graph
    and ranked chart. Left: export/import and comparing profiles, recording
    from page start (on top of Reload and record), per-binding detail, a
    recording dot on the tab label, re-layout on panel resize (the 1 px merge
    uses the width measured at Stop), and update time that falls inside the
    component's own activate counted in both self and update time.
35. **SVG reactivity graph** (`reactivity-graph` step 2). Med, L. Done in round 6
    (`openspec/changes/reactivity-graph-svg`). Left: zoom and pan, a graph across
    components, edge crossing reduction beyond one barycenter pass each way.
36. **Plugin API v2**, then i18n, validation and dialog sections. Med, L. Done in round 6
    (`openspec/changes/plugin-api-v2`). Left: show row hints, plugin Timeline
    layers, an npm helper package, editing plugin values, i18n missing-key
    tracking, closing dialogs from the panel, v1 `aurelia-i18n` /
    `aurelia-validation` / `aurelia-dialog` built-ins, a hook-ready event to
    replace the panel's five retries for the plugin list, and refreshing an
    expanded plugin section on property pushes (today: on selection, Retry and
    after an action).

## round-7

Requested by the user on 2026-12-04 for the round after round 6.

1. **Open in Sources and Open in editor for lifecycle hooks.** Each implemented
   row in the inspector's Lifecycle hooks section gets both actions, like the
   component header: Open in Sources reveals the hook function
   (`inspect(prototype[hook])`, own or inherited), Open in editor resolves it
   through the existing source-map lookup and editor preset. Aurelia 1 and 2;
   a hook that is not implemented has no actions. Bindings stay out of scope
   (template expressions have no reliable source location).
   Done 2026-12-05 as round 7 item 3 `lifecycle-hook-navigation`, with the header's
   own Open in editor icon and Alt+Shift+O.

2. **Settings as a separate page.** Today the gear button in the header opens
   `settings-popover`, a dropdown dialog over the current view (not a tab), in
   both the Aurelia panel and the Elements sidebar pane. The same gear button
   instead swaps the whole content area below the header for a full-height
   Settings page with the same groups and fields; the tab bar and the current
   tab's state stay as they were underneath.
   Acceptance:
   - The gear opens the Settings page in the panel and in the sidebar pane;
     "Change buffer size" in the Timeline opens it focused on the buffer
     field, as today.
   - Settings never appears in the tab list and is not a tab; arrow keys in
     the tab bar skip it.
   - A Back button at the top of the page, Escape, and the gear again return
     to the tab (and selection, scroll and expanded rows) that was open before.
   - Focus moves to the page heading on open and back to the gear on close;
     the gear keeps `aria-expanded`, the page is a labelled `region` (no longer
     `role="dialog"`), and the announcer says "Settings" / the tab name.
   - Every change still applies at once through `onSettingChange`; existing
     setting keys, `localStorage` pref keys and defaults are unchanged, so
     saved settings survive the update.
   - Narrow sidebar and wide panel both lay out via container queries; light
     and dark themes; zero lint warnings; unit tests and the e2e settings
     specs updated.
   Open question, recommendation included: in-surface page vs a Chrome
   `options_page`. Recommend the in-surface page: an options page is another
   document with its own `localStorage` view of the extension origin but no
   live link to the shell, so Follow selection, Update highlighting and the
   Performance track (which call into the inspected page) would need new
   messaging, and it would take the user out of DevTools. The in-surface page
   needs no new permissions, no manifest change and no new dependencies.
   Done 2026-12-05 as round 7 item 4 `settings-page`, with a Keyboard shortcuts section
   built from `src/shared/shortcuts.ts` and the `?` key. The panel's tabs stay laid out
   under the page (`visibility: hidden`), so virtual lists keep their scroll position.
   Router and Store refresh on page events whether or not their tab is shown (unchanged);
   only the polling tabs (Services, Messaging, Plugins, Profiler) pause under the page.

Planned 2026-12-05 in roadmap "Next: round 7": #1 is item 3 `lifecycle-hook-navigation`
(built on item 1 `workspace-first-sources`, which makes every Open in Sources prefer the
workspace file, then the source-mapped file, then the bundle); #2 is item 4 `settings-page`,
which also gains a Keyboard shortcuts section and the `?` key. The other round 7 items are
`workspace-first-sources`, `workspace-editor-root`, `cross-panel-links` and `plain-words`.

## round-8 candidates

Left out of round 7 on 2026-12-05 (sources: `ux-audit-round-7.md` finding numbers in
brackets, `workspaces-interop.md` §8). Each is a candidate, not a commitment.

1. **Open DevTools source links in the editor** (`chrome.devtools.panels.setOpenResourceHandler`).
   Opt-in in DevTools Settings > Extensions > Link handling; Console stack traces and
   Network initiators then open in the configured editor. No permission. S, after round 7
   items 1 and 2. Check first whether the handler receives a column.
   Planned for round 8 (2026-12-05) as item 1 `devtools-link-handler`; it does (1-based, undocumented).
   Built 2026-12-05. Still open: a manual check in headed Chrome that a VS Code or Zed link
   from the handler (`chrome.tabs.update` on the inspected tab) shows Chrome's "Open …?"
   dialog and launches the editor (spike 1.1 could only run headless). Also open: the
   panel's own Open in editor still uses `window.open` for custom schemes, which in the
   spike left an empty tab; consider the same `tabs.update` path there.
2. **Pick one of several matching files** [3]. "Several files are named user-card. Pick
   one:" with one button per file instead of a list in the message. Needs a small shared
   chooser that works in every tab. S-M.
   Planned for round 9 (2026-12-05) in item 5 `navigation-recovery` (buttons in the inspector notice, no shared popover).
3. **Element gone: Select parent** [3]. Reveal and Scroll failures offer "Select parent",
   as the Components tab does. S.
   Planned for round 9 (2026-12-05) in item 5 `navigation-recovery`.
   Built in round 9. Left open: on Aurelia 1 the Elements pane cannot find the parent (v1 controllers keep no parent; the panel uses its tree), so it shows the "parent is no longer on the page" text.
4. **More cross-panel links** [4]: container owners to Components ("Select owner"), the
   inspector's Route to the Router ("Show in Router"), Slots to Elements ("Reveal in
   Elements"), the Timeline DOM event target to Elements (needs the hook to keep a weak
   element reference per row), Timeline navigation rows to the Router, the Services class
   to Sources and the editor, Store actions to the Timeline moment. M.
   Planned for round 8 (2026-12-05), split in two: item 2 `inspector-links` (owners, Route,
   Slots, Services class) and item 3 `timeline-store-links` (event target, navigation rows, Store).
   Item 2 built 2026-12-05. It also made the Route and Slots sections show on real Aurelia 2
   apps (Route from the router tree, `au-slot` from the controller tree). Still open:
   Aurelia 1's Route section shows only when a view-model keeps `routeConfig`, and the v1
   router snapshot has no `componentId`, so Show in Router on Aurelia 1 always falls back
   to the current route; an `au-slot` showing its fallback content counts as projected.
5. **Header text labels and menu tidy-up** [7]. Text labels "Elements", "Sources", "Editor"
   beside the inspector header icons when the panel is wide (container query); Copy as JSON
   moves into the `⋯` menu. S.
   Built in round 9 (`readable-labels`).
6. **Toolbar order and Refresh consistency** [11]. One order in every tab (primary action,
   Clear, filter + regex, chips, spacer, count, Refresh), the same Refresh icon and title
   "Reload <things> from the page", Router and Store get Refresh, Services detail section
   headers become collapsible buttons. M, then a screenshot pass.
   Planned for round 8 (2026-12-05): item 4 `toolbar-consistency`, after round 7 `plain-words`.
7. **Evaluate: Log result to console** [12]. Button "Log result to console" and the hint
   "For a full object viewer, use the Console: $au0 is this component.". S.
   Planned for round 9 (2026-12-05) in item 3 `console-interop`.
8. **Aurelia pane in Sources** [13]. `chrome.devtools.panels.sources.createSidebarPane`
   showing the last selected component in compact mode, empty state "Shows the component
   last selected in the Aurelia panel or the Elements pane.". Spike first: do
   `inspectedWindow.eval` reads work while the debugger is paused? M.
   Deferred by the user on 2026-12-05: needs research first (spike: inspectedWindow.eval while paused). Not before round 10.
9. **Open template** (`workspaces-interop.md` §5). Templates are inlined strings without
   map entries; an "Open template" action would use the project root plus the naming
   convention (`user-card.html`). S-M.
10. **Elements pane frame link** [10]. When the page has iframes, the pane's not-found
    notice links to the panel's Frame select. S.
    Planned for round 9 (2026-12-05) in item 5 `navigation-recovery`.
11. **Tree badges in words** [8]. `tc` and `attr` badges get readable labels or a legend. S.
    Built in round 9 (`readable-labels`; words with titles, no legend).
12. **Version label** [6]. The panel header shows "Aurelia" before the version is known;
    show the version or nothing, as the pane does. S.
    Built in round 9 (`readable-labels`).
13. **Remove the Store's Ctrl+K alias** (after one release of round 7 `plain-words`). S.
    Built in round 9 (`readable-labels`).
14. **Plain words for the remaining "Not supported in this version" notices** (left over from
    round 7 `plain-words`): the Router tab for `@aurelia/router-direct` and the Messaging tab
    when an older hook answers `unsupported`. Say what is missing and offer a next step,
    as the Profiler's Aurelia 1 notice does. S.

Checked and not planned (need `chrome.debugger` or a new permission): Network links for
lazy route chunks, Console filtering, an Elements context menu entry.

## round-11 candidates

Left out of round 10 on 2026-12-06 (sources: `ux-walkthrough-round-10.md` W<n>, `ux-heuristics-round-10.md` H<n>). Round 10 took the six changes in roadmap "Next: round 10". Each is a candidate, not a commitment. Insight features stay in their own lists above; the Profiler rethink (`profiler-rethink.md`) is already proposed for round 11.

1. **Merge inspector sections** [H7]. Controller into Definition (one "Definition" with name, kind, containerless, shadow, controller state, template tags); Computed into Reactivity as "Computed and dependencies", List by default, "Show as graph" link. Round 10 puts them under "Internals", so the noise is gone; the merge is a code change with snapshot churn. M.
2. **Record origins in place** [H10]. Replace "Open Settings" under an empty "Dispatched from" / "Published from" with a button "Record origins" that turns the setting on and says "Recording origins from now on. Dispatch again to see where it came from.". S.
3. **"Show it" for a selection hidden by a tree setting** [H10]. Button on "The selected component is hidden by a tree setting." that turns the matching Hide off. S.
4. **Hide tabs a page cannot use** [W4 follow-up]. Hide Store when no store is found and Router when no router is registered, as round 10 does for Profiler on Aurelia 1 and Plugins. Needs a user decision: tabs that come and go may surprise. S-M.
5. **Remaining double-click meanings** [H6]. Tree rows: double-click "opens" something different per tree (Reveal, jump to binding); Messaging subscribers' primary action. Give each a visible button or drop the gesture. S-M.
6. **Dependency rows link by name** [H8]. The per-dependency "Show in Services" becomes the dependency name as a link (title "Show <Name> in Services"). S.
7. **Performance help sentence** [H10]. Keep only "Adds an Aurelia track to Performance recordings." once checked that current Chrome shows custom tracks without its "Show custom tracks" switch. S, check first.
8. **Messaging `unsupported` notice** (round-8 candidate 14, H9). Say what is missing and offer a next step instead of "Not supported in this version". S.
9. **Walkthrough gaps** [W "Not covered"]. Walk the popup, Store and Messaging with real traffic, the Plugins tab with the `?plugins` fixture, a real mouse selection in Elements; screen-reader pass; 200 px pane after round 10. S each, may produce findings.
10. **Activation wording beyond the tree** [H9]. Round 10 renames the tree badge and inspector line to "activating"/"Still activating"; check the Timeline and Profiler for the remaining "pending" wording outside promise badges. S.

## round-12 candidates

Left out of round 11 on 2026-12-06 (sources: `profiler-rethink.md` §7 and §9, spikes in `architecture.md` §17.6). The user put the Aurelia 1 parts in round 12. Each is a candidate, not a commitment.

1. **Aurelia 1 waterfall** [rethink §7]. v1 view-model hooks `bind`, `attached`, `detached`, `unbind` and router hooks `canActivate`, `activate`, `canDeactivate`, `deactivate` on view-model prototypes, with the round 11 wrap-and-restore helper; the Profiler tab then shows on Aurelia 1. L.
   Done 2026-12-06 as round 13 item 4 `aurelia1-profiler`.
2. **Aurelia 1 requests** [rethink §7]. The round 11 request wrappers are framework-agnostic; they need v1 owners (item 1) to say who started a request, and `aurelia-fetch-client`'s `HttpClient.prototype.fetch`. M, after 1.
   Done 2026-12-06 with round 13 item 4 through the global `fetch`/XHR wrappers; `aurelia-fetch-client` capturing `fetch` early was not checked (the v1 fixture uses plain `fetch`).
3. **Aurelia 1 component counts and leak check** [rethink §7]. Views, bindings and `EventAggregator` subscriptions from v1 controllers; `WeakRef` tracking on v1 `detached`/`unbind`. M-L.
   Done 2026-12-06 as round 13 item 5 `aurelia1-memory-and-leaks`.
4. **Request, hook and router-hook spans in the Performance track** [rethink §9]. Chrome's Performance panel gets the waterfall's types as extra tracks. M.
5. **Export, import and compare profiles** [rethink §9, backlog 34 leftovers]. Save a `ProfileSnapshotV3` as JSON, load it, and show two activities side by side. M.
   Save and Load done 2026-12-06 as round 13 item 6 `profile-export-import`; compare is round-14 item 1.
6. **Fetch body time** [rethink §9]. Wrap `Response.prototype.json/text` while recording so a request row ends when the data was read, not when the headers arrived. S-M.
7. **Attribution across `await`** [rethink §4.1, §9]. Adopt `AsyncContext` when it ships (Stage 2 on 2026-06-16); until then `setTimeout` / `queueMicrotask` owner propagation only if users ask. M, blocked.
8. **Long Animation Frames correlation** [rethink §9]. `long-animation-frame` entries with script attribution to explain jank inside an activity. M.
9. **Drag-to-zoom and re-layout on resize** [rethink §3.5, §9]. Zoom by dragging on the ruler; redraw the waterfall when the panel is resized. S-M.
10. **Page memory on isolated test page** [spike gap]. Round 11 shows "Page memory" only when `crossOriginIsolated`; the e2e fixtures are not isolated, so the measured path is unit-tested only. Add a COOP/COEP fixture route and an e2e. S.
11. **Leak check retainer hints** [rethink §2 non-goal]. When "No reason found", offer a one-click heap snapshot hint (Chrome's Memory panel) with the component name to search for. S, needs a user decision.
12. **Router hooks in the inspector's lifecycle list** [profiler-activities]. `getLifecycleHookSource` accepts `canLoad`, `loading`, `loaded`, `canUnload` and `unloading` since round 11 (`profiler-activities`), but the inspector's Lifecycle hooks section still lists only the lifecycle hooks; router hooks open from the Router tab. Listing them in the inspector is a small UI change. S.

## round-13 candidates

Left out of round 12 on 2026-12-06 (sources: user feedback after round 11, `architecture.md` §18). Each is a candidate, not a commitment. The round-12 candidates above (Aurelia 1 waterfall, requests, counts and leak check; Performance track types; export/import; fetch body time; `AsyncContext`; Long Animation Frames; drag-to-zoom; isolated page memory; retainer hints; router hooks in the lifecycle list) and the round-11 candidates are still open.

1. **JetBrains Toolbox preset** [§18.2]. `jetbrains://<tool>/navigate/reference?project=<name>&path=<relative>:<line>` as a second JetBrains way that needs no "Allow unsigned requests"; needs Toolbox and the project name (a new Settings field). S-M, user decision.
2. **Pick the JetBrains IDE by port** [§18.2]. When several IDEs answer on 63342-63352, a choice in Settings ("WebStorm on 63342", "RustRover on 63343") instead of editing the URL. S.
3. **E2E on Chrome ≥ 158** [§18.1, §18.8]. When Playwright's Chrome for Testing reaches 158, an e2e that follows router navigations without mocking `onNavigated` and asserts no duplicates and no Messaging reset. S, blocked.
4. **Data flow through repeat and `with` scopes** [R12-5]. Follow a chain through a repeat item or a `with` context to the collection and its owner, instead of stopping with the expression. M. Round 21 item 2 `data-flow-scopes` (Comes from, slice A); Goes to into views is roadmap "Draft: round 22" item 1.
5. **Data flow for Aurelia 1 getters** [R12-5]. Getter dependencies on Aurelia 1 beyond `@computedFrom` (dirty-checked getters say "checked every 120 ms"). S.
6. **Plugins tab content gaps** [R12-3]. Whatever the real-DevTools check of the i18n, validation and dialog sections finds and round 12 could not fix in the item. S each.
7. **Aurelia 1 navigation rows in the same words** [R12-1]. Aurelia 1 still records `pushState`/`replaceState`/`popstate` rows and its `router:navigation:*` publishes as Messages. Turn `router:navigation:processing|success|canceled|error` into "Navigating to"/"Navigated to" rows with the routed view model from `router.currentInstruction` (deepest `viewPortInstructions[*].controller.viewModel`) and drop the history rows they duplicate; the v1 e2e that matches `pushState|…|router:navigation:` changes with it. S-M. Done in round 13 (`aurelia1-navigation-rows`); a router link's `pushState` comes before `processing` and Back's `popstate` after the navigation, so history rows are held one task and suppressed until the task after `complete`.

## round-14 candidates

Left out of round 13 on 2026-12-06 (sources: round 12 QA report, the candidate lists above). Round 13 took the QA defects, the JetBrains port picker (round-13 item 2), Aurelia 1 navigation rows (round-13 item 7), the Aurelia 1 waterfall, requests, counts and leak check (round-12 items 1-3) and export/import (round-12 item 5 without compare). Still open, each a candidate, not a commitment:

1. **Compare two profiles** [round-12 item 5 rest]. Two loaded or recorded activities side by side, rows matched by component and hook. M, after `profile-export-import`.
2. **Drag-to-zoom and re-layout on resize** [round-12 item 9]. S-M.
3. **Performance track span types** [round-12 item 4]. M.
4. **Fetch body time** [round-12 item 6]. S-M.
5. **Long Animation Frames correlation** [round-12 item 8]. M. Planned for round 14 inside item 6 `slow-interactions` (the frame that covers a slow interaction; frames inside an activity stay open).
6. **Attribution across `await`** [round-12 item 7]. Blocked on `AsyncContext`.
7. **Isolated page memory e2e** [round-12 item 10]. S.
8. **Leak check retainer hints** [round-12 item 11]. S, user decision.
9. **Router hooks in the inspector's lifecycle list** [round-12 item 12]. S.
10. **Aurelia 1 Templates rows** [R13-4]. `ViewCompiler.prototype.compile` as Templates rows on Aurelia 1, if users ask. S.
11. **Wheel zoom inside real DevTools** [round 12 QA, not checked]. The Ctrl+wheel e2e runs only on the standalone panel page; add one inside DevTools. S.
12. **Real Chrome 158 and real WebStorm checks** [round 12 QA, not checked]. Manual, by the user; the Chrome ≥ 158 e2e (round-13 item 3) stays blocked.
13. **Aurelia 1 Performance track words** [R13-3]. The v1 router marks in Chrome's Performance panel still read `pushState`/`replaceState`/`popstate`; use the Timeline's "Navigated to" words. S.
14. The round-13 items 1, 4, 5 and 6 (Toolbox preset, data flow through repeat/`with`, Aurelia 1 getters, Plugins tab gaps) and the round-11 candidates 1-10.
15. **Aurelia 1 click activities** [R13-4 left out]. On Aurelia 1 a click is not recorded as the activity's trigger ("click → increment()"): the v1 `Listener` binding is not wrapped, so such activities are named after their first span or "Activity". S.
16. **Aurelia 1 startup in Reload and profile** [R13-4 left out]. The v1 controller is wrapped only on `aurelia-composed`, so the app's first activation is not in the profile. Needs a v1 first-controller trap in the hook (not the prehook). S-M.
17. **Aurelia 1 router hooks before the controller** [R13-4 left out]. The first `canActivate`/`activate` of a routed view model runs before its controller exists, so the row has no component name and no Select in Components. Map view model to the coming controller via the router's `viewPortInstruction`. S.
18. **Aurelia 1 leak reasons from router hooks** [R13-5 left out]. A listener or subscription a routed v1 view model adds in `activate` (or `canActivate`) gives no leak reason, because the owner stack follows the controller methods only. Reuse the profiler's `ensureViewModel` wrap to put router hooks on the stack. S.

## round-15 candidates

Left out of round 14 on 2026-12-06 (sources: `tool-comparison-round-14.md`, the round 13 QA report, the candidate lists above). Round 14 took the round 13 QA defects, `quiet-on-other-sites`, `keep-selection-on-reload`, `store-budget-and-pause`, `deep-editing` and `slow-interactions` (round-14 candidate 5 folded in). Items 1-6 are the roadmap "Draft: round 15". Still open, each a candidate, not a commitment:

1. **Compat checks** [comparison proposal 3]. E2E against Aurelia 2 `latest` and `next` as a separate fixture install and command; strict-CSP fixture variant with "This page's Content Security Policy blocks Evaluate."; one tree stress test (200-item repeat and an `if` toggled 50 times, tree count equals a fresh Refresh); an app that starts 5 s after load. M.
2. **Store leaf editing** [comparison deep editing, round 14 ASK USER]. Edit a leaf of the Store state as an `@edit` row through the time-travel path. S-M, after round 14 items 4 and 5.
3. **Compare two profiles** [round-14 candidate 1]. M, after round 14 item 6.
4. **In-place switches** [comparison "Next in line", round-11 candidates 2 and 3]. "Components only" switch, visible Expand all / Collapse all, "Track updates is off." with a button in Updates, Record origins in place, Show it for a hidden selection. S-M.
5. **Aurelia warnings** [comparison]. `[DEV:aurelia]`/AUR warnings and v1 aurelia-logging WARN collected while DevTools is open, grouped with counts, Timeline layer and badge. M.
6. **Show in Network and Copy as Markdown** [comparison]. Spike on `panels.openResource` for the Network panel first. S. Show in Network dropped (round 15); Copy as Markdown deferred long-term (2026-12-07, "Deferred long-term").
7. **Update outline coloured by rate, "Most updated" sort** [comparison]. S, v2.
8. **Popup says where the panel is** [comparison]. "Open DevTools (F12) > Aurelia tab (may be under >>) or Elements > Aurelia pane"; while open "Inspecting: Aurelia 2, 3 frames". S.
9. **What an activating component waits for** [comparison, extends deferred #1]. "loading() waits for GET /users/1.json (1.9 s)" from the Profiler's request attribution. M, v2 first.
10. **Force promise branches and toggle `if`** [deferred #6]. S-M.
11. **Starred components and search qualifiers** [comparison]. Star per origin; `is:starred`, `-term`, `is:activating`, `has:errors`, `is:updated`. S each.
12. **Hide secrets** [comparison]. Settings regex (default `password|token|secret|authorization`); values shown "hidden" with Show; replaced in Export, Copy JSON and saved profiles. S.
13. **Keep the Store log across reloads** [deferred #17]. M.
14. **Re-read expanded Map and Set rows on the 0.5 s poll** [comparison pain "shown state goes stale"]. S.
15. **Selection restore after hot module reload** [round 14 item 3 left out]. S, if users ask.
16. **Pre-hook stand-down tuning** [round 14 item 2]. If users report late-starting apps losing Store time travel: a longer wait or an opt-in "keep the early hook on all pages" setting. S, user decision.
17. **Edge check and a "What the extension does" check in the install docs** [comparison pain "only one browser"]. Load the unpacked build in Edge and say so in Install. S.
18. The round-14 candidates 2-4 and 6-18 (drag-to-zoom, Performance track span types, fetch body time, `AsyncContext`, isolated page memory e2e, retainer hints, router hooks in the lifecycle list, Aurelia 1 Templates rows, wheel zoom inside DevTools, real Chrome 158 and WebStorm checks, Aurelia 1 Performance track words, Aurelia 1 click activities, startup in Reload and profile, router hooks before the controller, leak reasons from router hooks), the round-13 candidates 1, 4, 5 and 6, the round-11 candidates 1-10 and the open deferred round 3 items (4, 5, 7, 8, 11-29 not yet done). Round 13 QA "not checked" items (real WebStorm/RustRover, Save/Load inside real DevTools, Chrome 158 duplicates, Ctrl+wheel inside DevTools, v1 child router routed component) stay manual checks for the user.

## round-16 candidates

Left out of round 15 on 2026-12-06 (sources: the round 14 QA report, `code-review-rounds-13-14.md`, the round-15 candidates above). Round 15 took the round 14 QA defects with review M1 (`round-14-leftovers`), `in-place-switches`, `store-leaf-editing`, `compare-profiles`, `aurelia-warnings` and `compat-checks`. The review's should-fixes S1-S8 are the roadmap "Draft: round 16". Still open, each a candidate, not a commitment:

1. **Copy as Markdown**: deferred long-term at the user's request (2026-12-07); see "Deferred long-term" at the end of this file.
2. **Split `src/hook/install.ts`** [review cleanup 1]. Per-feature `installX(deps)`, one `aurelia-composed`/`au-started` dispatcher, one guard helper for page-facing patches. M, round 17 first (ASK USER round 16 default).
3. **Editor-open out of `sidebar-debug-host.ts`** [review cleanup 2]. `src/sidebar/editor-open.ts` behind `IEditorOpener`. S-M.
4. **CSS per component** [review cleanup 4]. Split `sidebar-app.css` into `foo.css` files with the existing Vite pairing, most-touched sections first. S-M per batch.
5. **Aurelia 1 navigation adapter into `router-v1.ts`** [review hot spots, `timeline.ts`]. S.
6. **Review nits 1-11** [`code-review-rounds-13-14.md`]. `selectComponent` returns `void`; lazy `innermostTemplateController` on `mousemove`; signal lists collected once in `reasonsOf`; `v1Start` guard order; one Aurelia 1 composed handler; named reason in `settings-page.ts`; `jetbrainsPorts` test seam; `isSpan` checks `timing`/`status`; one of `stick`/`atTop`; idempotent `quiet()` in the pre-hook (bytes: with `prehook-headroom`); restore note as a live region that stays in the DOM. S each; fold into an item that touches the same lines. Folded on 2026-12-07: nit 10 into round 16 `prehook-headroom`, nit 4 into `aurelia1-lookups-and-download`; the other nine stay candidates.
7. **Round 14 known limits** [round 14 QA]. Leak-check allocation step near the page's memory limit; the `gc` flag only says whether `queryObjects` ran; "Component was detached" for up to 5 s when only an ancestor was found after a reload; e2e for the Store budget and too-large states, reload-to-ancestor, retaining-path search and Open in Sources for a slow-interaction script (unit-only today). S each.
8. **Store overhead on large states** [round 14 QA "not checked"]. A benchmark that measures dispatch cost with recording on and paused on a 1 MiB state inside the page. S.
9. The round-15 candidates 7-17 (update outline by rate, popup says where the panel is, what an activating component waits for, force promise branches and `if`, starred components and qualifiers, hide secrets, Store log across reloads, Map/Set re-read, HMR selection restore, pre-hook stand-down tuning, Edge check) and everything item 18 of that list carries forward.
10. **Recheck the Store on the next 2.1 build** [round 15 `compat-checks` compat run, 2026-12-07]. Not a round-16 item. With `AURELIA_TAG=dev` the Store tab says "No store found", but npm's `dev` tag points to 2.1.0-dev.202509101123, published 2025-09-10: older than 2.0.0-beta.27 (2025-12-29) and 2.0.0-rc.2 (2026-08-04) and from before `withStore` existed. The miss is expected there and is not a 2.1 compatibility gap. Rerun the compat run when npm publishes a 2.1 build newer than rc.2.

## round-18 candidates

Left out of round 17 on 2026-12-07 (sources: `tool-critique-round-17.md`, the round-16 candidates above). Round 17 took the critique proposals P1-P6 (`readable-values`, `big-values-in-groups`, `ranked-by-type`, `profiles-on-any-page`, `find-in-state`, `aurelia1-track-updates`). The Aurelia 1 parity items are roadmap "Draft: round 18" and "Draft: round 19", not candidates. Still open, each a candidate, not a commitment:

Project Owner decision 2026-12-07 (user: "let project owner decide about including or backlog"); the reason why each is not in round 17 follows "Not in 17:".

1. **Say "could not read" instead of "not found"** [critique P7, complaint 9]. When a reader throws on an unknown Aurelia version, say "Could not read the store on Aurelia <version>." instead of "No store found"; same for the router and DI readers. S-M. Not in 17: needs the cause of round-16 candidate 10 found first.
2. **Find in the inspector's values** [critique P8, complaint 6]. "Filter properties" also matches values and the keys of expanded objects. S. Not in 17: round 17 `find-in-state` answers the stronger Store half; the inspector already filters names.
3. **Console formatters for view-models** [critique P9, complaint 2]. A Chrome custom formatter so `$au0` and the Sources Scope pane show observed values instead of `(...)` accessors; needs "Enable custom formatters" in DevTools settings. M, spike first. Not in 17: depends on a DevTools setting the user must turn on and runs in the page for every logged object.
4. **Soak check** [critique P10, complaint 1, Ember #2532]. E2E: panel open on a ticking app for 10 minutes, the panel still answers and the buffers stayed at their caps. S, test only. Not in 17: more useful once `big-values-in-groups` has landed.
5. **Lazy Store State children** [round 17 item 2 left out]. Build a node's children only when it is opened, if the round-16 candidate 8 benchmark shows the eager build costs on a 1 MiB state. S. Round 17 Senior Engineer leftover (a), Project Owner 2026-12-07: the eager group build costs about 70 ms per record select at 50k items (`shortcut:` note in `src/sidebar/store-format.ts`); not in round 18 because 70 ms is under the 100 ms response budget and no user has met it.
6. **Regex in Find in state** [round 17 ASK USER]. Same switch as Filter actions, if users ask. S.
7. **More built-in values** [round 17 item 1 left out]. `Temporal` objects, typed arrays (`Uint8Array(1024)`), `WeakMap`/`WeakSet` (not enumerable: say so), Promise state is not readable synchronously (stays `Promise {…}`). S.
8. **Does DevTools zoom scale the panel** [critique complaint 20, not verified]. Check Ctrl + / Ctrl − in DevTools with the panel open; if it does not scale, say so in the guide. S, manual.
9. The round-16 candidates 2-10 (Copy as Markdown is deferred long-term, see the end of this file; the review cleanups now planned for round 20, the v1 navigation adapter move, review nits, round 14 known limits, Store overhead benchmark, the round-15 candidates 7-17 and their carry-overs, the Store recheck on the next 2.1 build).
10. **JetBrains refusal split (S2)** [round 16 `save-page-and-ide-refusal` group 2]. Waits for the user's manual JetBrains check (roadmap round 16 item 4, twelve results); then outcome A (record the statuses in the spec and e2e stub comment) or B (split "could not find" and the "Allow unsigned requests" message by the `/api/file` status). The change `openspec/changes/save-page-and-ide-refusal` stays open with tasks 2.1 and 2.2 until then. S.

## round-19 candidates

Left out of round 18 on 2026-12-07 (roadmap "Next: round 18", "Left out"). Round 18 took the Aurelia 1 parity part 1 items and `round-17-leftovers` (b, c); leftover (a) is round-18 candidate 5 above. Still open, each a candidate, not a commitment:

1. **The v2 DI section creates instances** [round 18 `aurelia1-inspector-di`]. `extractEnhancedDependencies` calls `container.get(key)` to show an instance, which creates a new transient each time the inspector reads; the v1 path reads resolvers only. Read v2 resolvers the same way (`resolverInstance`). S.
2. **v1 container owners without app registrations** [round 18 item 2]. The DI hierarchy and Services tab skip v1 element containers that hold no app registration; name them if users ask. S.

Project Owner decision 2026-12-07 (roadmap "Next: round 19", "Include or backlog"): candidate 1 is round 19 item 5 (`inspector-di-no-create`); candidate 2 stays. Of the round-18 candidates none is taken into round 19: 1 waits for round-16 candidate 10, 10 waits for the user's JetBrains check, the others stay candidates (reasons in the roadmap). Round 19 findings that do not fit `round-18-leftovers` go to a new "round-20 candidates" section.

## round-21 candidates

Left out of round 20 on 2026-12-07 (roadmap "Next: round 20", "Left out" and "Include or backlog"). Round 20 took the review cleanups `hook-value-modules`, `hook-snapshot-modules`, `hook-install-wiring` (with nit 5), `editor-open-module` and `styles-per-area`, and the slot `round-19-leftovers`. Round 19 QA findings that do not fit that slot are added here. Still open, each a candidate, not a commitment:

1. **Soak check** [round-18 candidate 4]. E2E: panel open on a ticking app for 10 minutes, the panel still answers and the buffers stayed at their caps. S, test only. First in round 21: it was deferred until round 20 has moved the code, so it checks the final shape.
2. **v1 Timeline branch into `src/hook/v1-timeline.ts`** [replaces round-16 candidate 5]. Since rounds 18 and 19 the v1 branch of `timeline.ts` holds the navigation adapter, the lifecycle and `handleEvent` wraps and their Performance track spans; move all of it into a sibling module (R16-5). S-M, behaviour-neutral.
3. **One guard helper for page-facing patches** [review cleanup 1, left out of round 20]. A helper for "our work in `try`, the page's error rethrown unchanged" used by the wraps in `timeline.ts`, `updates.ts`, `profiler.ts`/`vm-hooks.ts`; not `subscribe-recorder.ts` (pre-hook bytes). S-M. Each wrap has a rethrow test today.
4. **Review nits 1, 2, 3, 6, 7, 9** [`code-review-rounds-13-14.md`; round-16 candidate 6]. 8 and 11 went into round 20's `round-19-leftovers`. S each.
5. Everything else of the round-16, round-18 and round-19 candidates and round 19's "Candidates after round 19", unchanged; round-16 candidate 10 and round-18 candidate 10 still wait.
6. **Round 19 QA known limits left out of `round-19-leftovers`**: e2e hovering an Aurelia 1 template-controller row (overlay code, untouched in round 20; the rows have v1 e2e); an Aurelia 1 view bound but never attached keeps its Performance track start time until its next bind (rare, one span); the v1 plugin shape tests could match a look-alike app object (theoretical, an extra panel at worst). Known limit 1 (v1 compile rows before Record) is the existing candidate "app-start compile rows on v1". S each.

Project Owner decision 2026-12-07 (roadmap "Next: round 21", "Include or backlog"; `explore-round-21.md`): candidate 1 is round 21 item 5 (`soak-check`); candidate 2 is roadmap "Draft: round 22" item 4 (after round 21 item 4 changes the v1 navigation code); candidates 3-6 stay. Round 21 also took the user's explore topics: Scope chain (item 1), data flow through repeat and `with` slice A (item 2), deeper editing slice A (item 3), Aurelia 1 router details (item 4, which covers round 19's "Candidates after round 19" child-router Check match on v1 and v1 Router spans). Round 20 QA findings that do not fit `round-20-leftovers` go to "round-22 candidates".

7. **Deeper editing slice B: Map and Set entries** [`explore-round-21.md` §6]. Edit a Map entry value with `map.set(key, v)` on the live key, delete Map and Set entries, Add to a Set, "Add entry" on a Map; a key-preview guard against stale `[i]` paths; Set item edit refused. M. Pairs with deferred-round-3 #13.
8. **Deeper editing slice C: setters in Computed** [`explore-round-21.md` §6]. Computed rows with a setter become property-list rows editable through `setPropertyById`. S-M.
9. **Nested Services State editing** [`explore-round-21.md` §6]. `setServicePropertyPath` through a generalised `createPropertyPaths`. S-M, only if the Services tab becomes an editing place.
10. **Overview in the empty inspector** [`explore-round-21.md` §4, `tool-comparison-round-14.md:83`]. A muted list under "Select a component…" with links to the tabs that own each fact. S, only if users ask.

## round-22 candidates

Round 20 QA findings that do not fit round 21's `round-20-leftovers` slot are added here. Empty on 2026-12-07.

## Deferred long-term

Not offered in a round plan unless the user asks for it again.

1. **Copy as Markdown** [round 15 draft item 6 `network-and-markdown`, round-16 candidate 1]. "Copy as Markdown" for the inspector, a Profiler activity (slow interactions included) and a Timeline row. S. Deferred "for a long time" by the user on 2026-12-07. "Show in Network" was dropped earlier: `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` cannot reveal a request (checked 2026-12-06).
