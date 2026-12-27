## ADDED Requirements

### Requirement: Round 98 hook headroom
Before the hook features of round 98 are added, the production build SHALL leave at least 1,400 bytes free in `build/hook.js`, or the change's Results SHALL record why less was possible. Every public hook method SHALL stay, no page script SHALL be added and the byte bars SHALL stay as they are.

#### Scenario: Room is made [unit]
- **WHEN** the production build runs after the change
- **THEN** it prints at least 1,400 bytes left for `hook.js`, or the Results name the reason, and the method-name pin is unchanged
