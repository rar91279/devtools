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
Verify first:
- Only a binding with `partBindings` (the attribute interpolation of Aurelia 2) is read, after its write. An element is read through its attribute, else its own or native property; a web component only through attributes. A component's property is read when it is a plain value or when Aurelia's accessor stores it; a `ComputedObserver` (it has `$get`), another getter or an inherited one gives no value. Checked with real 2.x bindings for `title`, `value`, `class` and a child's bindable.
- Cost per write: one attribute read more for an attribute interpolation, nothing for other writes. Not measured here, `HOOK_MEASURE` is QA's.
- An attribute that the page sets by hand beside a bound property of the same name wins over that property (rare).
- Two events in the same millisecond with the same words and without a Timeline row stand under one head line; with rows they are two. After an `await` there is no cause: the head line is the time alone.
- Hide values: a hidden name in the template text hides the result. A name behind the cut at 120 characters did not, for any update; an update with a cut expression is now hidden for agents and on the Performance track.

Changed from the plan:
- One time per cause. A long batch of writes crosses milliseconds and would have made several head lines, so the updates of a cause carry the time of its first write.
- `event` is on the causes of updates only. Profiler, Store and Messaging keep the cause they had.
- `event` is cut to 60 characters, like the event's name on the Performance track.
- Aurelia 1 passes the value of the one expression, so `title="Doubled: ${doubled}"` reads `doubled → span.title: 4` there. With several expressions each part is a row of its own, as before.
- The badge title keeps its end " after click button.save".

| File | Before | After | Left |
|---|---|---|---|
| hook.js | 257,626 | 258,229 | 1,771 |
| hook-plugins.js | 19,776 | 19,806 | 194 |
| hook-agents.js | 29,902 | 29,902 | 98 |
| prehook.js | 3,714 | 3,714 | 382 |

The item cost 603 bytes in hook.js, 350 were planned: reading a child's bindable without running a getter, one time per cause and the cut expression came on top. Nothing was left out.
