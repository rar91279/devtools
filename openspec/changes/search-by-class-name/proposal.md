## Why

Round 77 item 4, upstream aurelia/devtools issue #7 (search by class name), the one upstream issue still open after the 2026-12-21 check. Developers think in class names: they type `UserCard` or `userCard` and expect `<user-card>`. Today both searches find nothing: the Components search and Find (`tree-view` through `textMatcher`) and the Elements pane's Find component (an in-page `name.toLowerCase().includes(query)` in `sidebar-debug-host.ts` `searchComponents`) compare lower-cased substrings, so the hyphen breaks the match. The two searches are also two matchers: the panel matches the written tag and the registered name, the Elements pane only the name.

Feature id: `search-by-class-name`. Aurelia 1 and 2: the same, both trees give the element name, the written tag and the registered name.

## What Changes

- One component-name matcher, `nameMatcher(query)` in `src/sidebar/text-match.ts`: it folds case and hyphens on both sides, so `UserCard`, `userCard`, `usercard` and `user-card` all find `<user-card>`, and marks the matched part of the original label. Regex mode stays a plain case-insensitive pattern.
- The Components search, Find, the `-word` exclusion and badge words (for example "registered as person-card") use it; the other `tree-view` filters (Services, Resources, Router, Messaging) keep `textMatcher`.
- The Elements pane's Find component uses it too: the eval returns the tree's component rows (key, name, tag, kind, badges) and the pane filters them with `nameMatcher`, keeping the first 20; it now also matches the written tag, like the panel.
- No class name in the tree (see design D3): the convention `UserCard` ↔ `user-card` is covered by the fold, and a class name would cost hook bytes on every tree read and is minified in production builds.

## Capabilities

### Modified Capabilities
- `component-tree-ui`: Components search, Find and the Elements pane's Find component fold case and hyphens with one matcher.

## Impact

`src/sidebar/text-match.ts`, `src/sidebar/components/tree-view.ts`, `src/panel/tabs/components-tab.ts` (`rowFilterOf`), `src/sidebar/sidebar-debug-host.ts` (`searchComponents`), `src/sidebar/components/component-search.ts`; unit `tests/text-match.spec.ts`, `tests/tree-view.spec.ts`, `tests/components-tab.spec.ts`, `tests/component-search.spec.ts`, `tests/sidebar-debug-host.spec.ts`; e2e (written, QA runs) in `e2e/tests/` (Components search and the Elements pane search, both fixtures); docs `docs/user-guide.md`, Antora `components.adoc`, `elements-pane.adoc`. `build/hook.js`, `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change.
