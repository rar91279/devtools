## ADDED Requirements

### Requirement: Values read again on return keep their type
When a surface is shown again and the selected component's values are read again, an object, array, Map or Set row SHALL stay expandable with its own type; only its preview may change. Aurelia 1 and Aurelia 2.

#### Scenario: Object row after returning [unit]
- **WHEN** `getPropertySnapshot` reads a component with an array `items`, an object `tree` and a string `label`
- **THEN** the rows have types `array`, `object` and `string`

### Requirement: Header More actions menu keys
Opening the inspector header's More actions menu SHALL move focus to its first visible item. ArrowDown, ArrowUp, Home and End SHALL move between visible items. Escape SHALL close the menu, return focus to the More actions button and SHALL NOT reach DevTools (no Console drawer). Focus leaving the menu for anything but its button SHALL close it.

#### Scenario: Keyboard and Escape [unit]
- **WHEN** the user clicks More actions, presses ArrowDown and then Escape
- **THEN** focus moves from the first to the second item, the menu closes, focus is on More actions and the Escape event does not reach `document`

#### Scenario: Escape in real DevTools [e2e]
- **WHEN** More actions is opened on `counter` in the Aurelia panel (v2 and v1) and a trusted Escape is pressed
- **THEN** the menu closes, focus is on More actions and the DevTools Console drawer stays closed

### Requirement: Editor hand-over without an answer is visible
When Open in editor or Open template in editor hands a link to the editor and gets no answer back (a result that is not "Opened …"), the message SHALL show under the inspector header for 6 seconds, in addition to the announcement.

#### Scenario: Sent to the editor [unit]
- **WHEN** Open in editor answers "Sent src/user-card.ts:2 to your JetBrains IDE. … The path is copied."
- **THEN** that text shows under the header, no error notice shows, and it is gone after 6 s; an "Opened …" answer shows nothing
