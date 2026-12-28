## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Picker instruction strip
While picking, a one-row strip with `role=status` SHALL show "Click a component on the page. Shift+click opens it in the editor. Esc to cancel." and a Cancel button, and the live region SHALL announce "Picker on. Click a component, Esc to cancel". In the panel, the tree row of the component under the pointer gets the hover background and is scrolled into view without taking focus.

#### Scenario: Strip semantics
- **WHEN** the picker starts
- **THEN** a `role=status` strip with a Cancel button is visible and the live region announces the picker-on message

#### Scenario: Tree row follows the pointer [e2e]
- **WHEN** the picker is on in the real DevTools panel and the pointer moves over `shadow-card` in the page, on Aurelia 2 (and on Aurelia 1 over `counter`)
- **THEN** the overlay pushes a `picker-hover` event with that id, only its tree row has the `picker-hover` class (the hover background) and it is scrolled into view with `block: 'nearest'`; the mark clears on pick, Escape, Cancel, page reload and navigation
