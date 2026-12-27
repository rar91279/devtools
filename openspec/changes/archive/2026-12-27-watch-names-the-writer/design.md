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

## Answers to "Verify first"
Read in the source of Chrome's DevTools front end (branches of Chrome 151, 158 and 159) and of V8, and with real Aurelia 2 stacks from Node, not driven in a browser: only QA runs browsers. The e2e specs click the link on the built fixture and on a Vite dev server.
- **A URL in a text** becomes a link that opens the built file. Source maps are not used, and the text is the whole URL. On a Vite dev server, where the module and its original share one URL, it would open the original at the line of the transformed module: a wrong line.
- **An `Error`** is drawn through source maps: each frame of its stack is a link with the original file, line and column. This is the form that is built.
- V8 describes an error as its name, its message and the part of the stack from the first "\n    at ". The name "Error" is replaced by the class name, so the name is one blank; the stack holds only the writer's frame.
- **Bundles:** the observers sit in the app's own file there, so the first app frame by file was Aurelia's `notify`. V8 names the setter `set [as value]`, also in a minified build, and the frame behind it is the writer.
- **Cost:** one stack of ten frames per change of a watched property.

## Decisions made while building
- The Console shows the place on a line of its own, `at App.increment (app.ts:101:7)`, not behind the values. DevTools always puts a line break before the frames of an error. A link that opens the wrong place was the alternative.
- The setter also answers the unknown cases: a getter, a change inside `batch` and a value set by a binding have no setter of their own on the stack. Behind a binding stands the setter of its source, which often has the same name (`value.bind="value"`), so the setter counts only directly behind the observer's `notify` and `setValue`. The user's watch therefore does not need `writerGone`; the agent's still uses it for its note.
- The Change row has only the place (`site`), not the stack, so its details show no list of frames.
- In the Timeline the original file decides: when it is Aurelia's own, nothing shows. The line appears once the source map is read.
- Agents read the same place as `site` in rows of the user's watch. The rows of their own watch did not change.

## Known limit
In a production bundle with Aurelia inside, a value that a template sets (`value.two-way`, `click.trigger="value = 1"`) names Aurelia's own function in the Console; its link then says so with the original file. The Timeline hides it.

## Results
hook.js 258,252 (was 257,939), hook-plugins.js 18,732 (was 18,705), hook-agents.js 29,980 and prehook.js 3,714 (unchanged). The plan said 154 bytes for hook.js; it is 313, because of the setter search and the error.

## Noise review
One line in the Console of a watch the user turned on, one in the details of its Change row with the two known buttons. Nothing is shown when the writer is not known.
