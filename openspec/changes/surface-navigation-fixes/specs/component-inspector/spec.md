## MODIFIED Requirements

### Requirement: Select parent after a gone component
When Reveal in Elements or Scroll into view fails because the component is gone, the notice SHALL read "This component is no longer on the page." with a "Select parent" button. In the panel it SHALL select the nearest ancestor still in the tree; in the Elements pane it SHALL reveal the nearest ancestor host still on the page in Elements. With no such ancestor it SHALL say "Its parent is no longer on the page either. Select a component on the page.".

#### Scenario: Pane reveals the parent [e2e]
- **WHEN** in the Elements pane, not following the Elements selection, the user selects the `toggled-panel` host, clicks the fixture's Toggle Panel, picks Scroll into view in More actions and then "Select parent" while following again
- **THEN** Elements selects the host of the nearest ancestor component that is still on the page

#### Scenario: Host left the page [unit]
- **WHEN** Scroll into view runs for a component whose host element is no longer connected
- **THEN** the hook answers `{ error: 'gone' }` and does not scroll, so the gone notice is shown

#### Scenario: No parent [unit]
- **WHEN** `selectParent` reports that no parent was found
- **THEN** the notice says "Its parent is no longer on the page either. Select a component on the page."

### Requirement: Header actions in words
The inspector header SHALL show the buttons "Elements", "Sources" and "Editor" with icon and text (accessible names "Reveal in Elements panel", "Open in Sources", "Open in editor"), followed by "More actions" (`⋯`) whose menu holds "Scroll into view", "Log to console", "Copy as JSON" and, in the panel, "Show in Services". The Elements pane SHALL leave out "Elements" and the Sources pane "Sources". Below 260 px inspector width the shown buttons SHALL move into the menu as its first items.

#### Scenario: Pane header [e2e]
- **WHEN** a component is inspected in the Elements pane at the default width
- **THEN** the header shows "Sources" and "Editor" as text and no "Elements"

#### Scenario: Menu items [unit]
- **WHEN** the user opens "More actions" in the panel at 600 px
- **THEN** the menu lists exactly "Scroll into view", "Log to console", "Copy as JSON", "Show in Services"
