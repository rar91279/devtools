## MODIFIED Requirements

### Requirement: Picker instruction strip
While picking, a one-row strip with `role=status` SHALL show "Click a component on the page. Esc to cancel." and a Cancel button, and the live region SHALL announce "Picker on. Click a component, Esc to cancel". In the panel, the tree row of the component under the pointer gets the hover background and is scrolled into view without taking focus.

#### Scenario: Strip semantics
- **WHEN** the picker starts
- **THEN** a `role=status` strip with a Cancel button is visible and the live region announces the picker-on message

#### Scenario: Tree row follows the pointer [e2e]
- **WHEN** the picker is on in the real DevTools panel and the pointer moves over `shadow-card` in the page, on Aurelia 2 (and on Aurelia 1 over `counter`)
- **THEN** the overlay pushes a `picker-hover` event with that id, only its tree row has the `picker-hover` class (the hover background) and it is scrolled into view with `block: 'nearest'`; the mark clears on pick, Escape, Cancel, page reload and navigation
