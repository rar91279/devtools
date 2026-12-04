# Backlog

Deferred follow-ups from feature triage. Each entry names the feature it came
from and why it was not done in that iteration.

The deferred batch that is still open (sidebar search on the controller tree,
tree search cycling, inspector property filter, message publish, the Router
and Components source-file probes, the maintenance sweep) is planned in
roadmap "Next: deferred round 2". The `globalThis.Aurelia.ListenerBinding`
lookup listed below is already gone.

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
  (`bun x playwright ...` works), and the Playwright `webServer` still runs
  `npm run build && npm run preview` for the fixture. Reason: works today;
  switching the webServer and docs to bun is a tooling chore, not a feature
  blocker.

## aurelia-panel-shell

- **E2E for real component inspection through `chrome.devtools.inspectedWindow`**.
  The tree-selection e2e tests stub `debugHost.selectComponentByKey`, because
  extension pages in the suite have no DevTools window. Reason: this predates
  the feature, and covering it needs a harness that drives a real DevTools
  window, which is a separate piece of work.
- **Lint the `e2e/` folder**. `bun run lint` runs ESLint on `src` only, so
  `e2e/tests/*.spec.ts` is never linted (Playwright still transpiles and runs it
  cleanly). Reason: tooling chore, not a feature blocker. Extending the lint
  scope may surface existing warnings, which would then need fixing.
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
- **Open in Sources disabled up front for a v2 hook without
  `getComponentType`**. Today the item stays enabled and shows the inline
  "Could not open in Sources" error on click, instead of being
  `aria-disabled` with the reason in its title as the "Aurelia 1
  availability" requirement says. Reason: minor; real v2 hooks expose
  `getComponentType`, and the failure is still reported to the user.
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
- **Lint `e2e/`** applies here too. The new overlay spec is not linted (see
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
- **Open in Sources does not check the file or line.** The real-DevTools tests
  only assert that DevTools switches to Sources. Read the selected source
  (URL and line) from the DevTools frontend over CDP and assert the
  `UserDetail` class and the lifecycle method. This would also let the Alt+O
  test prove the router's open, not the hidden Components inspector's.
  Reason: needs a new CDP probe into the Sources panel; target selection and
  the "hidden inspector is left alone" rule are unit tested.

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
  `properties`. Give them a narrower `{ properties: Property[] }` type when the
  shared types are next touched.
- **Stale `devtools-background.html` entry** in `manifest.json`
  `web_accessible_resources` (inherited from upstream). The file is not built;
  drop the entry.

## feedback-round-3

Deferred from [feedback-round-3.md](feedback-round-3.md).

- **Regex toggle on filter fields** (F2). Scheduled: roadmap "Next: deferred
  round 2", group 4 (Timeline, Messaging and Services only).
- **Switch DevTools to the Console after Log to console** (F3). Done: the
  Console drawer opens after a log (`2232962`).
- **In-app redirect marker on navigation-end rows** (F4 remainder). Scheduled:
  deferred round 2, group 2.
- **Containerless components in the Aurelia 1 tree** (F15). Scheduled:
  deferred round 2, group 3.
- **`aurelia-store` (store-v1) in the Store tab** (F15). Ask user: needs
  `aurelia-store` and `rxjs` in the Aurelia 1 fixture; see deferred round 2.
- **Minified names in the inspector's Available services**. Scheduled:
  deferred round 2, group 2.
- **Owning component of a message subscription** (F6). Reason: no runtime link
  from a callback to a component; the subscribe site (file:line) is shown.
- **Manual check: live theme switch** (F10). OS dark, DevTools forced Light
  with the panel open: panel and Elements pane turn light without reopening.
  Reason: needs a person in real DevTools if the CDP harness cannot change the
  DevTools theme.
