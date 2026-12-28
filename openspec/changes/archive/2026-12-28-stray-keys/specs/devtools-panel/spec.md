## ADDED Requirements

### Requirement: A used key does nothing else
A key that a list, graph, menu or field of the panel uses SHALL NOT also scroll a pane or reach DevTools.

#### Scenario: Waterfall and creation graph [unit]
- **WHEN** a row of the Waterfall has the focus and an arrow key, Home, End or Space moves or selects, or a cell of the creation graph has it and an arrow key or Space does
- **THEN** the event is prevented

#### Scenario: More tabs menu [unit]
- **WHEN** the More tabs menu is open and the user presses an arrow key, Home, End or Esc
- **THEN** the event is prevented, and Esc closes the menu and does not leave the panel

#### Scenario: Empty Navigate field [unit]
- **WHEN** the Navigate field of the Router is empty and the user presses Esc
- **THEN** the event is prevented and does not leave the panel

#### Scenario: Scroll position in Chrome [e2e]
- **WHEN** Space and ArrowDown are pressed in a Waterfall that is higher than its pane
- **THEN** only the row changes, or the pane scrolls just enough to show it
