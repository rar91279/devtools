# component-highlight-ui Specification

## Purpose

Defines how DevTools surfaces request page highlights from component rows on hover and focus, the hover-highlight setting, the picker toggle and instruction strip, picked-result handling, and the keyboard shortcuts.

## Requirements

### Requirement: Component rows request a highlight on hover and focus
Every DevTools row that represents a component and has a `componentId` (tree rows, breadcrumb crumbs, in-tree search matches, sidebar search options, timeline rows, active route rows) SHALL request `highlight({ componentId })` on `mouseenter` and on `focus`, including roving-focus moves and `aria-activedescendant` changes. Rows without a `componentId` SHALL request nothing.

#### Scenario: Hovering a tree row
- **WHEN** a Playwright UI test hovers the tree row for a fixture component
- **THEN** the debug host receives `highlight` with that row's `componentId`

#### Scenario: Keyboard focus highlights too
- **WHEN** focus moves to a tree row with ArrowDown
- **THEN** `highlight` is requested with the newly focused row's `componentId`

#### Scenario: Search result and timeline row
- **WHEN** a search result or a timeline row with a `componentId` is hovered or focused
- **THEN** `highlight` is requested with that `componentId`; a timeline row without one requests nothing

### Requirement: Component rows clear the highlight
A highlight source SHALL request `highlight({ componentId: null })` on `mouseleave`, on `blur` unless focus moves to another highlight source, when the row is removed, and before Reveal or Open runs.

#### Scenario: Clear on mouseleave and blur
- **WHEN** the pointer leaves the row, or the row loses focus to a non-source element
- **THEN** `highlight({ componentId: null })` is requested

### Requirement: One shared highlight helper
All highlight sources SHALL use one shared helper, the `highlight-source` custom attribute backed by `HighlightService`, that owns the listeners, the throttle and the setting check. Views SHALL NOT attach their own highlight listeners or call `debugHost.highlight` directly. This applies to rows added by later changes too (timeline rows in `app-timeline-tab`, route rows in `router-tab`).

#### Scenario: Shared helper on every surface
- **WHEN** a unit view test renders the tree, breadcrumb and search list
- **THEN** each row's hover request goes through the same helper instance

### Requirement: Highlight request throttling and precedence
The helper SHALL send at most one highlight eval per animation frame, carrying only the latest requested id (last wins, no delay debounce). When the pointer is on row A and focus is on row B, the overlay SHALL follow A; on `mouseleave` it falls back to the focused row if focus is inside the tree, otherwise it clears.

#### Scenario: Sweeping across rows
- **WHEN** a unit test with a fake `requestAnimationFrame` fires `mouseenter` on 20 rows before one frame runs
- **THEN** exactly one `highlight` eval is sent, with the 20th row's id

#### Scenario: Pointer wins over keyboard
- **WHEN** row B has focus and the pointer enters row A, then leaves A
- **THEN** the requests are A, then B

### Requirement: Clear when the surface hides
When a surface receives the `au-devtools:visibility` `CustomEvent` with `detail.visible === false` on its window, the UI SHALL request `highlight({ componentId: null })` and `stopPicker()`. The event is dispatched on the panel and sidebar windows by `devtools.ts`, as specified by `controller-component-tree`; this capability only adds the listeners.

#### Scenario: Panel hidden
- **WHEN** a unit test dispatches `au-devtools:visibility` with `{ visible: false }` on the panel window with a fake debug host
- **THEN** the host received `highlight(null)` and `stopPicker()`

#### Scenario: Sidebar hidden
- **WHEN** a unit test dispatches `au-devtools:visibility` with `{ visible: false }` on the sidebar window with a fake debug host
- **THEN** the host received `highlight(null)` and `stopPicker()`

### Requirement: Hover highlight setting
The shell's setting `au-devtools.hoverHighlight` (default `true`) SHALL control hover and focus highlighting, read and written only through `readPref`/`writePref` in `src/sidebar/preferences.ts` (no other key, no own try/catch). The shell's existing `[hl]` toggle SHALL be enabled; it, Alt+H and the shell's settings checkbox write that key, and `[hl]` `aria-pressed` reflects it, also after a `storage` event from the other surface. When off, rows send no highlight eval; the picker still draws.

#### Scenario: Setting off disables hover
- **WHEN** `au-devtools.hoverHighlight` is `'false'` and a row is hovered and focused
- **THEN** no highlight eval is sent and `[hl]` has `aria-pressed="false"`

#### Scenario: Toggle writes the shell key
- **WHEN** `[hl]` is clicked in a unit test with `writePref` spied
- **THEN** `writePref` is called with `'au-devtools.hoverHighlight'` and the shell's settings checkbox shows the new value

#### Scenario: Storage throws
- **WHEN** `localStorage` getters throw
- **THEN** `readPref` returns its fallback and hover highlight is on

