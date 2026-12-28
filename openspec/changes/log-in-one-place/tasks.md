## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the first entry of every menu; Alt+L with a closed menu in Messages and Subscribers, not twice; a disabled entry with its reason; the list of shortcuts equals `shortcuts.adoc`.
- [ ] 1.3 Move the entries; one shared listener for Alt+L.
- [ ] 1.4 `shortcuts.ts` and `shortcuts.adoc`; titles of rows.
- [ ] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.6 Docs in sync: `messaging.adoc`, `memory.adoc`, `shortcuts.adoc`; one line in `CHANGELOG.md`.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: Alt+L on a message logs its payload; the menu of a leak row logs a weak reference.

## Results

