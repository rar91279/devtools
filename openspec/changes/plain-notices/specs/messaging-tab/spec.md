## ADDED Requirements

### Requirement: No stale version notice
The Messaging tab SHALL NOT say that it supports only Aurelia 2 and SHALL NOT show "Not supported in this version". When the hook cannot read the page's messaging, the tab SHALL show the title "Messaging could not read this page" and the text "Reload the page to read its messages.".

#### Scenario: Aurelia 1 page [unit]
- **WHEN** the Messaging tab opens on an Aurelia 1 page
- **THEN** no text names a version requirement

#### Scenario: Hook cannot read [unit]
- **WHEN** the hook answers that it cannot read the page's messaging
- **THEN** the tab shows "Messaging could not read this page" and "Reload the page to read its messages."
