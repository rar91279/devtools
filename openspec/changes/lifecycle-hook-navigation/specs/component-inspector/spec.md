## ADDED Requirements

### Requirement: Lifecycle hook row actions
Each implemented row of the Lifecycle hooks section SHALL have two buttons, `aria-label` "Open <hook> in Sources" (title "Open <name>.<hook>() in Sources") and "Open <hook> in editor" (title "Open <name>.<hook>() in your editor", or the editor's unavailable reason with `aria-disabled="true"`). Rows that are not implemented SHALL have no buttons. A failed Sources open SHALL show "Could not open <hook> in Sources. Reload the page with DevTools open and try again." with `role=alert` in the section.

#### Scenario: Only implemented hooks [unit]
- **WHEN** the snapshot has `binding` implemented and `attached` not implemented
- **THEN** the `binding` row has both buttons and the `attached` row has none

### Requirement: Open in editor in the inspector header
The inspector header SHALL show "Open in editor" as an icon button directly after Open in Sources (title "Open the component class in your editor (Alt+Shift+O)", `aria-label` "Open component class in editor", `aria-keyshortcuts="Alt+Shift+O"`), with the same availability as the `⋯` menu item. Alt+Shift+O (matched by `KeyO`) SHALL run it on both surfaces when focus is not in a text field. The `⋯` menu SHALL show "Alt+E", "Alt+O" and "Alt+Shift+O" right-aligned next to Reveal in Elements, Open in Sources and Open in editor.

#### Scenario: Shortcut [unit]
- **WHEN** the inspector has focus outside a text field and the user presses Alt+Shift+O
- **THEN** the editor opener is called with the component target

#### Scenario: Shortcut in a text field [unit]
- **WHEN** focus is in the property filter and the user presses Alt+Shift+O
- **THEN** nothing is opened
