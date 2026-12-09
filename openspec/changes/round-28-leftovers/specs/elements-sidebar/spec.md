## ADDED Requirements

### Requirement: Star from the Elements pane
A star set with the Elements pane's Star button SHALL be the same star the panel reads: the panel's tree marks the component starred and `is:starred` finds it.

#### Scenario: Star in the pane, find in the panel [e2e]
- **WHEN** the user stars `user-card` in the Elements pane on either fixture and searches `is:starred` in the panel's Components tab
- **THEN** only `user-card` rows and their ancestors are shown, and the pane's button has `aria-pressed` true
