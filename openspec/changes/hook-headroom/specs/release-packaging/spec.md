## ADDED Requirements

### Requirement: Page script byte bars
The production build SHALL fail when `build/hook.js` is larger than 249,800 bytes or `build/prehook.js` is larger than 3,840 bytes, with a message naming the file, its size and the bar. Watch builds SHALL not check the bars.

#### Scenario: Hook over the bar [build]
- **WHEN** the hook bundle comes out at 249,801 bytes or more in a production build
- **THEN** the build stops with "hook.js is <n> bytes, over the 249800-byte bar"

#### Scenario: Within the bars [build]
- **WHEN** `bun run build` runs on the round 60 tree
- **THEN** it succeeds and `build/hook.js` is at least 3,000 bytes smaller than 249,715, or the change's Results record why less was possible
