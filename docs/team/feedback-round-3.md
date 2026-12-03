# Feedback round 3: build plan

Owner: Project Owner with UI/UX. Date: 2026-12-03. Branch `feat/aurelia-panel`. Local only: no push, no PR, no publish.
Input: 16 user feedback items (F1-F16) and the code they touch. Each item has a decision, a design, acceptance criteria and an owning group.
Rules for every group: TDD for product code, `bun test` + `bun run lint` + `bun run build` green, e2e for the touched tab green, `openspec/specs/*` and `docs/user-guide.md` updated in the same commit group as the behaviour change. No new dependencies in the extension's `package.json`.

## Summary

| Id | Item | Decision | Group |
|---|---|---|---|
| F1 | Expanded array/Map/Set children show `{}` | do now | A |
| F2 | DevTools-style filter field | do now (regex toggle deferred) | A |
| F3 | "Log to console" switches to Console | partial: no API exists, show a hint | B |
| F4 | Typed URL `/old-users` redirect not recorded | do now | B |
| F5 | Store history newest on top | do now | A |
| F6 | Messaging tab not useful | do now: redesign around a live message log | C |
| F7 | Antora user docs with screenshots | do now, last (after A-E) | F (new) |
| F8 | Give Ctrl+[ / Ctrl+] back to DevTools | do now: Alt+[ / Alt+] by physical key | B |
| F9 | Open in Sources lands in `@aurelia/kernel` | do now | C (moved from B, same files as F6) |
| F10 | Forced DevTools theme not followed live | do now | A |
| F11 | More DI modes in the test apps, readable names | do now | D |
| F12 | Router toolbar clipped and confusing | do now | A |
| F13 | Binding target shows `unknown` | do now | A |
| F14 | Font size slightly larger | do now | A |
| F15 | More Aurelia 1 support | do now: Messaging, Services, Router, live values; containerless deferred | E (after D) |
| F16 | Aurelia 1 fixture as a webpack app mirroring the v2 app | do now | D |

Order: A, B, C, D can run in parallel (file overlaps listed below). E starts after D is committed. F starts after A-E.

File overlaps to watch:
- `src/hook/install.ts`: A (F1 Map/Set rows, F13 binding targets) and E (v1 readers). A touches only `convertMapToDebugInfo`/`convertSetToDebugInfo`/`formatPreview` and the binding list; E adds new modules under `src/hook/` and only wires them in `install.ts`.
- `src/hook/messaging.ts`: C (F6, F9) and E (v1 EventAggregator). E rebases on C.
- `src/sidebar/components/property-list.*`: A (F1 copy) and B (F3 hint). B only touches `logRow`.
- `src/sidebar/sidebar-app.css`: A (F2, F14) owns the token and filter-field pass; B and C use the classes A defines and do not restyle inputs.

---

## GROUP A: inspector and UI polish

### F1. Child rows of expanded values show a short preview

Today: object rows use `previewValue()` (`src/shared/value-preview.ts`), but child rows of an expanded array, Map or Set show `0: {}`; Map rows show `key => Object` (`formatPreview` in `src/hook/install.ts` returns the constructor name); Copy on an object row copies the preview text because `property.value` already is the preview string.

Design:
- Every object-like value the hook sends, at any depth, gets its display text from `previewValue()`. `formatPreview()` in `install.ts` is replaced by `previewValue()` (one helper, not two).
- Array child row: `0: {name: "Ann", age: 31}`; nested object inside: `{…}` as today (Chrome does the same).
- Map entry row: `[0]: "ann" => {name: "Ann", …}`. Set row: `[0]: {name: "Ann", …}`.
- Copy on an object, array, Map or Set row copies JSON of the live value: a new hook call `copyValue(target, path)` returns `JSON.stringify(value, replacer, 2)` where the replacer turns Map into an object of entries, Set into an array, cycles into `"[Circular]"`, functions into `"ƒ name"`, and stops at 1 MB. If serialisation fails, copy the preview and set the button title to "Copied preview (value cannot be serialised)". Primitive rows keep copying locally.

Acceptance:
- Unit (hook): expanding `[{name:'Ann'}]` yields a child row whose value is `{name: "Ann"}`; a Map `new Map([['ann',{name:'Ann'}]])` yields `"ann" => {name: "Ann"}`; a Set of objects yields previews. No row value equals `{}` unless the object is empty.
- Unit (property-list): Copy on an object row writes the JSON from the hook, not the preview; Copy on a cyclic value writes `"[Circular]"` in place of the cycle.
- e2e: fixture user list expanded in the inspector shows `{name: "...", …}` for its first child.

