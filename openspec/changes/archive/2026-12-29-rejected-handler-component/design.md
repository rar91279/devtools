## Context

`handleEvent` returns nothing on both versions, so the wrapper never sees the promise. Aurelia 1: `Listener.callSource` returns the result. Aurelia 2: `ListenerBinding.callSource` keeps it and calls `astEvaluate(this.ast, …)`.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Aurelia 2: while the handler runs, `this.ast` is a call of our function around the real expression: `{ $kind: "CallFunction", func: { $kind: "PrimitiveLiteral", value: keep }, args: [ast] }`. Tried with `astEvaluate` of the fixture (rc.2): the same result comes back and it is the promise. Try it with a real `ListenerBinding`.
2. Only for `CallScope` and `CallMember`. With `& debounce` or `& throttle` the binding can be unbound while the handler runs, and Aurelia would then not find its behavior.
3. A handler that removes its own element, and a handler that triggers the same binding again: `ast` is the old one afterwards, also when it throws.
4. Aurelia 1: `callSource` on the prototype, wrapped once; `& debounce` puts its own on the instance.
5. `event.promise` of `unhandledrejection` is the promise that the handler returned.
6. The component is known only while something follows events, as for a thrown error.
7. A click with and without the change: 10,000 calls, no measurable difference.

## Decisions

- A `WeakMap` from promise to component. No `then`, no `catch`, no change of `Promise`.
- Nothing is read from the stack: two instances of one component cannot be told apart there.
- Put `ast` back in the `finally` that is there already, before anything else.
- If point 1, 2 or 3 fails, build Aurelia 1 only and write the proof into the backlog.

## Risks

- It touches a field of a binding of the app for the time of one call. That is why the kinds are limited and the restore is tested first.
