## ADDED Requirements

### Requirement: Spacing scale
`tokens.css` SHALL define `--space-1` 2px, `--space-2` 4px, `--space-3` 8px, `--space-4` 12px and `--space-5` 16px, and every margin, padding, gap and inset in the extension's other CSS files SHALL use one of them, `0` or `1px`.

#### Scenario: No raw spacing [unit]
- **WHEN** the spacing check reads every CSS file under `src/` except `tokens.css`
- **THEN** it finds no spacing declaration with another px value

### Requirement: Spacing reflects hierarchy
Sections SHALL be `--space-4` apart with body padding `--space-2` `--space-3`; groups inside a section `--space-3` apart; controls in a bar `--space-2` apart; nested content indented `--space-4` per level; notices and empty states padded `--space-5`.

#### Scenario: Inspector groups [e2e]
- **WHEN** the Reactivity row `value` of `counter` is expanded in the panel
- **THEN** the computed gap between its "Comes from" and "Reacts here" groups is 8px and its groups are indented 12px from the row name
