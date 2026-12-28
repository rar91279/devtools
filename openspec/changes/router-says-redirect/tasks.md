## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: one, two and no guard; returned false; error; next navigation; typing, late answer, empty field.
- [x] 1.3 The sentence with the guard, the line, the check while typing, remove button and key.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `router.adoc`, `shortcuts.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a redirect by a guard shows the line on Routes and leads to its History row; typing a path shows its match and does not navigate.
- [ ] 2.2 [e2e] the line of a failed navigation and of an unknown route stays on Routes after the router went back (`router-tab`, test 2e).

## Results

- **Hooks in the list:** not all. The tree leaves out hook classes that a closed component registers itself, a `canLoad` set on the instance, and the child routes of a closed route. `listsEveryGuard` in the debug host reads these from the component's class, without bytes in the hook. A pipeline step or `canDeactivate` can redirect on Aurelia 1, so it always says "by a guard".
- **Cost and safety of the check:** `testRoute` only asks the recognizer and never navigates. It runs once typing rests (150 ms); its cost in the page was not measured.
- **One function:** the words come from `cancel-text.ts`; a History row holds the sentence that the line and the detail show.
- **Aurelia 1:** a guard's redirect arrives as a success on another path. The check of the asked path tells it from a redirect route.
- **Line of the field:** it hides the line of the last navigation. Text alone does not, so a redirect after a finished Go is still said.
- **Agents:** they read "by a guard" without the name; area `router` lists the hooks.
- Bytes: hook.js 258,936, hook-agents.js 29,972 and prehook.js 3,714 unchanged, hook-plugins.js 19,858 (2 more).
- Nothing was seen in a browser. The e2e specs are written, not run.
