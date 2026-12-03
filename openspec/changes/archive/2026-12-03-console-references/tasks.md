# Tasks

TDD order: in every group, write the failing test first, then the code. Baseline `bun test` stays green. `bun run lint` stays at zero warnings and `bun run build` stays green after each group. Commit per group with `git commit -- <paths>`.

E2E paths:
- **[CDP]**: the real DevTools path over CDP. Follow `e2e/tests/store-devtools.spec.ts` (`launchWithDevTools`, `showAureliaPanel`), and read the page console through Playwright `page.on('console')`.
- **[bridge]**: panel or sidebar pages driven through `e2e/helpers/panel-bridge.ts`.
- **[page]**: fixture page with `injectHook(page)` only.

## 1. Shared types and page module

- [x] 1.1 Add `ConsoleSlots`, `ConsolePathSegment`, `ConsoleLogTarget`, `ConsoleLogResult` and the optional `AureliaHooks` members `selectConsoleReference`, `getConsoleReferences` and `logToConsole` to `src/shared/types.ts`. Verify with `bun run lint`.
- [x] 1.2 Write `tests/hook-console-refs.spec.ts` against `createConsoleRefs` with a fake window and fake controllers. Cover:
  - select A then B gives `$au0 === B.viewModel` and `$au1 === A.viewModel`
  - re-selecting A moves it to front with no duplicate
  - the sixth selection drops the first, so the capacity is 5
  - a detached controller (`getController` -> null) reads `undefined` and the other slots keep their positions
  - a page-owned `$au2` data property is untouched and `slots()[2] === null`
  - a reinstall replaces our own getters
  - `'$au' in win` is false
  - a v1-shaped controller (`{ viewModel }`, no `definition`) works

  Verify the test fails.
- [x] 1.3 Write `tests/hook-page-console.spec.ts` against `createPageLog` with a fake console:
  - `pageLog('<counter>.count', 3)` makes one `log` call with args `['%c[Aurelia]%c <counter>.count', 'color:#c8017f;font-weight:600', '', 3]`
  - several values are passed through in order and by reference
  - a `%` in the label is escaped to `%%`
  - replacing `fakeConsole.log` after `createPageLog` does not change where the output goes (captured once)

  Then extend the console-refs spec with `log` cases, injecting a spied `pageLog`:
  - one `pageLog` call with args `['<counter>.count', 3]`
  - an object value is the identical object
  - path walking through object, array, `Map` (`.get`) and `Set` (index)
  - a missing step logs `undefined` and returns `{ ok: true, found: false }`
  - a missing root returns `{ error: 'detached' }` and logs nothing
  - a throwing getter in the path returns `found: false` and does not throw

  Verify the test fails.
- [x] 1.4 Implement `src/hook/page-console.ts` (`createPageLog`, design D1) and `src/hook/console-refs.ts` taking `pageLog` as an injected dependency (design D1, D2, D7). Nothing in `console-refs.ts` calls `console` directly. Verify `bun test tests/hook-page-console.spec.ts tests/hook-console-refs.spec.ts` passes.
- [x] 1.5 Wire it in `install.ts`:
  - create one `pageLog` with `createPageLog()` at install and inject it into `createConsoleRefs`
  - factor `overrideContextOf(controller)` out of `extractOverrideContext`
  - add `resolveRoot` for `component`, `context`, `service` (through `services` `findRegistration` + `resolverInstance`) and `store` (current `getState()` or the kept record)
  - expose the three hook methods

  Add `resolveRoot` cases to `tests/hook-services.spec.ts` and `tests/hook-store.spec.ts`: an uninstantiated service gives `not-found`, a past store index gives the kept state. Verify the full `bun test` passes and `bun run build` produces `build/hook.js`.
- [x] 1.6 Add **[page]** e2e checks in `e2e/tests/hook-console-refs.spec.ts`:
  - `injectHook`, then `selectConsoleReference` for the `counter` id and then the `app` id: `page.evaluate(() => [$au0?.constructor.name, $au1?.constructor.name])` returns the two class names (production build, so mangled names are what the page reports)
  - `?hideProp`: `$au0` works
  - `?optout=meta`: `'$au0' in window` is false after `injectHook`
  - `'$au' in window` is false

  Verify with `bun x playwright test --config=e2e/playwright.config.ts e2e/tests/hook-console-refs.spec.ts`.

## 2. Debug host and selection recording

