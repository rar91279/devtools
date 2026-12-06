## ADDED Requirements

### Requirement: Waterfall colours
`tokens.css` SHALL define `--wf-navigation`, `--wf-component`, `--wf-hook`, `--wf-router`, `--wf-request`, `--wf-template` and `--wf-update` on `:root` and `:root.dark`. Components and Hooks SHALL use the Aurelia magenta family; the others SHALL follow DevTools' Performance colours. Each bar colour SHALL reach 3:1 contrast against the panel background in both themes.

#### Scenario: Dark theme [unit]
- **WHEN** the panel runs with `:root.dark`
- **THEN** every `--wf-*` token resolves to its dark value