### Requirement: Picker toggle button
The shell's existing disabled `[pick]` button (panel "Panel actions" toolbar and sidebar toolbar, never hidden in narrow layouts) SHALL be enabled to start and stop the page picker and reflect state with `aria-pressed` and the `.tool-btn.active` style. It SHALL be pressed, with the strip and the announcement, only after the page answered that it picks. Before that Escape, `[pick]` and a hidden surface SHALL still cancel. No second picker button is added.

#### Scenario: Toggle state
- **WHEN** `[pick]` is clicked
- **THEN** `startPicker()` is requested and, once it answered `true`, `[pick]` has `aria-pressed="true"`

#### Scenario: Before the page picks [unit]
- **WHEN** `[pick]` is clicked and `startPicker()` has not answered
- **THEN** `[pick]` is not pressed and nothing is announced; Escape then calls `stopPicker()`, and the late answer changes nothing

### Requirement: Picker instruction strip
While picking, a one-row strip with `role=status` SHALL show "Click a component on the page. Shift+click opens it in the editor. Esc to cancel." and a Cancel button, and the live region SHALL announce "Picker on. Click a component, Esc to cancel". In the panel, the tree row of the component under the pointer gets the hover background and is scrolled into view without taking focus.

#### Scenario: Strip semantics
- **WHEN** the picker starts
- **THEN** a `role=status` strip with a Cancel button is visible and the live region announces the picker-on message

#### Scenario: Tree row follows the pointer [e2e]
- **WHEN** the picker is on in the real DevTools panel and the pointer moves over `shadow-card` in the page, on Aurelia 2 (and on Aurelia 1 over `counter`)
- **THEN** the overlay pushes a `picker-hover` event with that id, only its tree row has the `picker-hover` class (the hover background) and it is scrolled into view with `block: 'nearest'`; the mark clears on pick, Escape, Cancel, page reload and navigation

### Requirement: Shift and click opens the editor
A click with Shift held while picking SHALL select the component and open it in the editor once, as the Editor button does, from the surface that started the picker. When a template controller or a framework element is picked, it SHALL stay selected and the nearest component around it SHALL open. Without Shift nothing SHALL open.

#### Scenario: With Shift [unit]
- **WHEN** the picker was started in the panel and the page reports a pick with Shift
- **THEN** the component is selected and Open in editor ran once for it

#### Scenario: Inside an if [unit, e2e]
- **WHEN** the user clicks plain markup inside an `if.bind` section of `app` with Shift on Aurelia 2
- **THEN** `if` is selected and the class of `app` opens, not the `If` class of Aurelia

#### Scenario: In Chrome [e2e]
- **WHEN** the user starts the picker and clicks `counter` with Shift on both fixtures, the launch stubbed
- **THEN** `counter` is selected and one link to its file was asked for

### Requirement: Picker cancellation
The picker SHALL stop with no selection change on Escape inside DevTools, Cancel, `[pick]` again, Alt+P, or surface hide, and announce "Picker cancelled". If the page reloads while picking, the strip SHALL become an error notice "Picker stopped: page reloaded" and `[pick]` is unpressed.

#### Scenario: Escape in DevTools cancels
- **WHEN** the picker is active and Escape is pressed with focus in the panel
- **THEN** `stopPicker()` is called, `[pick]` has `aria-pressed="false"`, the selection is unchanged and the live region announces "Picker cancelled"

#### Scenario: Page reload while picking
- **WHEN** the inspected page navigates while picking
- **THEN** the strip shows "Picker stopped: page reloaded" as an error notice and `[pick]` has `aria-pressed="false"`

### Requirement: Picking ends with the frame's document
When the document of the selected frame is replaced while Pick is on, picking SHALL end as it does when the page reloads.

#### Scenario: Frame reloads while picking [unit]
- **WHEN** the selected frame loads a new document while Pick is on
- **THEN** Pick is not pressed any more and the picker of the page is stopped

### Requirement: Picked result delivery by push
`SidebarDebugHost.onRuntimeMessage` SHALL route `picked` events (sent by the hook with the injected push `emit('picked', { componentId })`) from an `au-devtools:events` batch of the inspected `tabId` and the selected frame (`frameId` 0 unless an iframe is selected, see frame-selection), to `consumer.onComponentPicked(componentId)`.

#### Scenario: Pushed pick reaches the UI
- **WHEN** a unit test with streaming on sends a runtime message `{ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'picked', seq: 1, t: 0, payload: { componentId: 'aui-7' } }] } }` from the inspected tab, frame 0
- **THEN** `consumer.onComponentPicked('aui-7')` is called once, and the same message from another `tabId` calls nothing

### Requirement: Picker start reports streaming
The `startPicker` eval SHALL return `{ started: boolean, streaming: boolean }`, where `streaming` is `typeof hook.setStreaming === 'function'` evaluated in the page. The surface that starts the picker does not call `setStreaming` itself (`devtools.ts` does, per `controller-component-tree`), so this is its only streaming check.

#### Scenario: Start eval reports streaming
- **WHEN** a unit test calls `startPicker` on `SidebarDebugHost` with a mocked `chrome.devtools.inspectedWindow.eval`
- **THEN** the evaluated string contains `typeof h.setStreaming === 'function'` and the result is read as `{ started, streaming }`

