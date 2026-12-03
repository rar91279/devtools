## ADDED Requirements

### Requirement: Inspector shortcuts inactive in hidden tabs
The inspector's window-level Alt+E, Alt+O and Alt+S SHALL do nothing while the inspector is inside a hidden panel tab, so the visible tab can give these keys its own meaning. They SHALL work again as soon as that tab is shown. The sidebar, which has no tabs, keeps its behaviour.

#### Scenario: Hidden inspector ignores Alt+O
- **WHEN** the Components tab has a selected component but its tab panel is `hidden` because the Router tab is shown, and Alt+O is pressed (unit test)
- **THEN** the inspector does not call `openInSources`

#### Scenario: Shown again
- **WHEN** the user switches back to the Components tab and presses Alt+O (unit test)
- **THEN** the inspector calls `openInSources` once
