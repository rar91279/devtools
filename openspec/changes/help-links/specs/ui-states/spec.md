## MODIFIED Requirements

### Requirement: Not-found notice gives next steps
The `not-found` notice SHALL read heading "No Aurelia app on this page yet" and text "It is picked up automatically when it starts.", followed by a list of next steps and a link "Troubleshooting" to https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html. `not-found-reload`, `disabled` and `invalidated` keep their texts.

#### Scenario: Panel notice [unit]
- **WHEN** the panel shows the `not-found` state
- **THEN** the heading, the text, both list items and the "Troubleshooting" link are rendered

#### Scenario: Link follows the docs version [unit]
- **WHEN** the link target is compared with `docs/antora/antora.yml`
- **THEN** it contains the version that file names