### Requirement: Picked result pull loop without streaming
Only when the `startPicker` result has `streaming: false` and only while the UI picker is active, `SidebarDebugHost` SHALL pull `getPickedComponentId()` every 250 ms, deliver the first non-null id to `consumer.onComponentPicked` and stop. Picker stop, surface hide and navigation SHALL stop the loop. No pull SHALL run when `streaming` is `true`.

#### Scenario: Pull loop without streaming
- **WHEN** a unit test with fake timers starts the picker, the mocked `startPicker` eval returns `{ started: true, streaming: false }` (hook without `setStreaming`), and the mocked eval of `getPickedComponentId()` returns `null` then `'aui-7'`
- **THEN** `consumer.onComponentPicked('aui-7')` is called once after the second 250 ms tick and no further eval is sent

#### Scenario: No pull loop with streaming
- **WHEN** the mocked `startPicker` eval returns `{ started: true, streaming: true }` and the picker is active for 1 s of fake time
- **THEN** no `getPickedComponentId()` eval is sent

### Requirement: Picked component is selected and focused
When `consumer.onComponentPicked(componentId)` is called, the UI SHALL stop the picker, select the component, expand its ancestors, scroll its tree row into view, make it the roving `tabindex=0` row and focus it (panel) or focus the inspector header (sidebar), and announce "Selected <name>".

#### Scenario: Click selects and focuses the tree row
- **WHEN** a Playwright test starts the picker from the panel and clicks the fixture `counter` component on the page
- **THEN** the `counter` tree row has `aria-selected="true"`, is `document.activeElement` in the panel, and the inspector shows `counter`

### Requirement: Legacy picker is removed
The UI SHALL start the picker only through the hook's `startPicker()`. The page-CSS picker (`aurelia-picker-highlight` class, `aurelia-picker-styles` element, `__aureliaDevtoolsStopPicker`) and the polling of `__AURELIA_DEVTOOLS_PICKED_COMPONENT__` SHALL NOT exist.

#### Scenario: No legacy picker code
- **WHEN** a unit test calls `startPicker` on `SidebarDebugHost`
- **THEN** the eval string calls the hook's `startPicker()`, contains neither `aurelia-picker-highlight` nor `__aureliaDevtoolsStopPicker`, and no polling interval is created

### Requirement: Keyboard shortcuts
While focus is inside the panel or sidebar document, matching on `event.code`: Alt+P toggles the picker, Alt+E reveals the selected component in Elements, Alt+O opens it in Sources, Alt+H toggles hover highlight, and Escape cancels the picker before any other Escape behaviour. Shortcuts SHALL appear in button titles and `aria-keyshortcuts`. The UI MUST NOT bind Ctrl/Cmd+Shift+C or Ctrl/Cmd+Shift+P.

#### Scenario: Alt+P toggles the picker
- **WHEN** Alt+P is pressed twice in the panel
- **THEN** `startPicker()` then `stopPicker()` are requested

#### Scenario: Escape priority
- **WHEN** the picker is active, the search box has text and focus, and Escape is pressed
- **THEN** the picker stops and the search text is unchanged

### Requirement: Highlight failures are silent
If a highlight eval fails or the hook is missing, the UI SHALL show no error. Hover changes SHALL NOT be announced by the live region.

#### Scenario: Hook missing
- **WHEN** the highlight eval returns an exception
- **THEN** no `.notice-error` is rendered and nothing is announced

### Requirement: Inspector shortcuts inactive in hidden tabs
The inspector's window-level Alt+E, Alt+O and Alt+S SHALL do nothing while the inspector is inside a hidden panel tab, so the visible tab can give these keys its own meaning. They SHALL work again as soon as that tab is shown. The sidebar, which has no tabs, keeps its behaviour.

#### Scenario: Hidden inspector ignores Alt+O
- **WHEN** the Components tab has a selected component but its tab panel is `hidden` because the Router tab is shown, and Alt+O is pressed (unit test)
- **THEN** the inspector does not call `openInSources`

#### Scenario: Shown again
- **WHEN** the user switches back to the Components tab and presses Alt+O (unit test)
- **THEN** the inspector calls `openInSources` once

### Requirement: Alt shortcuts ignore typing
Alt+P, Alt+H and Alt+U in the shell and Alt+E, Alt+O and Alt+S in the inspector SHALL do nothing, and SHALL NOT prevent the key's default, while focus is in a text field, text area, select or editable element, so a character typed with Option on a Mac reaches the field.

#### Scenario: Alt+U in a text field [unit]
- **WHEN** Alt+U is pressed while the Evaluate field has focus
- **THEN** Track updates does not toggle and the event is not default-prevented

#### Scenario: Alt+E in a text field [unit]
- **WHEN** Alt+E is pressed while a value editor has focus
- **THEN** Reveal in Elements does not run and the event is not default-prevented
