## ADDED Requirements

### Requirement: Round 94 hook headroom
The round 94 production build SHALL make `build/hook.js` at least 3,000 bytes smaller than 258,957 bytes before the features of the round are added, or the change's Results SHALL record why less was possible. Only the three creation recording methods MAY move to `build/hook-plugins.js`; every other hook method SHALL stay, and the byte bars SHALL stay as they are.

#### Scenario: Hook smaller [build]
- **WHEN** `bun run build` runs after the round 94 cuts
- **THEN** `build/hook.js` is at most 255,957 bytes and `build/hook-plugins.js` at most 20,000

#### Scenario: Creations on demand [unit]
- **WHEN** the Memory tab starts Record creations in a page without the on-demand script
- **THEN** the script is evaluated once and the recording runs
