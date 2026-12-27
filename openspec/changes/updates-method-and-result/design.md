## Context
The head line itself needs no hook bytes: rows with the same cause and time belong together. The method does: a cause is a text, `click button.increment-btn`, and `handlerOf` is known where it is made. Aurelia 2 writes an attribute interpolation with `updateTarget()` and no argument, so nothing is kept today; the target holds the result right after the call. Prototype: 350 bytes, about 120 for the method and 230 for the result.

## Verify first
- Read the target only for a write without an argument, and only a property or attribute; no getter of the app may run.
- What the read costs per write (`HOOK_MEASURE` for updates).
- Two events in the same millisecond, and one event that updates after an `await` (no cause then).
- `Hide values` for agents: `agentUpdates` hides by the names in expression and target. The result of an interpolation holds a value whose name is in the expression, so it is covered; prove it with a test.

## Decisions
- An update reads `<expression> → <target>: <new value>` everywhere (user, 2026-12-27). The value written before goes into the tooltip, `Before: 3`: two arrows in one line cannot be read.
- When the expression is template text, the line starts with the target.
- Without a readable handler the head line keeps the element, `click button.save`. Without a cause it is the time alone.
- The head line keeps the link to the Timeline row.
- An agent gets `cause.event` and the result through the same call; nothing in hook-agents.js changes.
- This is the last of the hook points. If the room is short, build the head line and the method, and write the result into the backlog.

## Risks
- The Performance track uses the same texts; it already has the order expression → target.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
