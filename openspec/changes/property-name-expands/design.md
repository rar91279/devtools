## Context

HEAD `0ecfd033`. `src/sidebar/components/property-list.html:13-22`: the disclosure `<button>` (`tabindex="-1"`, `aria-label="Toggle <name>"`, `aria-expanded`) calls `toggleExpand(row.property)`; the name is a plain `<span class="property-name">` with no click handler. `property-list.ts:302` `onValueClick(row)` edits an editable value and otherwise calls `toggleExpand`; `toggleExpand` (`:684`) returns when `!property.canExpand`. Group rows (`isGroup: true`, `:240`) carry `canExpand` too. The spec (`component-live-state` "Single click edits a value") says today that a click on the key does not start editing; it says nothing about toggling.

Users of `property-list` (grep `property-list` in `.html`): `inspector-view.html` (Elements pane, panel Components, Sources pane), `plugin-content.html`, `services-tab.html`, `store-tab.html`, `messaging-tab.html`, `timeline-tab.html`.

## Verify first

1. Unit, failing first (`tests/property-list.spec.ts`, `createFixture`, `tasksSettled`): an object row; click its `.property-name`; `aria-expanded` of its disclosure becomes "true"; click again, "false". Compare attributes, never DOM elements.
2. Unit: a primitive editable row; click its name: no editor opens, nothing toggles. Click its value: the editor opens (unchanged).
3. Unit: a group row; click its name: it toggles.
4. Unit: with a non-collapsed text selection inside the name (`window.getSelection()` stub or a real range in happy-dom), the click does not toggle.
5. Check that no other handler listens to clicks on `.property-name` (search the `.ts` and the row `click` handlers, for example a row-level `click.trigger` for focus or a not-yet-read Computed "Read <name>" control), and that a name click still focuses the row as before.

## Decisions

**D1 Name click toggles.** `<span class="property-name" click.trigger="onNameClick(row)">`; `onNameClick` returns when `!row.property.canExpand` or when the selection is not collapsed, else calls `toggleExpand(row.property)`. The arrow button stays the accessible control; the name gets no role or tabindex (keyboard users already have ArrowRight, ArrowLeft and Enter on the row), so the accessibility tree does not change.

**D2 Cursor.** `.property-row .property-name.expandable { cursor: pointer; }` through a class on expandable rows (`row.property.canExpand ? 'expandable' : ''` added to the existing class binding; the template compares directly, no method call). No hover colour, no underline (noise rule).

**D3 Shared component.** One change in `property-list` covers every surface; no surface-specific code.

**D4 Aurelia 1 parity.** The property list is the same for both versions.

## Copy

None. The arrow's `aria-label` "Toggle <name>" stays.

## Risks

- A user who clicks a name to select it for copy: covered by D1 (a drag selection does not toggle; a double-click selects the word and toggles twice, so the row ends where it started).

## Verify results

1. Done: `tests/property-list.spec.ts` "name click" toggles an object row, `aria-expanded` "true" then "false", no editor. It failed before the change.
2. Done: a name click on an editable string row opens no editor and adds no row; a value click still opens the editor.
3. Done: a group row (`[0 … 99]` inside an array) toggles on a name click.
4. Done: with a real happy-dom range over the name, the click does not toggle; the test fails when the selection check is removed.
5. No other click handler sits on `.property-name` or on the row (`property-list.html` has `focus`, `mouseenter`, `mouseleave` and `keydown` on the row, `click` only on the arrow and the value). The row stays the focus target as before, since the name has no tabindex. The computed "Read <name>" control lives in `inspector-view.html`, not in the property list, and is untouched.

Note on the Risks line: in Chrome the second click of a double-click finds the word already selected, so it does not toggle; a double-click on a name opens the row once and selects the name. That matches a single click and keeps copying possible.

## UX review

Reviewed against docs/team/design-constraints.md and the noise rule: approve.
- No new visible text, badge or button; the only visual change is the pointer cursor on expandable names, which tells a mouse user the name is clickable, like the Chrome DevTools Console object tree.
- No hover colour or underline, so the dotted underline of not-observed names keeps its single meaning.
- Accessibility tree unchanged: the arrow keeps `aria-label` "Toggle <name>" and `aria-expanded`; keyboard users keep ArrowRight, ArrowLeft and Enter on the row.
- Same behaviour in every surface through the shared component; Aurelia 1 and 2 alike.
