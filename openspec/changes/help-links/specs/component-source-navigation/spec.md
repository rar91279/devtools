## MODIFIED Requirements

### Requirement: Navigation errors
A result of `false` or a `HookCallError` (per `isHookCallError`) from Reveal, Open or Scroll SHALL render an inline `.notice-error` (`role=alert`) under the inspector header with a sentence that names the reason and one next step, followed by a "Why?" link to the published Troubleshooting page, the same target as the not-found notice. The notice SHALL clear on the next selection.

#### Scenario: Cleared on the next selection
- **WHEN** a navigation error notice is shown and the user selects another component
- **THEN** the notice is gone

#### Scenario: Why target [unit]
- **WHEN** a navigation error notice is shown
- **THEN** "Why?" links to the not-found notice's Troubleshooting target in a new tab
