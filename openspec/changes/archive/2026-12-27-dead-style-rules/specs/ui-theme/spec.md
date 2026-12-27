## ADDED Requirements

### Requirement: Rules of a tab take effect
A tab's own styles SHALL NOT hold a declaration for a toolbar, a sub-tab bar or a text button that a shared rule of the same weight always beats.

#### Scenario: Jump to state [unit]
- **WHEN** the styles of the Store tab are read
- **THEN** they set no background for "Jump to state"

#### Scenario: Bars and buttons of the tabs [unit]
- **WHEN** the unit test reads the tabs' stylesheets and templates
- **THEN** no class that always stands beside `pane-toolbar` or `text-btn` sets a property which that shared class sets too

## MODIFIED Requirements

### Requirement: Text contrast meets WCAG AA
In both themes every text token (`--text`, `--text-muted`, `--text-faint`, `--accent-text`, `--danger`, `--ok`) SHALL have a contrast ratio of at least 4.5:1 against `--bg`, `--bg-toolbar` and `--bg-inset`; `--text` SHALL reach 4.5:1 on the selected-row background composited over `--bg`.

#### Scenario: Token contrast unit test
- **WHEN** the unit token test parses the stylesheet, resolves light and dark values and alpha-composites translucent backgrounds over `--bg`
- **THEN** every listed pair has a ratio >= 4.5 in both themes

#### Scenario: Faint text fixed
- **WHEN** the test reads `--text-faint`
- **THEN** it is `#6b7075` in light and `#8f949a` in dark, and both pass against `--bg-toolbar`
