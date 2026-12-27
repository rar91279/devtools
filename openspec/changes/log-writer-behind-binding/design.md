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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
