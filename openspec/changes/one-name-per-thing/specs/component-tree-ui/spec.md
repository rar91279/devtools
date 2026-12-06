## ADDED Requirements

### Requirement: Badges in plain words
Template controller rows SHALL show no kind badge; a repeat SHALL show "<n> items"; custom attributes "attribute" (title "Custom attribute"); containerless components "no host element" (title "Renders without a host element"); components in a shadow root "shadow DOM" (title "Rendered inside a shadow root"). Tree search SHALL match the new and the old words.

#### Scenario: Badges [unit]
- **WHEN** `badgesOf` runs for a containerless component in a shadow root and for a repeat with 2 views
- **THEN** the badges read "no host element" and "shadow DOM", and "2 items"

### Requirement: Activating badges
A row whose activation is still running SHALL show "activating <s> s" (one decimal, updated every second) with the title "Still activating after <s> s. A lifecycle hook (binding, attaching, loading …) is waiting.", or "activating" with the title "Still activating." when the start is unknown. Promise branch badges keep "pending", "resolved" and "rejected".

#### Scenario: Activating then settled [e2e]
- **WHEN** the user clicks the fixture's "Show slow panel" and then "Finish loading"
- **THEN** `slow-panel` shows an "activating" badge, which is gone after the click

### Requirement: Still activating toggle
The Components toolbar SHALL show a toggle "Still activating (<n>)" (`aria-label` "Show only components that are still activating", `aria-pressed`) only while at least one row is activating; on, the tree SHALL show those rows and their ancestors. When the last one settles the toggle SHALL turn off and go. On Aurelia 1 it SHALL never render.

#### Scenario: Nothing activating [unit]
- **WHEN** no row is activating
- **THEN** there is no "Still activating" toggle

#### Scenario: Filter keeps ancestors [unit]
- **WHEN** the toggle is on and only `slow-panel` is activating
- **THEN** the tree shows `slow-panel` and its ancestors only

### Requirement: Component count in words
The Components toolbar SHALL show the count as "<n> components" ("1 component"), and the tree search field SHALL have the `aria-label` "Find component".

#### Scenario: Count [unit]
- **WHEN** the tree has 32 components
- **THEN** the toolbar reads "32 components"

## REMOVED Requirements

### Requirement: Badges in words
**Reason**: Replaced by "Badges in plain words" (no "template", plain words for containerless and shadow).
**Migration**: None.

### Requirement: Pending badges
**Reason**: Replaced by "Activating badges" ("pending" is kept for promise branches only).
**Migration**: None.

### Requirement: Pending only toggle
**Reason**: Replaced by "Still activating toggle", shown only when it can act.
**Migration**: None.
