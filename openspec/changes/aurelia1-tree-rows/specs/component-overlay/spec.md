## ADDED Requirements

### Requirement: Aurelia 1 template controller outline
For an Aurelia 1 template controller the overlay rect SHALL come from a `Range` spanning its first view's `firstChild` to its last view's `lastChild`; with no view there SHALL be no outline.

#### Scenario: v1 repeat [unit]
- **WHEN** a unit test highlights a fake v1 `repeat` controller with two views whose nodes are `<user-card>` elements and `Range.prototype.getBoundingClientRect` is stubbed
- **THEN** the Range starts before the first view's first node and ends after the second view's last node

#### Scenario: v1 if without a view [unit]
- **WHEN** a unit test highlights a fake v1 `if` controller with no view
- **THEN** no outline is drawn
