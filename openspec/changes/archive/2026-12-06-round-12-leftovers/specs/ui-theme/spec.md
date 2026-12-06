## ADDED Requirements

### Requirement: Offsets use the spacing scale
Every `top`, `right`, `bottom` and `left` in the extension's CSS outside `tokens.css` SHALL use a `--space-*` token, `0`, `1px` or a percentage. The disclosure triangle (`.disclosure::before`) is drawn geometry and SHALL be the only exception.

#### Scenario: Offsets are checked [unit]
- **WHEN** the spacing check reads `a { right: 12px; top: 1px; }`
- **THEN** it flags `right: 12px` only

#### Scenario: Whole tree [unit]
- **WHEN** the spacing check reads every CSS file under `src/` except `tokens.css`
- **THEN** it finds no offset with another px value outside `.disclosure::before`
