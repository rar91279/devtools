## MODIFIED Requirements

### Requirement: Page script byte bars
The production build SHALL fail when `build/hook.js` is larger than 260,000 bytes, `build/hook-plugins.js` is larger than 20,000 bytes or `build/prehook.js` is larger than 4,096 bytes, with a message naming the file, its size and the bar. Watch builds SHALL not check the bars. A unit test SHALL pin the hook's public method names, so a refactor that drops or renames one fails.

#### Scenario: Hook over the bar [build]
- **WHEN** the hook bundle comes out at 260,001 bytes or more in a production build
- **THEN** the build stops with "hook.js is <n> bytes, over the 260000-byte bar"

#### Scenario: Within the bars [build]
- **WHEN** `bun run build` runs on the round 60 tree
- **THEN** it succeeds and `build/hook.js` is at least 3,000 bytes smaller than 249,715, or the change's Results record why less was possible

#### Scenario: Round 80 merges shrink the hook [build]
- **WHEN** `bun run build` runs after the round 80 hook merges
- **THEN** `build/hook.js` is smaller than 254,731 bytes and every hook method of the round 79 build is still there

#### Scenario: Method names pinned [unit]
- **WHEN** a change removes or renames a method of the global hook
- **THEN** the method-name unit case fails and names the method