### F2. DevTools-style filter field

Design: one shared look for every filter/search input (`.search-input`): Components tree search, Timeline filter, Router "Find route", Services filter, Messaging filter, sidebar component search.
- Leading funnel icon (inline SVG, `currentColor`), placeholder **"Filter"** (Router keeps **"Find route"** because Enter steps through matches; Components keeps **"Find component"** for the same reason), clear (×) button only when non-empty (native `type=search` cancel button hidden and replaced, so it looks the same in both themes).
- Height, radius, background, border and focus ring are not guessed: the developer reads the computed style of the Console filter input in real DevTools via `e2e/helpers/devtools-cdp.ts` (both themes) and stores the values as tokens `--filter-height`, `--filter-radius`, `--filter-bg`, `--filter-border`, `--filter-focus` in `src/sidebar/tokens.css`.
- `aria-label` stays specific ("Filter channels", "Filter services", ...); only the visible placeholder becomes short.
- Deferred: the `(.*)` regex toggle. Reason: none of our lists is large enough to need regex, and it adds a mode to every filter. Promotion trigger: a user asks for regex in one specific tab.

Acceptance:
- All six inputs render the funnel icon and share one class; a unit/fixture test asserts the class and the placeholder per tab.
- Light and dark screenshots of the Timeline toolbar next to the DevTools Console filter look the same in height and radius (manual check, recorded in the commit body with the measured values).

### F5. Store history: newest on top

Design: the action log in `store-tab` renders newest first. "Initial state" row is at the bottom. Keyboard: Down moves to older entries; Home selects the newest. New actions arriving while the list is scrolled to the top stay visible; if the user scrolled down, the scroll position is kept (no jump).
Acceptance: unit test dispatches two actions and asserts row order `[action2, action1, initial]`; Enter on the top row jumps to the newest state; e2e store spec updated.

### F10. Follow DevTools theme changes live

