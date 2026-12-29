## MODIFIED Requirements

### Requirement: Copy an object as JSON
The copy button of an object, array, Map or Set row SHALL copy pretty-printed JSON built in the page (Maps as objects of their entries, Sets as arrays, functions as `ƒ name`, repeated objects as `"[Circular]"`, at most 1 MB). Values under a key that Hide values matches SHALL be hidden before the text is cut. If the value cannot be serialised, it SHALL copy the preview and title the button "Copied preview (value cannot be serialised)".

#### Scenario: Observed array items
- **WHEN** the fixture `users` array is expanded after its items were bound in a template
- **THEN** row `0` shows `{name: "…", …}` and copying it writes the user as JSON

#### Scenario: Large object with a hidden key [unit]
- **WHEN** an object of more than 1 MB holds `token: { value: 7 }` and is copied
- **THEN** the text has `"token": "[hidden]"` and no `value: 7`
