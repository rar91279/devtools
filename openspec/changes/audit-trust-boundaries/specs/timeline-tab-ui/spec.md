## ADDED Requirements

### Requirement: Docs link only to Aurelia docs
An error row's Docs link SHALL be set only from an `https://` URL on an Aurelia docs host that Aurelia 1 or 2 error messages use; any other URL in the message SHALL give no Docs link.

#### Scenario: Aurelia docs URL [unit]
- **WHEN** an error message holds an AUR code and an Aurelia docs URL
- **THEN** the row's `detail.docs` is that URL

#### Scenario: Other URL [unit]
- **WHEN** an error message holds `https://evil.example/x`
- **THEN** the row has no `detail.docs` and the Event section shows no Docs link
