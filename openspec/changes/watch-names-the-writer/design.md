## Context
An agent's own watch already does this: `writerGone` tells when the stack cannot hold the writer, `callerStack` and `appFrame` find the frame. The user's watch uses neither.

## Verify first
- **How the Console draws the place.** A URL inside a text becomes a link, but it may not go through source maps, and its text may be the whole URL. Try the frame as text, and an object whose stack DevTools maps itself, on the built fixture and a Vite dev server. Take the form that opens the original line; when none does, use the generated place and say so in the docs.
- What the hook can know: the page has the generated file and line, not `app.ts:101`. The Timeline can map it in the panel, as for store actions.
- The cost of a change with a watch on: one stack of ten frames. Without a watch: none.

## Decisions
- `counter.value: 0 → 1 at App.increment app.ts:101`, with the place as a link. The words follow the values, so the arguments in front stay as they are; the pause line gets it too, before its hint.
- The Change row's details get `Set from app.ts:101` with Sources and Editor, mapped like "Dispatched from".
- One function gives the stack to the user's watch and the agent's watch. A gone writer gives the agent an empty stack as today and the user nothing.
- An edit made in the inspector has no app frame, so the line stays as today.
- Hide values: the place holds no value.

## Risks
- The specs pin the exact arguments of the log; one argument is added at the end only when the place is known.
