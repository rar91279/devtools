# UX spec: Console references (`console-references`)

Owner: UI/UX. Status: input for the `console-references` OpenSpec change (analysis A1, roadmap "Next: inspired by Angular DevTools" #1). Binding together with `../design-constraints.md` (DC), `../architecture.md` (ARCH) and `aurelia-panel-shell.md` (SHELL). Where this file is silent, DC wins.
Angular equivalent: `$ng0..$ng4` (`set-console-reference.ts`, capacity 5) and the "Log to console" actions.
Scope: both surfaces. Selection in the panel tree **and** in the Elements sidebar feeds the same five page globals, because the user ends up in the Console either way.

Most of this feature is in the page, not in our UI. The UI surface is small on purpose: one hint on the selected component, one row action, one shortcut. No new component, no new tab, no setting.

---

## 1. Acceptance -> UX decision map

| # | Acceptance (analysis A1) | Where specified |
|---|---|---|
| A1 | Select `counter`, then `app`: `$au0` is `app`'s view-model, `$au1` is `counter`'s | §2.1 |
| A2 | Re-selecting a component moves it to `$au0`, no duplicate; capacity 5 | §2.1 |
| A3 | Tree row shows `== $au0` on selection or hover | §3.1 |
| A4 | "Log to console" on `count` puts the value in the page console | §3.3, §3.4 |
| A5 | Opt-out flags: globals not defined | §4.4 |
| A6 | v1 works through `element.au.controller.viewModel` | §4.5 |

---

## 2. Page-side behaviour (what the user sees in the Console)

### 2.1 The `$au0..$au4` globals

- `$au0` is the view-model of the component selected last, in either surface. `$au1..$au4` are the four before it, most recent first.
- A selection only counts when it lands on a component (tree click, keyboard selection in the tree, picker, Elements `$0` follow, breadcrumb, cross-tab "Select in Components"). Selecting the same component again moves it to `$au0` and removes its older slot (no duplicates). The list is capped at 5.
- The globals are getters on `window` that resolve the `aui-N` id through the WeakRef registry at read time. A detached or collected component reads as `undefined`; the slot is not compacted, so `$au2` keeps meaning "three selections ago".
- They are view-models (what `$0` would be for a DOM node), not controllers. Typing `$au0.` in the Console must autocomplete the user's own fields, which is the whole point.
- `$au` without a digit is **not** defined: Aurelia uses `node.$au` for its own refs and a bare global would confuse people reading the docs.

### 2.2 "Log to console" output

One `console.log` call in the page, so the Console shows a live, expandable object and offers "Store as global variable" itself:

```
[Aurelia] <counter>.count  3
[Aurelia] <counter>  ▶ Counter {count: 3, step: 1, …}
[Aurelia] Services › AuthService.user  ▶ {id: 4, name: "Ana"}
[Aurelia] Store default › user.profile  ▶ {theme: "dark"}
```

- Format: `console.log('%c[Aurelia]%c ' + label, prefixStyle, '', value)`. The prefix style is `color:#c8017f;font-weight:600` (the Aurelia magenta; it is in the page, so our tokens do not apply). The label is plain text.
- `value` is the **live object** read in the page at click time, never the serialized copy the panel holds. Primitives log as primitives.
- Labels: inspector rows `<element-name>.path.to.key`; Services `Services › <Registration>.path`; Store `Store <name> › path`. The path is the row's path from the root of its section, joined with `.` (array indices as `[i]`).
- No `console.group`, no stack trace, no `console.dir`. One line per action.

---

## 3. Panel and sidebar UI

### 3.1 Reference hint on the tree row (panel)

The selected row shows its slot as a muted suffix, like Chrome Elements shows `== $0`:

```
| v app                                       |
|     > nav-bar                               |
|     v counter                    == $au0    |   <- selected row (--bg-selected)
|         counter-step                        |
|     > user-list                  == $au2    |   <- hovered row that holds a slot
```

- Selected row: always shows `== $au0` (it is `$au0` by definition once the selection settles).
- Hovered or keyboard-focused row: shows its slot if it holds one (`$au1..$au4`); otherwise nothing.
- Text: `--font-code`, `--size-code`, `--text-muted`, right-aligned in the existing badge column, after the kind badges, never truncating the name first (the hint hides before the name ellipsizes; see §5).
- `title` on the hint: "Use $au0 in the Console to access this component". The hint itself is `aria-hidden="true"`; the slot goes into the row's accessible description instead (§6).
- Rendered through `tree-view`'s existing badge mechanism (`row.badges`), with the slot looked up from a keyed map (`consoleSlots[node.id]`) so Aurelia observes it (CLAUDE.md). No new tree component.

### 3.2 Reference hint in the inspector header (both surfaces)

The Elements sidebar has no tree, so the hint also lives in the inspector header, under the title, in the existing muted second line slot (where `context-note` goes):

```
+-----------------------------------------------------+
| counter  custom element          [<>][{}][⧉][>_]    |
| == $au0 in the Console                              |   <- --text-muted, --size-code
+-----------------------------------------------------+
| v Bindables                                       2 |
|     step       : 1                          [⧉][>_] |
| v Properties                                        |
|     count      : 3                          [⧉][>_] |
```

`[>_]` is the new "Log to console" icon button. The header one logs the whole view-model (`[Aurelia] <counter>`).

### 3.3 "Log to console" row action

Added to `property-list` next to the existing copy action, same markup and CSS (`.row-action`, 18x18, `opacity: 0` until row hover, `:focus-visible`, or the confirmed state).

```
| count      : 3                                       [⧉][>_] |
                                                         ^   ^ Log to console (new)
                                                         Copy value (existing)
```

- Icon: inline SVG prompt glyph (`>` plus underscore), 11x11, `currentColor`, `aria-hidden`.
- `title` "Log to console (Alt+L)", `aria-label` "Log <name> to console", `aria-keyshortcuts="Alt+L"`.
- Shown when the host passes a new bindable `loggable` (mirrors `copyable`). Hosts that set it: inspector sections Bindables, Properties, Computed, Context; Services State; Store state tree. Not on Lifecycle, DI, Route or Template rows (they are descriptions, not values).
- Nested rows log the nested value with its full path (§2.2).
- Feedback: on success the icon swaps to the check mark and turns `--ok` for 1.5 s (same as `.row-action.copied`, reuse the class name or a shared `.confirmed`). The polite live region says "Logged count to console". There is no toast and no auto-switch to the Console panel: switching panels uninvited is hostile, and the user may have the Console drawer (Esc) open already.

### 3.4 Keyboard

| Keys | Where | Action |
|---|---|---|
| Alt+L | Inspector, focus on a property row | Log that row's value |
| Alt+L | Inspector, focus anywhere else in the visible tab or pane | Log the selected component's view-model |
| Alt+L | Services tab, focus on a State row / Store tab, focus on a state row | Log that row's value |

Clash check (Windows/Linux and macOS):

- Chrome: Alt+L is not bound (Chrome uses Alt+F/Alt+E for the menu, Alt+D for the omnibox, Alt+Home, Alt+Left/Right). On macOS Option+L types `¬`; match on `event.code === 'KeyL'` like the existing Alt+E/O/S handlers, so layout and dead keys do not matter. Not a text field: skip the shortcut when focus is in an `input`, `textarea` or `[contenteditable]` (the property editor, search, Evaluate), so typing `¬` still works there.
- DevTools: Alt+L is not a DevTools shortcut. Ctrl+L (Console clear, and our Timeline clear) is untouched.
- Ours: Alt+P/E/O/H/S, Alt+C (Router), Alt+Enter (Timeline), Ctrl+[/], Ctrl/Cmd+E/L/F/K, Shift+R, Shift+Enter: no overlap. Alt+L is free in every tab. The handler follows the inspector's `onShortcut` pattern: `altKey` and no Ctrl/Meta/Shift, `event.code`, `preventDefault()` only when it acted.
- Lesson 2: the handler is on `window` of the panel or pane document (not on the row), so it works wherever focus is in the visible tab. The row case is decided from `document.activeElement.closest('.property-row')`.
- Property rows already have roving focus (Up/Down, Enter/F2 to edit); the row action buttons stay `tabindex=-1` and are not extra tab stops. Alt+L is the keyboard path to them.

Add the row to the user guide's shortcut table: `Alt+L | Inspector, Services, Store | Log the focused value, or the component, to the console`.

---

## 4. States

| State | Behaviour |
|---|---|
| Default | §3.1 to §3.3. |
| Empty (no selection) | No hint, no header button. Alt+L does nothing (no live region message). The globals keep their old slots. |
| Loading (inspector refreshing, DC §7 dimmed) | Row actions stay enabled: they log the live page value, which is newer than what the dimmed row shows. |
| Error: component detached | `$auN` read returns `undefined`. Log on a row or header of a detached component shows the existing header `notice-error` "Component is no longer attached. Select it again." and does not log. |
| Error: path gone | The row's path no longer resolves (property deleted, array shrank): log `undefined` with the label, and say "count no longer exists" in the live region. Do not throw in the page. |
| Error: eval failed (page navigating, extension reloaded) | The existing invalidated or not-connected `state-notice` takes over the surface; nothing feature-specific. |
| Stale (DC §7) | Same as detached. |

### 4.4 Opt-out and hidden refs

- Opted-out page: the surface already shows "Aurelia DevTools is disabled on this page"; the hook never defines `$au0..$au4`, and the hints and buttons do not render.
- `refs.hideProp = true`: the `aui-N` registry still resolves (it does not depend on `$au`), so the feature works unchanged.
- A page that already owns a `$au0..$au4` global (own data property not created by us): leave it alone, do not define that slot, and drop the hint for that slot. The Log action still works (it does not go through the globals).

### 4.5 Aurelia 1

Same behaviour; the view-model comes from `element.au.controller.viewModel`. No "Not supported" note.

---

## 5. Narrow widths

- Tree pane below ~240px: the `== $auN` hint hides first (container query on the tree pane), the name keeps the space. The header line in §3.2 still carries the information.
- Elements sidebar at 200px: the header button `[>_]` joins Reveal/Open/Copy in the existing `⋯` More actions menu, as "Log to console  Alt+L".
- Row actions: two 18px buttons fit at 200px because the value already ellipsizes; no change needed.

```
Sidebar, 200px                    Panel tree, narrow
+--------------------------+      +----------------------+
| counter  CE         [⋯]  |      | v app                |
| == $au0 in the Console   |      |   v counter          |  <- hint hidden, row still selected
| v Properties             |      |   > user-list        |
|   count : 3     [⧉][>_]  |      +----------------------+
+--------------------------+
```

---

## 6. Accessibility

- Selected treeitem: `aria-description="Console: $au0"` (and `$auN` for other rows holding a slot), so screen reader users get the hint without the visual suffix.
- Row action: `aria-label="Log <name> to console"`, `aria-keyshortcuts="Alt+L"`. Header button: `aria-label="Log component to console"`.
- Confirmation is never colour only: the icon changes shape (check mark) and the live region announces it.
- Contrast: hint uses `--text-muted` (AA on both themes per DC §3), not `--text-faint`.
- No motion; the 1.5 s confirmed state is an instant swap.

---

## 7. Constraints for implementation

- Reuse: `property-list` (new `loggable` bindable, next to `copyable`), `tree-view` badges, inspector header actions and its `⋯` menu, the existing polite live region, `notice-error`. No new component, no registration in `main.ts` needed.
- Tokens: `--text-muted`, `--ok`, `--bg-hover`, `--font-code`, `--size-code`. No literal colours in our CSS (the magenta in §2.2 is a page console style string, not extension CSS).
- Template logic through getters or keyed maps (`consoleSlots[node.id]`), not method calls that read state (CLAUDE.md).
- The page logs through a hook method (`logValue(componentId | target, path)`); only `sidebar-debug-host.ts` and the panel host call it.
- e2e: the selection globals and the console message depend on the inspected page, so at least one test goes through the real DevTools path (`e2e/tests/store-devtools.spec.ts` pattern), listening to the page's `console` event. The tree hint and Alt+L with focus outside the row can use the panel bridge.
- Tests state the requirement: "after selecting counter then app, `$au1` is counter's view-model", "Alt+L with focus on the tree logs the selected component", "single click selects and sets `$au0`; double click still only reveals".

Out of scope: a settings toggle to turn the globals off (the opt-out covers pages that care), `$au` for services or stores, a "Store as global" action (the Console provides it on the logged object), opening the Console automatically.
