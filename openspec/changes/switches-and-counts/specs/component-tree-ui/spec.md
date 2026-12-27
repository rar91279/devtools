## MODIFIED Requirements

### Requirement: Badges in plain words
Template controller rows SHALL show no kind badge; a repeat SHALL show "<n> items", or "1 item"; custom attributes "attribute" (title "Custom attribute"); containerless components "no host element" (title "Renders without a host element"); components in a shadow root "shadow DOM" (title "Rendered inside a shadow root"). Tree search SHALL match the new and the old words.

#### Scenario: Badges [unit]
- **WHEN** `badgesOf` runs for a containerless component in a shadow root and for a repeat with 2 views and one with 1
- **THEN** the badges read "no host element" and "shadow DOM", "2 items" and "1 item"
