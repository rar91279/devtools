## ADDED Requirements

### Requirement: Badges in words
Tree badges SHALL read "template" for template controllers (title "Template controller: adds, removes or repeats views (if, repeat.for, with, promise …)"), "attribute" for custom attributes (title "Custom attribute") and "shadow" for components in a shadow root (title "Rendered inside a shadow root"); `containerless` SHALL have the title "Renders without a host element". Tree search SHALL match the badge text and its word.

#### Scenario: Template badge [e2e]
- **WHEN** the panel shows the v2 fixture tree with template controllers shown
- **THEN** the `if` row's badge reads "template"

#### Scenario: Badge titles [unit]
- **WHEN** `badgesOf` runs for a custom attribute in a shadow root
- **THEN** the badges read "attribute" and "shadow" with their titles
