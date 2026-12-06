## ADDED Requirements

### Requirement: Aurelia's own messages checkbox
Both Messaging views SHALL share one checkbox "Include Aurelia's own messages", unchecked by default and remembered, that shows or hides `au:` and `i18n:` messages and the framework channels group.

#### Scenario: Default hides framework messages [unit]
- **WHEN** the Subscribers view opens with default settings
- **THEN** no `au:router:*` row is in the tree, and checking the box brings the group back

### Requirement: Pause and Resume in words
The Messages view SHALL have a text toggle "Pause" / "Resume" (`aria-pressed`) and a "Clear" button named "Clear the message log".

#### Scenario: Pause [unit]
- **WHEN** the user activates "Pause"
- **THEN** the button reads "Resume", has `aria-pressed="true"` and "Message recording paused" is announced

## REMOVED Requirements

### Requirement: Framework channels chip
**Reason**: A chip that did not show its state (W16); replaced by a labelled checkbox.
**Migration**: Check "Include Aurelia's own messages".
