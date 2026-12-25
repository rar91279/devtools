## Context
- `FlowChains` builds the rows and steps the Reactivity section shows; `observeTitle(name, …)` gives reason and fix. With "it" as the name the sentence reads well and holds no page text.
- `enableUpdateHighlight(on, outline)` can count without the outline. The devtools page applies the stored setting again whenever a surface opens, which would turn an agent's tracking off.
- `setPropertyWatch` with `log` writes to the Console, unmasked, and adds a Timeline row "watched" without a stack.

## Verify first
- Aurelia 2 tells its subscribers at once, so the writer is on the stack. Aurelia 1 tells them later: is the writer still on it? If not, the answer says "Aurelia 1 reports the change later, so the writer is not known", and the cause of the task is given.
- Tracking on with the setting off: the panel must show no update counts and no empty Recent updates section change.
- Which layers record when the user chose fewer in the panel; `rows` must say what is missing.

Result (2026-12-25):
- Aurelia 1 is confirmed in the source of aurelia-binding and aurelia-templating: both observers queue a microtask, so the writer is gone from the stack. The cause is still there, it lasts until the next task. Aurelia 2 keeps the writer (unit test on the real framework), except for a getter: it reports from the task queue, so it and a bindable bound to it are treated as Aurelia 1.
- The panel gets no `update-counts` while only an agent tracks; the counts start anew when the user turns tracking on.
- A field that only a method of the template reads is in no chain, so the Reactivity section does not list it; the panel marks it in Properties. `others` brings those names, one entry per reason, without services, functions and nodes, by the panel's own rule.
- An agent's watch records without the events layer, because the agent asked for it. The user's exclude rules still hold: such a property is refused.
- Bytes: `hook.js` 254,747 (+2,611, planned 600: watch, claims, notes and the schema stay there), `hook-agents.js` 17,908 (+8,988, planned 8,500).

## Decisions
- A property of `reactivity`: `property`, `kind`, `reason?`, `fix?`, `comesFrom` and `leadsTo` as lists of short texts in the words of the section, joined by → through getters, with ids beside them, at most 20 per list, then "and n more". An observed property without a reason has no `reason`.
- The raw chains leave the answer: the sentences hold what they said, and shorter.
- `start` takes `watch`, `aui-3.value` or a path. A name or value that Hide values matches is refused as in `aurelia_set_property`. The agent's watch adds a row with a masked value and the stack of the writer, and writes nothing to the Console.
- The user's choice and the agent's claim are kept apart: tracking runs when either wants it, the outline shows only when the user wants it. A stop by either ends only its own part. DevTools closing ends both.
- `rows` answers with the last rows, a `layer` and a `limit`, as `aurelia_timeline_rows` does today.

## Noise review
No new text or control. The Record button of the Timeline shows an agent's recording, as today.
