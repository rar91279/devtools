## ADDED Requirements

### Requirement: Freer look on the Overview only
The Overview MAY use larger type, rounded tiles, the logo and a quiet gradient of the accent. Every such rule SHALL be in `overview-tab.css` under classes that start with `overview-`. Text SHALL reach 4.5:1 in both themes, and forced colours SHALL show no gradient. All other tabs SHALL keep the DevTools look.

#### Scenario: No leak [unit]
- **WHEN** the panel styles are read
- **THEN** no rule outside `overview-tab.css` uses a gradient background for decoration or an `overview-` class
