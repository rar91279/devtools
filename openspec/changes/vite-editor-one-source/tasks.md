## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios; the tests of both callers stay as they are.
- [x] 1.3 The shared rule, then both callers.
- [x] 1.4 The second look in the locator.
- [x] 1.5 `dev-server-editor-devtools` reloads once less.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: `architecture.md`, if a module is new; one line in `CHANGELOG.md` for the reload.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] the dev server specs with the stub, on Windows and ten times in the Linux container.

## Results

Verify first:

1. The differences that stay: a DevTools link has no sentence and opens Sources instead; Editor says what happened and copies the path; Editor asks for the selected frame, a link for the page. The rules were the same in both places, written twice: the default editor, the missing setting, the base, the project folder, the addresses that may be asked. They are one now. For a link that may not be asked the file is now looked up first; it still ends in Sources.
2. Reproduced in unit tests with a script whose text changes between two reads. Not reproduced in a browser: it was seen only in the Linux container.
3. There is a third cause: the text of the source can hold the class word for word (a class without types). Then the class is found, but no source map. So every look that leads to no file is repeated once.
4. True. The rule is in `SourceLocator.findFunction`, so the class file for agents (`devtools.ts`) has it too.
5. True. `locate`, which stacks use, never looks again. The template of a selected component does not either (`findInKept`), because it is looked up with each selection. *Open in Sources* of a class does not use the locator, so the requirement names only Open in editor.

Built: `editorInUse`, `missingSetting` and `sendToVite` in `src/shared/editor-link.ts`; the second look, which two clicks at once share. The tests of both callers are unchanged, some were added. One test of the locator now asks the kept texts, because it counted the reads of two failed looks.

Bytes: none in the hook. `hook.js` 259,881, `hook-plugins.js` 19,951, `hook-agents.js` 29,953, `prehook.js` 3,702.

E2E, changed and not run: `dev-server-editor-devtools.spec.ts` reloads once. No real dev server was asked to open a file.

QA: ten runs in the Linux container passed without a failure, with the stub.