- [x] 2.1 In `tests/sidebar-debug-host.spec.ts`, assert the eval strings for `selectConsoleReference`, `getConsoleReferences` and `logToConsole`: the args are `JSON.stringify`-embedded, and a label containing quotes or `</script>` stays a literal. Then add the three wrappers to `sidebar-debug-host.ts`. Verify the tests pass.
- [x] 2.2 In a `DevtoolsShell` test (`tests/devtools-panel.spec.ts` or `tests/sidebar-app.spec.ts` with a fake host):
  - picking A then B calls `selectConsoleReference` once each
  - a refresh of B (same id through `onElementPicked`) does not call it again
  - `consoleSlots` maps the returned ids to N, skipping nulls

  Then implement in `watchSelected` (design D3). Verify the tests pass.
- [x] 2.3 Re-read slots after each tree snapshot load and when the panel becomes visible (D4). Unit test: a fake host returning new slots updates `consoleSlots` after `loadTree`. Verify the test passes.

## 3. Property rows: paths and the log action

- [x] 3.1 In `tests/format.spec.ts`, cover `flattenProperties`, which now yields `path`: top level `['count']`, nested `['user','profile','theme']`, array children numeric `['items', 0]`. Also cover a `formatPath` helper: `<counter>` + `['items',0,'name']` -> `<counter>.items[0].name`. Implement in `format.ts`. Verify the tests pass.
- [x] 3.2 In `tests/property-list.spec.ts` (with `createFixture`):
  - with `loggable` off, no log button
  - with it on, each row has a button with `aria-label="Log count to console"`, `aria-keyshortcuts="Alt+L"` and `tabindex="-1"`
  - clicking calls `debugHost.logToConsole(target, path, label)` with the owner-derived `component` target, or the bound `logTarget`
  - on `found: true` the button gets the confirmed state for 1.5 s (fake timers) and the announcer says "Logged count to console"
  - on `found: false` it says "count no longer exists"
  - on `error: 'detached'` it emits the detached notice event to the host

  Implement the `loggable`, `logTarget` and `logLabel` bindables, the prompt-glyph SVG and the CSS (`sidebar-app.css`, existing `.row-action` rules and tokens). Verify the tests pass.
- [x] 3.3 Alt+L on a focused row. In `property-list.spec.ts`:
  - focus a row and dispatch `keydown` `{ altKey: true, code: 'KeyL' }` on `window`: it logs that row and calls `preventDefault`
  - with `ctrlKey`, `metaKey` or `shiftKey` it does nothing
  - focus in the row editor input does nothing
  - a second `property-list` in the same document does not act for the first one's row

  Implement (D8). Verify the tests pass.

## 4. Inspector: header line, header button, Computed, fallback shortcut

- [x] 4.1 In `tests/inspector-view.spec.ts`:
  - with `consoleSlot` 0, the header shows "== $au0 in the Console" in `--text-muted`
  - with no slot (or no component), there is no line and no button
  - the header button has `aria-label="Log component to console"` and `aria-keyshortcuts="Alt+L"`, and logs `{ kind: 'component' }` with path `[]` and label `<counter>`
  - in `compact` mode the action is in the `⋯` menu as "Log to console"
  - Bindables, Properties, Repeat context (`context` target) and custom-attribute lists render with `loggable`, and the Controller list does not
  - Computed rows have a log button logging `[name]`

  Implement the `consoleSlot` bindable fed from the shell's `consoleSlots[componentKey]`. Verify the tests pass.
- [x] 4.2 Alt+L fallback. In `inspector-view.spec.ts`:
  - with focus on `document.body` (or the tree), Alt+L logs the component
  - with focus on a `.property-row`, the inspector does not log a second time
  - with focus in an `input`, `textarea` or `[contenteditable]`, nothing happens
  - with no component, nothing happens and nothing is announced
  - mounted inside a `[hidden]` container (the Components tab while Services or Store is shown) with a selected component and focus on `document.body`, Alt+L logs nothing and announces nothing; removing `hidden` and pressing again logs once
  - Alt+E and Alt+O inside the `[hidden]` container do nothing (the shared guard covers every key)

  Implement in `onShortcut` (D8), including the `host.closest('[hidden]')` guard shared with `router-route-details` D8. If that change already added the guard, keep it and add only these cases. Verify the tests pass.
