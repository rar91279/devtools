## Context
Aurelia 2 writes a bindable inside the setter of the source: the stack holds `set [as <source>]` below our subscriber, and the app frame behind it is the writer. `writerFrame` drops it on purpose, because a parent property can have the same name as the bindable. `parentBinding` already knows the binding and with it the name of its source. Prototype: 209 bytes.

## Verify first
- Whether the Aurelia versions of both fixtures write the target in the same call. If a version queues it, the stack has no app frame and the log stays as today.
- `value.bind="value"`: parent and child have the same property name.
- A chain of two bindings, `order.total`, a getter as the source, a converter, and a write from the child back to the parent.

## Decisions
- The words "through a binding" appear only together with a found line.
- Only a binding that `parentBinding` finds for this property counts, and only when the stack holds the setter of its source.
- The Timeline row "Set from" and an agent's watch use the same `writer`, so they name the same line.
- Not built: the name of the source, `from app.counter (two-way)`.

## Risks
- A wrong line is worse than none. When two setters of the same name are on the stack, the outermost that the binding explains is taken; if that is not certain, no line.

## Results
Verified with the installed 2.0.0-rc.2 (both fixtures' Aurelia 2 version) in Node, in its minified and its development build and in one minified bundle with the app:
- The target is written in the same call. The stack is `notify, setValue, updateTarget, <private>, handleChange, notify, setValue, set [as <source>], <app frame>`.
- `value.bind="value"`, a chain of two bindings, `order.total` (its last and its first part set), a converter, an interpolation, an item of a `repeat` and a child under `if` name the right method.
- A getter as the source, `batch` and a list changed in place have no setter there: the log stays as before.
- A write from the child to the parent runs through Aurelia's assignment, so the parent's property has its own setter on the stack and keeps the answer it had, without the words.

Changed from the decisions:
- `parentBinding` is not used. The calls between the change and the first setter are checked instead: only links of `notify, setValue, updateTarget, handleChange` may stand there. That proves that a binding wrote the value, follows chains, and needs no name of the source. The name alone would have been wrong when `listChanged` pushes into a bound list while the setter of `list` is further out.
- The innermost setter is taken, not the outermost: it is the one whose change reached the binding.
- In one bundle a plain function behind the setter gives no line, because it can be Aurelia's own assignment for `value.bind` on a field or `click.trigger="counter = 5"`. An arrow function of the app is lost there too.
- `writer` reads 20 frames instead of 10, enough for a chain of three bindings. The stack in an agent's row stays at 10.

| File | Before | After | Left |
|---|---|---|---|
| hook.js | 257,301 | 257,626 | 2,374 |
| hook-plugins.js | 19,776 | 19,776 | 224 |
| hook-agents.js | 29,902 | 29,902 | 98 |
| prehook.js | 3,714 | 3,714 | 382 |
