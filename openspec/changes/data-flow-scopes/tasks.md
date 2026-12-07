# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. Start after `scope-chain` is merged. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v2 fixture (`dist` and `dist-prod`) after its change. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Aurelia 2 repeat hop

- [ ] 1.1 Unit (`tests/hook-data-flow.spec.ts`): mock synthetic views with real `Scope` objects; the plain case gives `app · user.name`, `app · users` (`item 2 of 4`, binding `repeat.for="user of users"`); update the existing case at line 107 to the two-hop result; the JSON-safe test still passes.
- [ ] 1.2 Unit: `users` a bindable of app bound from root continues to `root · list`; nested repeats; shadowing.
- [ ] 1.3 Implement D1-D3 (`rootOf`, resolve with `whereIs`, the hop and loop continuation); `note` on `DataFlowHop`.

## 2. Notes

- [ ] 2.1 Unit: Map with `[k, v]` (value and key notes), Set, number, keyed, destructuring and object pattern, literal iterable (null component, chain ends), `$index` with `contextual: false`.
- [ ] 2.2 Unit: `with` hop, also after a value change with stale `view.scope`.
- [ ] 2.3 Implement D4.

## 3. Aurelia 1

- [ ] 3.1 Unit (v1 doubles with comment anchors): repeat item resolves the owner (no "?"); Map key/value names; `with`; no anchor ends the chain without "?".
- [ ] 3.2 Implement D5.

## 4. UI

- [ ] 4.1 Unit (`tests/inspector-view.spec.ts`): the note renders after the mode; a null-component hop is plain text; the repeat hop button selects app and focuses `users`.
- [ ] 4.2 Implement D6.

## 5. Fixture, e2e, docs

- [ ] 5.1 v2 fixture: `role-chip`, `teams` with `roleCounts` Maps, `selectedTeam` with `with.bind`; rebuild; tree and card count tests unchanged.
- [ ] 5.2 E2E (`e2e/tests/reactivity.spec.ts`, default and production): user-card #2 `app · users` with `item 2 of 4` and the select; role-chip key note and `teams` hop; `with` chip "read through with"; the 50 ms budget test with stressItems on.
- [ ] 5.3 E2E v1 (`aurelia1-devtools.spec.ts`): user-card `name` shows `app · users`, no `?`.
- [ ] 5.4 User guide: the Comes from paragraph with the users example; the Goes to limit stays.

## 6. Check

- [ ] 6.1 Sync main specs; `openspec validate data-flow-scopes --strict`.
- [ ] 6.2 `bun test`, `bun run lint`, `bun run build`; pre-hook byte-identical; `grep -rn "_forOfBinding\|_normalizedItems\|_scopeMap\|_localNames" src/hook` empty.
- [ ] 6.3 Full Playwright suite once, Aurelia 1 specs three times, docs screenshots (changes only where a shot shows the new fixture block).
- [ ] 6.4 Senior Engineer review.
