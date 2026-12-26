## ADDED Requirements

### Requirement: Agent handlers loaded on demand
Handlers that only agent tools use MAY live in `build/hook-plugins.js`, which the first call that needs them loads. Hide values and the switch "Let AI agents change the app" SHALL be applied in `build/hook.js`, after the handler answered. When the script does not arrive, the tool SHALL say that the extension did not answer.

#### Scenario: First call loads the script [e2e]
- **WHEN** an agent reads the component tree on a page whose panel was never opened
- **THEN** the answer is the same as with the panel open, on Aurelia 1 and 2

#### Scenario: Hidden values stay hidden [unit]
- **WHEN** a handler answers a row with the value of a hidden key
- **THEN** the tool's answer holds "[hidden]" in its place
