## Context

Code read on HEAD `eea83f81`. Contracts: architecture section 4 is not touched (no new pull or push; entries call existing view-model methods). No `types.ts` addition.

- `src/panel/panel-app.ts`: `onKeydown` (capture phase on `window`) handles Alt+[ / Alt+] by `event.code`; `barTabs` are the tabs the page can use; `activeTab`; `selectComponent(componentId)` selects through the Components tab; `componentsTab` is the mounted tab.
- `src/sidebar/devtools-shell.ts`: `onShortcut` handles ?, Alt+P (`togglePicker`), Alt+H (`toggleHoverHighlight`), Alt+U (`toggleUpdateHighlight`); `openSettings(fieldId)` with `SHORTCUTS_FOCUS` opens the shortcut list.
- `src/shared/shortcuts.ts` `SHORTCUTS`, kept equal to `shortcuts.adoc` by `tests/shortcuts.spec.ts`.
- Components tab: the tree snapshot (`ComponentNode[]`, filtered to the selected frame by `inFrame`).

## Verify first

Real DevTools e2e (`e2e/helpers/devtools-cdp.ts`), both fixtures: focus the Aurelia panel outside a text field, press Control+K, and check that a capture-phase `keydown` listener in the panel saw `key === 'k'` with `ctrlKey`, and that DevTools still shows the Aurelia panel (no DevTools command took the key). Record the result in Results. If DevTools takes Ctrl+K, use Alt+K (matched by `event.code === 'KeyK'`, like Alt+P) and update every text in this change.

## Decisions

**D1 Key.** Ctrl+K / Cmd+K (`(ctrlKey || metaKey) && !altKey && !shiftKey && event.key.toLowerCase() === 'k'`), also inside text fields (no text editing uses it), not while Settings is open. `preventDefault` and `stopPropagation` only when handled. Pressing it again while open closes the palette.

**D2 Entries.** Built when the palette opens, not kept up to date while open (a list that moves under the cursor is worse than one that is a moment old):
- `{ group: 'Tabs', label: 'Go to <label>', run: () => showTab(id) }` for `barTabs` (focuses the tab, so the focus is not left in a hidden tab panel);
- `{ group: 'Actions', ... }`: "Start the picker" / "Stop the picker", "Hover highlight on" / "off", "Track updates on" / "off" (label from the current state), "Settings", "Keyboard shortcuts"; actions that the page cannot use right now (picker while no app is detected) are left out, matching their disabled buttons;
- `{ group: 'Components', label: '<name>', detail: '<frame label>' when not the top frame, run: () => { activeTab = 'components'; selectComponent(id) } }` from `componentsTab.paletteRows()`, which walks the frame-filtered snapshot once (iterative, no recursion limit) and returns `{ id, name }`. With 5,000 rows this is one array walk per open.

**D3 Filter.** The query splits on spaces; an entry matches when every part is a substring of `group + ' ' + label` (lowercased once per open). At most 50 rows are rendered; a line "<n> more, type to narrow" follows when more match. Empty query: Tabs and Actions, then the first components.

**D4 Component.** `command-palette` (panel only, own `command-palette.css`, registered in `src/panel/main.ts`): bindables `entries` and `close`. Markup: a `role="dialog"` with `aria-modal="true"` and `aria-label="Run a command"`, an `input` with `role="combobox"`, `aria-expanded="true"`, `aria-controls` the list, `aria-activedescendant` the active row, placeholder "Type a tab, action or component"; a `role="listbox"` of `role="option"` rows with `aria-selected`; group words as a muted prefix in the row, not as separate focus stops. Click runs a row. The active index lives on the view model; the template compares `$index === activeIndex` (Aurelia observes only what the template touches). Escape and running an entry close it and return focus to the element focused before it opened. Styling with tokens only (`--space-*`, DevTools colours, the Aurelia magenta only for the active row marker); placed at the top centre of the panel with a container-query width.

**D5 Words.** Shortcut row: `{ keys: 'Ctrl+K / Cmd+K', where: 'Panel', action: 'Run a command: go to a tab, run a panel action or select a component' }`, placed after the Alt+[ row; same row in `shortcuts.adoc`.

## Results

- Verify first (`e2e/tests/command-palette-devtools.spec.ts`, real DevTools, Aurelia 2 and Aurelia 1 fixtures): with the Timeline tab button focused, a trusted Control+K reached a capture-phase `keydown` listener in the panel with `key === 'k'` and `ctrlKey`, and DevTools still showed the Aurelia panel. Key chosen: **Ctrl+K / Cmd+K**; Alt+K not needed.
- The palette restores the focus in `detaching` only while the focus is still inside it (or on the body), so an entry that moves the focus (Go to, a component row) keeps that focus.
- `paletteRows()` walks the tree items the Components tab shows (raw, without the observation proxy), skips hidden rows, frame rows and the "more frames" row, and names a row inside an iframe by its frame row's label.

## Risks

- DevTools may claim Ctrl+K in a later Chrome; the e2e "Verify first" check stays in the suite and fails visibly if it does.
- A tree of many thousand rows: the walk is per open and the render is capped at 50 rows.
