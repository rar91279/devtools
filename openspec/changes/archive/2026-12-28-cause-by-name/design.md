## Context

The hook has the component in the wrapper of the event and drops it. `updateCauses` runs beside `causes` and is followed while Track updates is on. "Other tabs unchanged" in `component-update-highlighting` forbids today what point 10 asks for.

Contracts: `architecture.md` section 4. New in `types.ts`: `UpdateCause` gets the component of the handler (id and name).

## Verify first

1. Measure the bytes at the start of the group.
2. Measure the time: `tests/hook-causes-bench.spec.ts` with every handled event followed, against today. The limit: below 2 µs for one event and no change that can be measured in the soak run.
3. The Profiler compares activities by their text: its texts must not change (`profile.ts:123`).
4. An older hook sends no component: then the words of today stay.

## Decisions

- One cause object with event, handler and component. Store and Messaging take the cause of the Timeline when it records, else this one.
- Follow always while DevTools is open if the limit holds. Otherwise only while Track updates is on, and the old sentence stays for the other case. ASK USER 3.
- A dispatch from a template reads "dispatch <action>", not the raw object.
- With a Timeline row the line links to it as today; without one only the component is a link.
- If the bytes do not suffice: point 10 goes to the backlog, point 9 ships.
- Agents get the component where the cause is sent already; otherwise written down.

## Risks

- A cause lasts until the next task; work after a timer or fetch has none. The text claims nothing then.
- Exclude rules must hold for these causes too.
