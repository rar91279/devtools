## ADDED Requirements

### Requirement: Round 88 hook headroom
The round 88 production build SHALL make `build/hook.js` at least 3,000 bytes smaller than 259,648 bytes (round 87), or the change's Results SHALL record why less was possible. Every hook method of the round 87 build SHALL still be there, with the fields its readers use, and the byte bars SHALL stay as they are.

#### Scenario: Hook smaller [build]
- **WHEN** `bun run build` runs after the round 88 cuts
- **THEN** `build/hook.js` is at most 256,648 bytes, and the method-name pin passes unchanged

#### Scenario: Framework names unchanged [unit]
- **WHEN** the word-coded framework class names are decoded
- **THEN** the set holds exactly the names of the round 87 list
