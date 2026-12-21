## ADDED Requirements

### Requirement: Star title says its scope
The Star toggle's title SHALL read "Star every <name> on this site" or "Unstar every <name> on this site"; its accessible name SHALL stay "Star <name>".

#### Scenario: Title [unit]
- **WHEN** `user-card` is selected and not starred
- **THEN** the Star title reads "Star every user-card on this site" and the accessible name "Star user-card"

## MODIFIED Requirements

### Requirement: Starred components
The inspector header SHALL offer a Star toggle (`aria-pressed`, accessible name "Star <name>", title "Star every <name> on this site" / "Unstar every <name> on this site") in the panel and the Elements pane; stars SHALL be kept per inspected origin and component name in the extension's local storage, at most 200; every tree row of a starred component SHALL carry a ★ badge with the word "starred".

#### Scenario: Toggle and badge [unit]
- **WHEN** the user presses Star on `user-card`
- **THEN** the button's `aria-pressed` is true, the store for the origin holds `user-card`, and `user-card` rows carry the starred badge

#### Scenario: Cap [unit]
- **WHEN** a 201st name is starred
- **THEN** the oldest name is dropped

#### Scenario: Stars survive reopening DevTools [e2e]
- **WHEN** the user stars `user-card` on either fixture, closes and reopens DevTools and searches `is:starred`
- **THEN** only `user-card` rows (and their ancestors) are shown
