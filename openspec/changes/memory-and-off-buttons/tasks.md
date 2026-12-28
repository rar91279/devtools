## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: chip states, focus and no action on the two buttons, titles.
- [x] 1.3 Memory, then the two buttons, then Clear in all tabs.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `memory.adoc`, `store.adoc`, `panel-basics.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: record creations, chips, Framework.
- [x] 2.2 Screenshot of Memory with a recording.

## Results

Verify first:

1. Clear had its reason only in Problems and Timeline. "Go" and "Check match" of the Router are also `disabled` with a reason ("Type a path to navigate to"); they stay so, because the audit names two buttons and the empty field stands beside them. The other disabled buttons say what they do, not why they are off.
2. No shared chip marks a kind that is not found; a kind without rows is only faint (`chip-empty`). The chip of a missing kind has a reason, so it is `aria-disabled` too and picking it does nothing. `.layer-chip[aria-disabled="true"]` is new in `panel-app.css`; `base.css` had the rule for buttons.
3. A native button turns Enter and Space into a click, so the check in `openLeakCheck`, `jump` and `setKind` covers all three. None of them has a shortcut.

Decisions while building:

- Clear itself stays `disabled`, as in Problems. Its title is "Nothing to clear (Ctrl+L)" everywhere, also in Problems and Timeline, which had no shortcut there.
- When Clear is off for another reason (a snapshot is being taken, a profile records over an old one), its title keeps saying what it clears.
- "Kind chips with sampled and created counts" and "Framework area from mapped files" named the old controls, so they are in the delta too.

Bytes: `hook.js` 258,936, `hook-plugins.js` 19,856, `hook-agents.js` 29,998, `prehook.js` 3,714; all unchanged.
