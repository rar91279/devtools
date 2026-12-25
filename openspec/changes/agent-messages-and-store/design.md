## Context
- `getMessageLog`, `getMessagingSnapshot`, `getStoreSnapshot` and `getStoreState` hold everything; `diffStates` is shared already.
- The message log records from the moment the Messaging tab was opened. The store log records from the first read of the store on.
- Record origins is on by default, so stacks are there; its cost is measured (`docs/team/record-origins-cost.md`).

## Verify first
- Aurelia 1 store actions: the state before the first recorded action is there to compare with.
- The panel keeps the message log recording state in step with its own Pause: an agent's start must not flip that button, or must show in it truthfully.

Result (2026-12-25):
- The first record of a store, `@init` or `@attached`, holds the state from before the first recorded action on both versions, so that action has something to compare with.
- The Messaging tab turns a recording off that it did not expect while paused. So the user's log and the agent's claim are kept apart, as for Track updates: messages that only the agent wanted stay out of the panel's list, its published counts and its notices, and Pause stays true.
- DevTools closing turns the store log off, and only the Store tab turned it on again. An agent's `start` now does so too, unless the user had paused it. It also finds the stores, so the first dispatch after it is recorded.
- `start` during a recording of the panel adds the messages only; `stop` then ends only those.
- Size of the `store` answer in characters, before and after, for the reducers and start states of the fixtures (hook and answer code run in bun with a stand-in store, not in Chrome):

| Actions | Aurelia 2 | Aurelia 1 | One action by index |
|---|---|---|---|
| 1 | 531 to 230 | 513 to 266 | 130 to 200 |
| 50 | 18,632 to 3,815 | 23,004 to 7,067 | 130 to 200 |
| 500 | 241,936 to 7,026 | 321,734 to 11,298 | 130 to 200 |

- Bytes: `hook.js` 255,424 (+677, planned under 200: the two claims, the kept notes and the id texts), `hook-agents.js` 20,553 (+2,645, planned 2,100). `diffStates` and `appFrame` are handed over by `hook.js`, which holds them anyway; that saves 1,136 bytes in `hook-agents.js`.

## Decisions
- `aurelia_timeline` `start` also records messages; `stop` ends that part only when the agent began it. No second switch.
- `messages` lists the last 100, framework messages left out: `name`, `preview`, `receivers` as component names with ids or class names, `from` (first app frame of the stack), `cause`. An `id` is a channel or type name and gives only its messages, with their payloads. A message nobody received says `receivers: []`.
- `store` without an action: `store`, `stores`, `state` (cut at 20,000 characters with its first keys, as in `aurelia_component_state`), `actions` (last 50: `index`, `action`, `changes`, `cause`). With `id` `<store>#<index>`: `changed` paths with `before` and `after`, at most 50, then `more`.
- Paths and values pass Hide values: a path with a hidden key shows the path and `[hidden]`.
- The panel texts for an unknown origin ("Origin not recorded") are not sent; a missing `from` is simply absent.

## Noise review
Nothing visible.
