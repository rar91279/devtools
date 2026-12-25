## Context
- `getMessageLog`, `getMessagingSnapshot`, `getStoreSnapshot` and `getStoreState` hold everything; `diffStates` is shared already.
- The message log records from the moment the Messaging tab was opened. The store log records from the first read of the store on.
- Record origins is on by default, so stacks are there; its cost is measured (`docs/team/record-origins-cost.md`).

## Verify first
- Aurelia 1 store actions: the state before the first recorded action is there to compare with.
- The panel keeps the message log recording state in step with its own Pause: an agent's start must not flip that button, or must show in it truthfully.

## Decisions
- `aurelia_timeline` `start` also records messages; `stop` ends that part only when the agent began it. No second switch.
- `messages` lists the last 100, framework messages left out: `name`, `preview`, `receivers` as component names with ids or class names, `from` (first app frame of the stack), `cause`. An `id` is a channel or type name and gives only its messages, with their payloads. A message nobody received says `receivers: []`.
- `store` without an action: `store`, `stores`, `state` (cut at 20,000 characters with its first keys, as in `aurelia_component_state`), `actions` (last 50: `index`, `action`, `changes`, `cause`). With `id` `<store>#<index>`: `changed` paths with `before` and `after`, at most 50, then `more`.
- Paths and values pass Hide values: a path with a hidden key shows the path and `[hidden]`.
- The panel texts for an unknown origin ("Origin not recorded") are not sent; a missing `from` is simply absent.

## Noise review
Nothing visible.
