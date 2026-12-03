# UX spec: Watch and Break on change (`property-watch-and-break`)

Owner: UI/UX. Status: input for the `property-watch-and-break` OpenSpec change (analysis A4, roadmap "Next: inspired by Angular DevTools" #2). Binding together with `../design-constraints.md` (DC) and `aurelia-panel-shell.md` (SHELL). Where this file is silent, DC wins.
Angular reference: "Watch signal" and "Set breakpoint" in the signal details. We copy the two actions, not the signal graph (that is `reactivity-graph`).
Scope: both surfaces. The actions live in the shared `<property-list>`, so the panel inspector and the Elements sidebar get them from the same markup (DC §2 rule 1).

---

## 1. Acceptance -> UX decision map

| # | Acceptance hint (analysis A4) | Where specified |
|---|---|---|
| A1 | Watch `count`, click `+`: the page console gets one message with old and new value | §3.2 |
| A2 | Toggling Watch off unsubscribes (observer `subs` no longer holds the subscriber) | §3.1, §7 (unit test, not UI) |
| A3 | Break offered only when `$observers[prop]` exists, otherwise disabled with the reason as its title | §2.2, §4.2 |
| A4 | Detaching the component removes the subscriptions | §4.5 |
| A5 | Active watches show as a badge on the row and survive tree refreshes | §2.1, §3.4 |

Scope cut (named, not built): a list of all active watches across components, "stop all", conditional breaks (`count > 3`), watching nested paths (`user.name`), watching computed getters, Context/Controller rows, logging watches into the Timeline, keeping watches across page reloads, Aurelia 1. The row layout leaves room for each.

---

## 2. Anatomy

Two icon toggles per eligible row, placed before the existing Copy button. Same `.row-action` button (18x18, 11px inline SVG, `currentColor`), so no new component.

Eligible rows: depth 0 rows of **Bindables**, **Properties** and **Custom attributes > bindables**. Nested rows, Context, Controller, Computed and Template rows get no toggles (not a disabled pair, nothing). `property-list` gains one bindable `watchable` (default `false`), set like `editable`/`copyable` in `inspector-view.html`.

### 2.1 Default (panel inspector, wide)

```
+-----------------------------------------------------------------------------+
| <counter>  custom element                                  [<>][{}][...]   |
+-----------------------------------------------------------------------------+
| v Bindables                                                             1   |
|     step: 1                                                                 |
| v Properties                                              2 watched         |
|     count: 2                                                 (o)[B]         |   <- active: pinned, --accent
|     label: "Clicks"                                          (o)            |   <- watch only
|>    history: Array(3)                                     ( )[ ][cp]        |   <- focused/hovered: all actions visible
|     internal: {…}                                         ( )[ ][cp]        |   <- hover: disabled pair (not observed)
+-----------------------------------------------------------------------------+
 ( ) watch, outline eye      (o) watch on, filled eye in --accent
 [ ] break, outline tag      [B] break on, filled tag in --accent       [cp] copy (existing)
```

- **Badge = the pinned toggle.** An active toggle stays visible (opacity 1) and coloured `--accent` with a filled shape, even without hover. Inactive toggles follow the Copy button rule: hidden until row hover or row focus. That is the "badge on the row" (A5) without a second marker.
- Icon shapes: Watch is an eye (outline -> filled). Break is the DevTools breakpoint tag (pentagon arrow, outline -> filled). Filled vs outline carries the state for forced colours and colour-blind users; colour is secondary.
- Section header count "N watched" in `--text-muted`, right-aligned before the existing count, only when N > 0. It counts rows with Watch or Break on in that section, so collapsed sections still show that something is active.
- Order on the row: value, Watch, Break, Copy. Watch comes first because it is the safe one.

### 2.2 Row anatomy and states of one toggle

| State | Look | `title` | ARIA |
|---|---|---|---|
| Off | outline, `--text-muted`, hidden until row hover/focus | "Log changes of count to the page console (W)" / "Pause the debugger when count changes (B)" | `aria-pressed="false"` |
| On | filled, `--accent`, always visible | "Stop logging changes of count (W)" / "Stop pausing when count changes (B)" | `aria-pressed="true"` |
| Pending | current look at 60% opacity | unchanged | `aria-busy="true"` on the button |
| Unavailable | outline, 40% opacity, `disabled`, visible on hover/focus only | reason, see §4.2 | `aria-disabled="true"` (keeps it in the a11y tree, so the reason is read) |

Use `aria-disabled` + a no-op click handler instead of the `disabled` attribute, so `title` still shows on hover (disabled buttons get no pointer events in Chrome for tooltips in some cases) and screen readers announce the reason.

### 2.3 Elements sidebar (narrow, 200-400px)

```
+-----------------------------------+
| <counter>  custom element  [<>]{} |
| v Properties          2 watched   |
|     count: 2           (o)[B]     |
|     label: "Clicks"    (o)        |
|>    history: Array(3)  ( )[ ][cp] |
+-----------------------------------+
```

Same markup. Row actions overlay the right end of the value (they already do for Copy); the value ellipsizes under them. No extra breakpoint needed.

### 2.4 Very narrow (container < 240px)

```
+------------------------+
| v Properties   2 watch |
|   count: 2      (o)[B] |
|   label: "Cl…"  (o)    |
|>  history:…( )[ ][cp]  |
+------------------------+
```

- Container query on `.property-list` (DC §8): below 240px the header text shortens to "N watch" with the full text in `title`. The three 18px actions (54px) still fit at the DC minimum of 200px; the value ellipsizes under them.

---

## 3. Interaction

### 3.1 Toggling
- Click Watch or Break, or press `W` / `B` on a focused row (§5). One hook call: `setPropertyWatch(instanceId, prop, { log, break })`. Watch and Break are **independent**: Break alone also logs one line before it pauses (§3.3), so a user never needs both for context.
- Optimistic: the toggle switches at once and enters Pending. On success Pending ends. On error it switches back and shows the row error (§4.4).
- Toggling off is immediate in the page (unsubscribe). The UI never keeps "on" for a subscription the hook no longer has: the hook's answer is the source of truth.
- Live region (SHELL one polite region): "Watching counter.count. Changes are logged in the page console.", "Break on change set for counter.count.", "Stopped watching counter.count.", "Break on change removed from counter.count."

### 3.2 Watch output (page console)
- One `console.log` per change, in the page (not the DevTools page): `[Aurelia] counter.count: 1 → 2`.
- Old and new values are passed as separate arguments, not stringified, so objects and arrays stay expandable in the console: `pageLog('counter.count:', oldValue, '→', newValue)`.
- The line goes through the shared `pageLog` helper from `console-references` (`src/hook/page-console.ts`), so the page receives `console.log('%c[Aurelia]%c counter.count:', 'color:#c8017f;font-weight:600', '', oldValue, '→', newValue)`. The magenta prefix is the same as "Log to console", and the Console text filter `[Aurelia]` finds both kinds of line.
- Array/Map/Set mutation in place: the observer reports a change of the collection, so the line shows the same collection twice. Accepted; it is what the observer sees. Shortcut noted for the Architect: a length/size suffix would need a collection observer, out of scope.

### 3.3 Break output
- Before `debugger`, the hook logs one line through the same `pageLog`: `pageLog('counter.count:', oldValue, '→', newValue, '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)')`, shown as `[Aurelia] counter.count: 1 → 2 (paused by Aurelia DevTools, step out (Shift+F11) to see the write)`.
- Then `debugger` runs inside the hook's handler. DevTools switches to Sources, paused one frame below the code that wrote the property. The console line tells the user to step out (Shift+F11) to reach it.
- Chrome's own "Paused in debugger" page overlay is the paused indicator. The extension adds none (the page is frozen, so pushes from it stop anyway).
- If the user has "Deactivate breakpoints" on (Ctrl+F8 in Sources), `debugger` does nothing. The Break `title` when on adds: "Does nothing while breakpoints are deactivated in Sources." No detection, just the hint.
- **Inspector edits never pause.** A write that comes from the inspector's own edit (Enter/F2 in `property-list`) logs but does not run `debugger`, because the DevTools side is waiting on that `inspectedWindow.eval` call and would hang until the user resumes. The hook suppresses Break for its own writes.

### 3.4 Selection, refresh, other components
- Watches belong to the component instance in the page, not to the inspector. Selecting another component and coming back shows them as on (read from the component snapshot).
- Tree refresh, re-inspection, switching panel tabs or surfaces (panel <-> sidebar) keep them (A5). Both surfaces show the same state for the same instance.
- Value updates of a watched row use the existing `.changed` flash; no extra visual.

### 3.5 Interplay with existing row actions
- Enter/F2 still edits the value; `W`/`B` are ignored while the editor is open (the input has focus, keys type text).
- Double click on the value still edits (DC: double click is the "do" gesture). Toggles are single click; they are buttons, not rows.

---

## 4. States

### 4.1 Default
§2.1. No watches: no header count, toggles hidden until hover/focus.

### 4.2 Unavailable (per row)

```
|     internal: {…}                     ( )[ ][cp]   <- hover/focus only, 40% opacity
      title: "internal is not observed yet. Watch works once a binding reads it or it is @observable."
```

| Cause | `title` (both toggles) |
|---|---|
| No `$observers[prop]` | "<prop> is not observed yet. Watch works once a binding reads it or it is @observable." |
| Aurelia 1 app | "Not available for Aurelia 1" |
| Inspector is read-only (detached, §4.5) | "Component was detached" |

- Disabled, not hidden (A3). The reason is the `title` and the accessible description. Unavailability is decided by the hook per row in the snapshot (`watchable: false, watchReason`), never guessed in the UI.
- A whole section where no row is observable shows nothing extra; the per-row reason is enough.

### 4.3 Loading
- Inspector loading follows DC §7 (old content dimmed, top bar). Toggles keep their last known state.
- Per toggle: Pending (§2.2). Timeout 2 s, then the error state.

### 4.4 Error

```
|     count: 2                            ( )[ ][cp]
|     ! Could not watch count: observer not found. [Retry]
```

- The toggle reverts and the existing `.property-error` line under the row shows the message, `role="alert"` (same element edit errors use). "Retry" repeats the same toggle. The line clears on the next successful toggle or on selection change.
- Hook unreachable (extension reloaded, page gone): handled by the shell notices (DC §7); no per-row error.

### 4.5 Stale / detached

```
+-----------------------------------------------------------------------------+
| Component was detached                                  [Select parent]     |
| v Properties                                                                |
|     count: 2                                             ( )[ ]             |
```

- When the component detaches, the hook removes its subscriptions (A4). The inspector goes read-only (DC §7 Stale): toggles show Off and Unavailable ("Component was detached"), and the header count disappears.
- Live region, once: "Stopped 2 watches on counter: component was detached."
- Page reload: all watches are gone (new hook). The inspector reloads; nothing else to show.

### 4.6 Paused

Nothing in the extension UI. While the page is paused the panel's pulls may stall; the panel keeps its content as is (no error, no spinner) and the normal refresh catches up after resume. See open question Q1.

---

## 5. Keyboard

| Where | Key | Action |
|---|---|---|
| Focused property row (eligible) | `W` | Toggle Watch |
| Focused property row (eligible) | `B` | Toggle Break on change |
| Focused property row | Up/Down, Enter/F2 | Unchanged (move, edit) |
| Row editor | any letter | Types text; `W`/`B` do nothing |

Clash check:
- **Row-scoped, no modifier, on purpose.** The action needs a target row, so a global shortcut would not know which property to watch. Lesson 2 ("works anywhere in the visible tab") applies to tab-level actions; this one is target-level, like Elements' `H` (hide element) on a focused DOM node.
- No modifier means DevTools does not see it: DevTools forwards only key events with Ctrl/Meta/Alt, F-keys and Escape from extension frames to its own shortcut handler. Ctrl+B (Sources: toggle breakpoint), F8/F10/F11 (debugger stepping), Ctrl+F8 (deactivate breakpoints) and Alt+W/Alt+B were avoided for that reason.
- Existing: Alt+P (picker), Alt+H (hover highlight), Alt+E (reveal in Elements), Alt+O (open in Sources), Alt+S (show container), Alt+C (Router), Ctrl+[ / Ctrl+] (tabs), Ctrl+E / Ctrl+L / Ctrl+F (Timeline), Ctrl+K and Shift+R (Store), digits 1-4 (Timeline layers). `W`/`B` collide with none: property rows have no type-ahead and the Timeline/Store handlers are scoped to their tabs.
- On macOS, plain letters do not produce dead keys; match on `event.key` lower-cased with no modifiers (not `event.code`), so AZERTY/QWERTZ users press the letter they see in the tooltip.

Keyboard path for e2e: select `counter` in the tree -> Tab to the inspector -> into Properties -> Down to `count` -> `W` -> `aria-pressed="true"` on Watch -> page `+` clicked -> one console line -> `W` again -> `aria-pressed="false"`.

Focus: toggles keep `tabindex="-1"` like Copy (one tab stop per row stays the row itself). Clicking a toggle moves focus to its row, so `W`/`B` keep working after a mouse click.

---

## 6. Accessibility

- Each toggle is a `<button type="button" aria-pressed>`. Accessible name names the target: `aria-label="Watch count"` / `aria-label="Break when count changes"`. The pressed state carries on/off; the label does not change.
- The row's accessible description adds active state so screen-reader users hear it while arrowing rows without visiting the buttons: `aria-describedby` -> a visually hidden span "watched, breaks on change". Icons are `aria-hidden="true"`.
- The shortcut is in `title` and in `aria-keyshortcuts="W"` / `"B"` on the row.
- Contrast: active icon `--accent` on `--bg` and on `--bg-selected` (>= 3:1, DC §3 icon rule) in both themes; header count in `--text-muted` (never `--text-faint`).
- `@media (forced-colors: active)`: active toggles use `ButtonText` fill, inactive `GrayText` outline; shape difference already carries the state.
- Focus ring: the row's existing `:focus-visible` ring. Add `.property-row:focus-visible .row-action { opacity: 1 }` so keyboard users see the toggles on the focused row (today only hover reveals Copy).
- Errors: `role="alert"` row line (§4.4). Status: one polite live region (§3.1, §4.5).
- No motion added.

---

## 7. Contract notes (for the Architect, not UI decisions)

- Snapshot per depth-0 property: `watch: { log: boolean; break: boolean } | null` and `watchable: boolean`, `watchReason?: string`. The UI renders only these; it never inspects `$observers` itself.
- Command: `setPropertyWatch(instanceId, prop, { log, break }) -> { log, break } | { error }`. Returning the resulting state lets the UI reconcile (§3.1).
- The hook must suppress `debugger` for writes made by its own `setProperty` (§3.3).
- The Break handler must **not** live in an ignore-listed script (`x_google_ignoreList`), or Chrome skips the pause.
- Unit test for A2 uses a fake observer with a `subs`-like record and checks the subscriber is gone after toggle off; on the real fixture use `subs.count` (public, survives mangling per capabilities §13.2).
- `$observers` survives `--mode production` (capabilities §13.2). The e2e must run on a `--mode production` fixture build as well, or say it covers the dev build only.

---

## 8. Design constraints (implementation checklist)

- Reuse `.row-action`, `.property-error`, `.property-row.changed`, `state-notice` for the detached header. No new component; `property-list` gets the `watchable` bindable and two buttons.
- Icons: inline SVG, 11px, `currentColor`, outline/filled pair per toggle. Defined once in `property-list.html`.
- Colours: `--accent` (active), `--text-muted` (inactive, header count). No new tokens. Both themes checked.
- Template logic via getters/view-model methods returning strings (`watchTitle(row)`, `breakTitle(row)`); state compared directly in the template (`row.property.watch?.log`) so Aurelia tracks it (CLAUDE.md observation rule).
- Container query on `.property-list` for the < 240px rule (§2.4). No viewport media queries.
- Only the debug host talks to the hook (DC §9).

---

## 9. e2e hooks (for the QA spec)

Console output and the debugger pause happen in the inspected page, so A1 and Break **must** run through the real DevTools path (`e2e/tests/store-devtools.spec.ts` pattern over CDP), not `panel-bridge.ts`:
- Attach CDP to the page target: `Runtime.consoleAPICalled` gets exactly one `log` call with args `'%c[Aurelia]%c counter.count:'`, the prefix style, `''`, `1`, `'→'`, `2` after one `+` click.
- Break: `Debugger.enable` on the page target, toggle Break, click `+`, expect `Debugger.paused`; then `Debugger.resume` and expect the panel to answer again (Q1).
- Inspector edit with Break on: no `Debugger.paused`, one console line (§3.3).
- Unavailable row: `aria-disabled="true"` and `title` starts with "<prop> is not observed yet".
- Detach (`if.bind` off or navigation): toggles show Off/Unavailable, live region text matches §4.5, and a later write logs nothing.
- Keyboard path from §5.

---

## 10. Open questions

- Q1 (Architect): does `chrome.devtools.inspectedWindow.eval` answer while the page is paused at our `debugger`, or does it queue? If it queues, the panel's periodic refresh must not pile up calls during a pause. §4.6 assumes "keep content, catch up after resume".
- Q2 (PO): two instances of the same component log the same `[Aurelia] counter.count:` prefix. Acceptable for v1, or add the instance id (`counter#aui-7.count`) when the name is ambiguous?
- Q3 (PO): should an unobserved property be made watchable by creating its observer (`observerLocator.getObserver`), which turns it into a getter/setter on the instance? This changes the app object, so the spec says no and shows "not observed yet".