- [x] 4.3 Detached handling. In a test: `logToConsole` returning `{ error: 'detached' }` shows the header `notice-error` "Component is no longer attached. Select it again." Implement. Verify the test passes.

## 5. Panel tree hint

- [x] 5.1 In `tests/tree-view.spec.ts`:
  - with `hints = { 'aui-2': '$au0' }`, row `aui-2` renders `.console-hint` with text `== $au0` and `aria-hidden="true"`
  - with `hintDescriptions`, the treeitem gets `aria-description="Console: $au0"`
  - rows without an entry have neither
  - changing the map re-renders without a new `items` array, which proves the keyed map is observed
  - searching `au0` matches nothing

  Implement the bindables and template (D5). Verify the tests pass.
- [x] 5.2 Wire `components-tab` to build `hints` and `hintDescriptions` from the shell's `consoleSlots`. Add CSS: hidden unless the row is `.selected`, `:hover` or `:focus-visible`, with a container query that hides it below 240px. Unit test in `tests/components-tab.spec.ts`: after selecting, the maps contain the selected id at `$au0`. Verify the tests pass.
- [x] 5.3 Add **[bridge]** e2e tests in `e2e/tests/panel-components.spec.ts`:
  - a single click on `counter` selects it and shows `== $au0` on its row; a double click still only reveals, and a single click does not
  - after selecting `user-list` and two others, hovering `user-list` shows `== $au2`
  - at a 220px tree pane width, the hint is not visible and the inspector header line is

  Verify with Playwright.

## 6. Services and Store tabs

- [x] 6.1 In `tests/services-tab.spec.ts`, the State `property-list` is `loggable`, with target `{ kind: 'service', containerId, name }` and label prefix `Services › <registration>`. In `tests/store-tab.spec.ts`, the state list is `loggable`, with `{ kind: 'store', name }` for the current state, `index` for a past record, and label `Store <name> › `. The Registration, payload, Router and Timeline lists stay non-loggable. Implement. Verify the tests pass.

## 7. Real DevTools e2e and manual checks

- [x] 7.1 Add **[CDP]** tests in `e2e/tests/console-references-devtools.spec.ts`:
  - in the Aurelia panel, select `counter` and then `app`: the page evaluates `[$au0, $au1]` to the two view-models (check `$au0.count === undefined` and `typeof $au1.count === 'number'`, or compare with the hook's resolved view-models)
  - re-select `counter`: `$au0` is counter and `$au2` is undefined
  - log the `count` row from the panel: `page.on('console')` receives exactly one message whose text starts with `[Aurelia] <counter>.count`, with argument value `3` (or the current count)
  - click `+` in the page, then log again without waiting for a panel refresh: the logged value is the new count
  - with focus on the panel tree, press Alt+L: the console gets `[Aurelia] <counter>`, and the active DevTools panel is still Aurelia
  - with `counter` selected, switch to the Services tab and then the Store tab; in each, with focus on the tab bar (not a row), press Alt+L: no `[Aurelia]` message reaches the page console
  - select the counter host in the Elements panel (`inspect()` through the frontend): the sidebar header shows "== $au0 in the Console", and `$au0` is the counter view-model

  Verify with `bun x playwright test --config=e2e/playwright.config.ts e2e/tests/console-references-devtools.spec.ts`.
- [x] 7.2 Manual checks in real Chrome moved to `docs/team/backlog.md` under `console-references` (they need a human in real Chrome; the automatable parts are covered by 7.1):
  - Alt+L does not trigger any Chrome or DevTools action on Windows/Linux, and on macOS Option+L types `¬` in the property editor and the Evaluate input
  - the Console "Store as global variable" works on a logged object
  - the 200px Elements sidebar `⋯` menu has "Log to console"
  - the hint is readable in both themes
  - the Services State and Store state rows log live values
- [x] 7.3 Update `docs/user-guide.md`:
  - a "Console references" subsection under Inspector covering `$au0..$au4`, Log to console, the label format and detached behaviour
  - the shortcut row `Alt+L | Inspector, Services, Store | Log the focused value, or the component, to the console`
  - a line in "Aurelia 1 limitations" saying it is supported

  Verify the doc renders and its shortcut table matches the code.
- [x] 7.4 Run the full gate: `bun test`, `bun run lint` (zero warnings), `bun run build` and the full Playwright suite. All must be green.

## Workflow follow-up

- Run `openspec validate console-references --strict` after any spec edit.
- Archive the change after review and verification.
