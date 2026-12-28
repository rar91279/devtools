## MODIFIED Requirements

### Requirement: Keys in the graph and in More actions
While the reactivity graph is open, only its buttons SHALL have keys. In the inspector Alt+L (Log to console) and Alt+S (Show in Services) SHALL work while their menu "More actions" is closed, and Alt+E, Alt+O and Alt+Shift+O also in a pane so narrow that their buttons stand in that menu. In Services Alt+L SHALL log the selected created service while its menu is closed.

#### Scenario: Reactivity graph [unit]
- **WHEN** the graph is open with the details of a getter and the user presses Alt+O
- **THEN** the getter opens in Sources, not the component's class
