## ADDED Requirements

### Requirement: Design prototypes stay out of the build
Interactive design prototypes SHALL live under `docs/team/prototypes/`, SHALL be one self-contained file each that loads nothing from the network, and SHALL NOT be part of `dist/`.

#### Scenario: Not shipped [unit]
- **WHEN** `bun run build` has run
- **THEN** `dist/` holds no file from `docs/team/prototypes/`

#### Scenario: Self-contained [manual]
- **WHEN** QA opens `docs/team/prototypes/reactivity-graph.html` from disk with the network off
- **THEN** it works and makes no request
