## Context

`@computed` puts one accessor on the class. Its `getObserver(obj, requestor)` asks `requestor.getComputedObserver(obj, name, { get: getterTarget }, options)` for an observer and keeps the result for `obj`.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

The prototype asks with an empty object and a requestor that hands the getter back: `getObserver({}, { getComputedObserver: (o, k, descriptor) => ({ $get: descriptor.get }) })`. With `@computed({ deps })`, `@computed({ flush: 'sync' })` and a plain getter it found the app's getter, ran nothing and added nothing to the view-model.

## Verify first

1. Reproduce the throw and the wrapper in a unit test with the real decorator, also after the getter was observed.
2. **Never pass the view-model.** The decorator keeps what it gets for the object it is asked with, so a made-up observer would break the app. A test checks that the app's own observer works after the lookup.
3. An own accessor of a plain observed getter ignores the arguments and gives its observer with `$get`.
4. The callers: `getMemberSource` in `install.ts`, `watchSource`, and the code texts in `sidebar-debug-host.ts`; also the hover text and *Editor* of a Computed row.
5. A setter beside a `@computed` getter.
6. `@computed` with a function as dependency, and as an older decorator.

## Decisions

- Only `memberSource` changes. A build of Aurelia whose accessor is unlike this gives the error text of today, never a throw.

## Risks

- A later Aurelia could keep more for the object it is asked with; it is an empty one that nobody holds.
