## MODIFIED Requirements

### Requirement: Open in editor in the inspector header
The inspector header SHALL show "Editor" as an icon and text button directly after "Sources" (title "Open the component class in <program> (Alt+Shift+O)" as "Editor title names the program" says, `aria-label` "Open in editor", `aria-keyshortcuts="Alt+Shift+O"`). Alt+Shift+O (matched by `KeyO`) SHALL run it on both surfaces when focus is not in a text field.

#### Scenario: Shortcut [unit]
- **WHEN** the inspector has focus outside a text field and the user presses Alt+Shift+O
- **THEN** the editor opener is called with the component target

#### Scenario: Shortcut in a text field [unit]
- **WHEN** focus is in the property filter and the user presses Alt+Shift+O
- **THEN** nothing is opened

### Requirement: Lifecycle hook row actions
Each row of the Lifecycle hooks section (it lists only implemented hooks) SHALL have two buttons, `aria-label` "Open <hook> in Sources" (title "Open <name>.<hook>() in Sources") and "Open <hook> in editor" (title "Open <name>.<hook>() in <program>" as "Editor title names the program" says, or the editor's unavailable reason; like every Open in editor, a click then opens Settings at the missing field instead of being disabled). Both buttons SHALL work on Aurelia 1 and 2.

#### Scenario: Only implemented hooks [unit]
- **WHEN** the snapshot has `binding` implemented and `attached` not implemented
- **THEN** only the `binding` row is listed, and it has both buttons
