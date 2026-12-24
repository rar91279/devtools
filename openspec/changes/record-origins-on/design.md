## Context
Two places read the setting with the default "off": `readPref(PREF_RECORD_ORIGINS, parseBoolean, false)` in `devtools-shell.ts` and `readFlag(key)` in `devtools.ts`, which sends it to the hook without an open panel. Both must change together. `tapOrigins` in `store.ts` takes the stack before the log decides; the message log takes none while it is paused.

## Verify first
- The setting is written only when the user changes it, so an unset value means "never chosen". A stored `false` stays off.
- With the setting on, "recorded before the setting was on" is no longer the usual reason for a missing stack: an action that is not an object has none, nor has a call without a frame of the page. The sentence would then be wrong.

## Decisions
- Default on in both places; `PREF_HOOK_CALLS` gets the default per entry, since the other settings stay off.
- **Hook:** no stack when `recording` is false. `own` origins ("from the Store tab") need no stack and are not logged while paused.
- **Off:** `header` is empty and the section is only the button. The collapse toggle goes too: without text it would be a button without a name, and there is nothing to open. Its title says what it records and that it slows dispatch and publish slightly. The section keeps its accessible name.
- **On, but no stack:** "Origin not recorded" without a reason we do not know. After pressing the button in this tab the text stays as today ("Dispatch again to record it").
- The setting's hint keeps its words. `docs/team/record-origins-cost.md` gets the decision in one line.

## Answers that must stay
Where did it come from: now without a second try. Why is there nothing: the button, or the short sentence.

## Noise review
Gone: one sentence in the off state, a reason that is often wrong. New: frames under "Dispatched from" by default, in a section that is collapsed or below the changes as today.
