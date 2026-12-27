## MODIFIED Requirements

### Requirement: Detection state precedence
The sidebar SHALL show exactly one detection state, chosen in this order: extension reloaded, disabled, detected, not detected without pre-hook (variant B), not detected with pre-hook (variant A), detecting.

#### Scenario: Opted-out page never shows variant B
- **WHEN** the detection reply is `{ state: 'disabled', hasPreHook: false }`
- **THEN** the sidebar shows the "disabled" notice and not the reload notice

#### Scenario: Variant A
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: true }`
- **THEN** the sidebar shows "No Aurelia app on this page yet" with "It is picked up automatically when it starts.", the checks list (without the iframe check when the page has no iframe with an app), a "Troubleshooting" link, and no reload button

#### Scenario: Variant B
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: false }`
- **THEN** the sidebar shows "No Aurelia app detected" with text saying the extension was not active when the page loaded, and a `Reload page` button

#### Scenario: Detected wins over not-found
- **WHEN** the reply is `{ state: 'detected', version: 2, hasPreHook: false }`
- **THEN** the sidebar shows the detected view
