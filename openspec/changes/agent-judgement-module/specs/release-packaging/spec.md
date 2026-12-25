## ADDED Requirements

### Requirement: Agent script byte bar
The production build SHALL fail when `build/hook-agents.js` is larger than 30,000 bytes, and SHALL print its size, bar and bytes left like the other page scripts. The other bars SHALL stay as they are. The hook's build stamp SHALL change when any module that a page script imports changes, at any depth.

#### Scenario: Within the bars [build]
- **WHEN** `bun run build` runs
- **THEN** it prints "hook-agents.js <size> / 30,000 bytes (<n> left)", and `hook.js` is smaller than 253,669 bytes after this change

#### Scenario: Nested import [unit]
- **WHEN** a module changes that only another shared module imports
- **THEN** the stamp changes