Design: `SidebarDebugHost` feature-detects `chrome.devtools.panels.setThemeChangeHandler(cb)` (present in DevTools' `ExtensionAPI.ts`; it calls back with the new theme name) and forwards it to `DevtoolsShell.applyTheme()`. Fallback when missing: re-read `chrome.devtools.panels.themeName` on `visibilitychange`/panel show. The settings override (Light/Dark) still wins.
Acceptance:
- Unit: a fake `setThemeChangeHandler` invoked with `'default'` flips `<html>` from `.dark` to `.light` with setting "Auto"; with setting "Dark" nothing changes.
- Manual (real DevTools, recorded in backlog if not automatable): OS dark, DevTools theme switched to Light while the panel is open: panel and Elements pane turn light without reopening.

### F12. Router tab: Routes toolbar layout

Today: input, match count, ↑, ↓ and a `/a/b Full path` toggle share one row; in a narrow pane they clip, and the steppers show even with no search text.
Design:
```
Routes | History                                   (sub-tabs, unchanged)
[⌕ Find route______________] 2 of 5  ↑ ↓          (count + steppers only while text is non-empty)
[☐ Show full paths]                                 (second row, a checkbox, not a pressed button)
```
- The count and steppers are hidden (not disabled) when the search is empty.
- "Full path" becomes a labelled checkbox "Show full paths" on its own row under the search, so nothing competes for width. No `/a/b` glyph.
- Container query below 320px: count shows only the first number.
Acceptance: unit test: empty search renders no stepper buttons; typing renders them. e2e at 300px pane width: `scrollWidth <= clientWidth` for the toolbar; checkbox toggles full paths.

### F13. Binding target never shows `unknown`

Today `src/hook/install.ts` builds `target = binding.targetProperty || binding.targetEvent || binding.targetAttribute || 'unknown'`.
Design: read the target per binding kind (v2): `PropertyBinding`/`InterpolationPartBinding`/`LetBinding` → `targetProperty`; `AttributeBinding` → `targetAttribute` (+ `targetProperty` for class/style); `ListenerBinding` → `targetEvent`; `ContentBinding` (text `${}`) → `text`; `RefBinding` → `ref`; spread/other → the binding kind in lowercase. The template row reads `value.bind → email` style: `<target> ← <expression>` for to-view, `⇄` for two-way, `→` for from-view, `→ handler()` for listeners. First reproduce the exact `prop unknown → email` row on the fixture, add it as a failing test, then fix.
Acceptance: unit tests per binding kind; e2e: no binding row on the fixture user form contains the text `unknown`.

### F14. Slightly larger font

Design: measure DevTools' own sizes (Elements tree row, Console message, toolbar button) via `devtools-cdp.ts` and set `--size-ui` and `--size-code` to match (expected: 12px UI, 12px code, up from 11px code). Replace every hard-coded `font-size: 10px/11px` in `sidebar-app.css` and tab CSS with `--size-ui`, `--size-code` or a new `--size-small` (= one step below UI, used only for badges and counts). No text below 11px.
Acceptance: `grep -E "font-size: *[0-9]+px" src/**/*.css` finds only `tokens.css`; e2e narrow-layout checks (200px sidebar, 720px stack) still pass with no horizontal scroll.

---

## GROUP B: DevTools integration and Timeline

### F3. "Log to console" and the Console

Research result: the extension API has no call that shows the Console. `chrome.devtools.panels` offers `create`, `elements`/`sources` sidebars, `openResource(url, line, column)` (Sources only), `setOpenResourceHandler`, `themeName`/theme change handler, and `show()` on the extension's own panels only. `inspect()` reveals Elements or Sources, never the Console. So we cannot switch to the Console.
Decision: partial. After a successful log, show an inline hint next to the button and announce it:
- Copy: **"Logged as $au2. Press Esc to show the Console."**
- Only show "Press Esc" if a real-DevTools check proves DevTools' keyboard forwarder reacts to Escape pressed inside our panel (it forwards keys from extension iframes; Escape toggles the drawer). If it does not, the copy is **"Logged as $au2. Open the Console to see it."**
- Applies to all Log actions (property rows, inspector, Services, Store, Messaging). One shared helper, not per tab.
- User guide: "Log to console" section states that DevTools does not let extensions open the Console, and that Esc opens the Console drawer below any panel.
Acceptance: unit test for the hint text after `logToConsole` resolves; CDP test (`devtools-cdp.ts`) records whether Escape in the panel opens the drawer, and the copy matches the result.

### F4. Initial navigation and redirects in the Timeline / Router history

Cause: typing `/old-users` is a full page load. The router finishes its first navigation (including the redirect to `/users/1`) during app start, before the hook subscribes its `au:router:*` tap (`src/hook/router.ts` subscribes at install time). Nothing records it.
Design:
- The prehook (`src/prehook/prehook.ts`, runs at `document_start`) records `requestedUrl = location.href` once. On `au-started` (v2) and `aurelia-composed` (v1) it pushes an `initial-navigation` event into its existing buffer: `{ requestedUrl, finalUrl: location.href, t }`.
- When the hook attaches, it turns that buffered event into one Navigation row before any live rows: title **"Page load /old-users → /users/1"** with a "redirect" badge when the requested path differs from the final path, or **"Page load /users/1"** otherwise. The Router History list gets the same entry.
- In-app redirects (clicking a link to `/old-users`): navigation-end rows show "redirected from /old-users" when the instruction at start differs from the final path.
- No subscription from the prehook to the router: it stays small and framework-free.
Acceptance:
- Unit (prehook): buffer holds one `initial-navigation` with both URLs after a synthetic `au-started`.
- Unit (hook timeline): buffered event becomes the first Navigation row with the redirect badge.
- e2e (v2 fixture): `page.goto('/old-users')`, open panel, Timeline Navigation layer and Router History both show "Page load /old-users → /users/1". Same with v1 fixture on its redirect route after D.

### F8. Tab cycling shortcut

Decision: stop intercepting Ctrl+[ / Ctrl+] (and their de-DE key codes 219/221) in `src/panel/panel-app.ts`, so DevTools' own panel switching works from inside the Aurelia panel. New tab cycling: **Alt+[ / Alt+]**, matched by physical key `event.code === 'BracketLeft' | 'BracketRight'` with `altKey && !ctrlKey && !metaKey && !shiftKey`.
Clash check:
- DevTools: Ctrl/Cmd+[ and ] switch panels; Ctrl/Cmd+Shift+[ ] is not a DevTools binding but on macOS Cmd+Shift+[ ] switches browser tabs, so Ctrl+Shift was rejected. Alt+[ ] has no DevTools or Chrome binding on Windows, Linux or macOS.
- Our own Alt shortcuts (P, H, U, E, O, S, L, C) use letter keys; no clash.
- de-DE: the physical keys are **Alt+Ü** and **Alt++** (the two keys right of P). AltGr combos report `ctrlKey && altKey` on Windows and are excluded, so typing `[` with AltGr+8 in an input never cycles tabs.
- macOS: Option+[ types `“` in text fields, so the shortcut is ignored while focus is in an input or textarea.
Copy: tab bar `title` "Previous / next tab: Alt+[ / Alt+]"; `aria-keyshortcuts="Alt+BracketLeft Alt+BracketRight"`. User guide shortcut table row: "Alt+[ / Alt+] (de-DE: Alt+Ü / Alt++)".
Acceptance: unit: Ctrl+[ is not prevented and does not change the tab; Alt with `code: 'BracketRight'` and `key: '+'` (de-DE) moves to the next tab; Ctrl+Alt+BracketRight (AltGr) does nothing; Alt+[ in an input does nothing. CDP test: Ctrl+] inside the Aurelia panel switches DevTools to the next panel.

### F9 moved to Group C (see below).

---

## GROUP C: Messaging redesign (F6, F9)

### F6. Messaging tab around a live message log

Problem: the tab lists channels and message types with subscribers named "anonymous" and minified class names ("class md"); it shows structure, not what happens. Users want to see which messages fly, with what payload, and who receives them.

Design: two sub-tabs, same pattern as Router (Routes | History).

```
┌ Messages | Subscribers ─────────────────────────────────────────────────────┐
│ [⌕ Filter          ] [Framework] [● Pause] [⊘ Clear]       42 messages      │
├──────────────────────────────────────────────┬──────────────────────────────┤
│ 12:01:02.123  wizard:step     {step: 2}    2 │ wizard:step                  │
│ 12:01:03.001  UserSaved       {id: 1, …}   1 │ 12:01:02.123 · 2 subscribers │
│ 12:01:03.450  counter:changed 5            0⚠│ Payload                      │
│ …                                            │  step: 2                     │
│                                              │ Delivered to                 │
│                                              │  onStep  wizard-page.ts:41 ↗ │
│                                              │  (subscribeOnce) steps.ts:12 │
│                                              │ [Log payload] [Copy JSON]    │
└──────────────────────────────────────────────┴──────────────────────────────┘

Subscribers sub-tab (today's tree, cleaned up):
 wizard:step              2 subs · 14 published · last 12:01:02
 UserSaved (class)        1 sub  ·  3 published
 counter:changed          0 subs ·  9 published   ⚠ published with no subscribers
```

- **Messages** (default sub-tab): live log of `publish` calls, newest on top (same rule as F5). Columns: time, channel or message class, payload preview (`previewValue`), number of subscribers that received it; `0⚠` when nobody listened. Detail pane: payload in the shared `property-list` (expand, copy JSON, log), and "Delivered to" listing each subscriber with its readable name and subscribe site. Recording is on while the panel is open, capped at 500 (Timeline buffer setting), Pause and Clear buttons. Framework channels (`au:`, `i18n:`) hidden by the Framework chip as today.
- **Subscribers**: today's channel/type tree plus per-channel publish count and last-published time. Signals stay here.
- Readable names: message classes show the class name with a "(class)" suffix instead of "class md"; when the name looks minified (production build, ≤ 2 chars) the tooltip says "Class names are minified in production builds". Subscriber label priority: unwrapped callback's function name → subscribe site `file.ts:line` (see F9) → "anonymous function".
- Hook: reuse the Timeline's `EventAggregator.prototype.publish` patch (`src/hook/timeline.ts`), do not add a second one. Patch `subscribe`/`subscribeOnce` on the same prototype to record, per handler, `{ callback, site }` in a WeakMap, where `site` is the first stack frame outside `@aurelia/*` and outside the extension (`new Error().stack`, parsed once, only while the hook is attached).
- Empty state: "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."
- Removed: the "More actions" menu duplicating the toolbar buttons.

Acceptance:
- Unit (hook): publish on the fixture EA produces a message entry with channel, payload preview and delivered count; subscribe site parsing returns `file:line` for a Chrome stack and skips framework frames.
- Unit (tab): newest message on top; Pause stops new rows; Framework chip hides `au:` channels; `0⚠` shown for a publish with no subscribers.
- e2e (v2 fixture, bridged panel): clicking the counter `+` adds a `counter:changed` row with the new value as payload; its detail lists the subscriber by name, not "anonymous".
- User guide "Messaging tab" section rewritten; `openspec/specs/messaging-tab` and `message-bus-inspection` updated.

### F9. Open in Sources reveals the real subscriber

Cause: `subscribeOnce` registers an arrow `(message, event) => { sub.dispose(); callback(message, event); }` (kernel `EventAggregator.subscribeOnce`), so `inspect(fn)` opens `@aurelia/kernel`. The inner `callback` is a closure variable and cannot be read later.
Design:
- With the F6 subscribe patch, `subscribeOnce` is wrapped so the hook records `wrapper → callback`; Open in Sources inspects the user callback.
- Subscriptions made before the hook attached: detect the wrapper by shape (`fn.toString()` contains `.dispose()` and `callback(`), label it "subscribeOnce (registered before DevTools attached)", and disable Open in Sources with the title **"Source unknown: subscribed before DevTools attached. Reload the page with DevTools open."**
- Bound functions (`name` starts with `bound `): the target function is not reachable. If a subscribe site was recorded, Open in Sources opens it with `chrome.devtools.panels.openResource(url, line, column)`; otherwise disabled with **"Source unknown: bound function"**.
- Never call `inspect()` on a function whose source is in `@aurelia/*`; if detection fails, the button is disabled with **"Source unknown"** instead of opening the framework.
Acceptance:
- Unit: wrapper detection; bound function without site → disabled with reason; with site → `openResource` called with the parsed URL and line.
- e2e (CDP, `devtools-cdp.ts`): on the fixture, a `subscribeOnce` subscriber made after attach opens a source whose URL is the fixture's own file, not `@aurelia/kernel`.

---

## GROUP D: fixtures and services (F11, F16)

### F11. More DI modes and readable service names

v2 fixture (`e2e/fixtures/aurelia-app/src/services.ts`, `main.ts`), each registered under a readable key and shown on a new "Services" card on the home page that uses them (so instantiation can be triggered):
- `@singleton` decorator class, `@transient` decorator class
- `Registration.singleton`, `.transient`, `.instance` (exists), `.callback`, `.cachedCallback`, `.aliasTo`
- two registrations under one interface key (resolved with `all(IPlugin)` → "array" lifetime)
- consumers using `resolve(lazy(X))`, `resolve(optional(IMissing))`, `resolve(factory(X))`, `resolve(newInstanceOf(X))`, `resolve(newInstanceForScope(X))` in a component
- a component-level `dependencies: [...]` registration (exists as `ServiceScope`, keep)
- prefer `DI.createInterface('IName')` keys so names survive minification; keep one plain class key to cover the minified case.

Service names in the Services tab, label priority: interface `friendlyName` → class name → for instance registrations the instance's constructor name ("instance of AppConfig"), for callbacks the callback's function name ("callback getClock") → `Symbol` description. Lifetime chip shows `singleton | transient | instance | callback | alias → Target | array (2)`. Plain class keys whose name is ≤ 2 chars get the tooltip "Class names are minified in production builds".
`lazy`/`optional`/`factory` are injection-time resolvers, not registrations; they do not appear as rows (no runtime trace). The guide says so.
v1 fixture equivalents (F16): `@singleton()`, `@transient()`, `Registration`-style `container.registerInstance`, `registerHandler` (callback), `registerAlias`, `Lazy.of`, `Optional.of`, `All.of`, `Factory.of`, `NewInstance.of` via `static inject`.

Acceptance: e2e Services tab on the production v2 fixture shows every fixture registration with a readable name (no `anonymous`, no empty label) and the right lifetime chip; `window.__fixtureServiceNames` extended for the minified class key; unit tests for the label helper.

### F16. Aurelia 1 fixture as a webpack app

Design:
- `e2e/fixtures/aurelia1-app` becomes a webpack build: `aurelia-bootstrapper`, `aurelia-framework`, `aurelia-router`, `aurelia-event-aggregator`, `aurelia-templating-resources`, `aurelia-templating-router`, `aurelia-history-browser`, `aurelia-loader-webpack`, `aurelia-webpack-plugin`, `webpack`, `webpack-cli`, `html-webpack-plugin`. Plain JS ES modules (no TypeScript, no Babel), no decorators: `static inject`, `static $resource` or `PLATFORM.moduleName` conventions. Styles: the v2 `fixture.css` copied and linked statically (no css-loader).
- Production mode with `devtool: 'source-map'`, so mangling is exercised like the v2 fixture. If conventions break under mangling, use `static $resource = { name: ... }` per component rather than turning mangling off.
- Served by the existing `server.ts` (Bun.serve, SPA fallback to `index.html`) from `dist/` on port 4175; the Playwright `webServer` command becomes `bun run build && bun server.ts`. No webpack-dev-server.
- Content mirrors the v2 app: same nav, routes (`home`, `about`, `users/:id`, `report`, redirect `old-users → users/1`), same cards, hints and styles, same components (counter, user card, plain note, toggled panel, containerless static badge, nav bar), EventAggregator publisher/subscriber (`counter:changed` + one class message + one `subscribeOnce`), the F11 v1 DI modes. No shadow DOM and no store (unchanged decision §5 in deferred-analysis).
- Lockfile normalised (no private registry URLs), `bun install --frozen-lockfile` passes. `node_modules`/`dist` ignored.
Acceptance: `aurelia1-hook.spec.ts` and `aurelia1-devtools.spec.ts` green, selectors adapted only where markup changed; page title and visible headings match the v2 fixture; build under 30 s.

---

## GROUP E: Aurelia 1 support (F15, after D)

Chosen, in order (value for v1 users vs. cost; all read public, unmangled v1 fields):
1. **Messaging for v1** (S). `aurelia-event-aggregator`'s `EventAggregator` has the same `eventLookup`/`messageHandlers` shape as v2, so `src/hook/messaging.ts` and the F6 log reuse it: find the EA through `aurelia.container.get(EventAggregator)` via the instance's resolver map (class key, by `constructor.name === 'EventAggregator'` or by method shape). Signals (`BindingSignaler`) included if it is registered. Timeline "Event bus" chip enabled for v1.
2. **Services for v1** (M). `aurelia-dependency-injection` `Container._resolvers` is a `Map` of key → `Resolver { strategy, state }` (0 instance, 1 singleton, 2 transient, 3 function, 4 array, 5 alias). Root container plus child containers of components that own registrations. Same row model and chips as v2.
3. **Router for v1** (M). `aurelia-router` `AppRouter`: `routes`/`navigation`, `currentInstruction` (fragment, params, queryParams, config), child routers via `viewPorts`; `router:navigation:*` EA events feed the Router History and the Timeline Navigation layer (in addition to the existing history patch). Navigate input calls `router.navigate(path)`.
4. **Live values and Watch/Break for v1** (M). Subscribe through `ObserverLocator.getObserver(vm, prop).subscribe(context, callable)` instead of the 500 ms poll; Watch and Break use the same subscription.
Deferred: containerless components in the v1 tree (needs a walk of `View.controllers`/`children` instead of the DOM scan; M-L, low demand) and `aurelia-store` (deferred-analysis §5).

Acceptance per item: unit tests with v1-shaped fakes; e2e on the webpack v1 fixture: Messaging shows `counter:changed` with a named subscriber; Services lists the F11 v1 registrations with lifetimes; Router shows the five routes, `old-users` marked as redirect, and navigating logs history; clicking `+` updates the inspector without polling (assert no `setInterval` poll active). User-guide "Aurelia 1 limitations" table and specs updated row by row.

---

## GROUP F: Antora user docs (F7, after A-E)

Design:
- Use the `antora-tools` CLI (skill `antora-tools`): `docs/antora/` with `antora.yml` (name `aurelia-devtools`, version `2.0`) and `modules/ROOT/pages/`: `index.adoc` (install, open), `components.adoc`, `timeline.adoc`, `router.adoc`, `services.adoc`, `store.adoc`, `messaging.adoc`, `elements-pane.adoc`, `settings.adoc`, `shortcuts.adoc`, `aurelia-1.adoc`, `troubleshooting.adoc`; `nav.adoc` in that order. A local playbook for preview only, nothing published.
- Content is moved from `docs/user-guide.md` and rewritten per page with one screenshot per tab plus callouts. After the move `docs/user-guide.md` becomes a short pointer to the Antora pages, and the "keep docs in sync" rule moves to the Antora pages (update CLAUDE.md wording only if the user agrees; otherwise keep both).
- Screenshots: a Playwright script `e2e/docs/screenshots.spec.ts` in a separate project that is not part of the default run, using the bridged panel (`panel-bridge.ts`) on the v2 fixture at 1280×720, light theme, plus one dark example; files in `modules/ROOT/images/`. Re-runnable after UI changes.
Acceptance: `antora` local build has no warnings; every tab page has at least one screenshot; links from the README point to the docs.

---

## Not done and why

- Regex toggle on filters (F2): deferred, see F2.
- Switching to the Console (F3): impossible with the extension API; hint instead.
- v1 containerless tree and `aurelia-store` (F15): deferred.
- Which component owns a subscription (F6): no runtime link from a callback to a component; the subscribe site (file:line) is shown instead. Revisit if users ask.
