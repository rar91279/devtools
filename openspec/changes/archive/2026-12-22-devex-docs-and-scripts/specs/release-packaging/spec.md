## ADDED Requirements

### Requirement: Build prints byte headroom
A production build SHALL print the size, the bar and the bytes left for `hook.js`, `hook-plugins.js` and the pre-hook. A watch build is unminified, so it SHALL neither check nor print the bars.

#### Scenario: Production build [unit]
- **WHEN** `bun run build` finishes
- **THEN** the output has a line "hook.js <size> / 260,000 bytes (<n> left)" and the same for the other two bars
