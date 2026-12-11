## Why

Check for leaks is the one place where reading a removed component through its `WeakRef` changes the answer: the read keeps the component alive for the garbage collection that follows, and the check reports a leak that is not there (seen once in round 21). Today only code reviews keep new hook code off that path, and one path is already on it: `findByViewModel` (the Console's `inspectAurelia` with a view-model) walks every registered id and derefs removed controllers too. The backlog notes row from the round-21-leftovers build asks for a guard.

Roadmap feature id: `leak-check-weakref-guard` (roadmap "Next: round 32", item 1). Dependencies: after item 0; before item 2 (`console-formatters`), whose view-model lookup goes through this guard.

## What Changes

- While a leak check is in its second trip (from **Start again** until the result or Cancel), the hook answers "no component" for every component the check counts as removed, without reading it through its weak reference. Every hook path that reads a component by id goes through that one answer, so the inspector's polling, the overlay, watches, the Console references and `inspectAurelia` stop touching removed components during the check, on Aurelia 1 and Aurelia 2. The inspector shows such a component as detached, which it is.
- A unit test lists every `.deref()` call in `src/hook` against an allowlist with one reason each; a new call fails the test until it goes through the guarded lookup or is added with its reason.
- The user guide's Check for leaks section says in one sentence that removed components show as gone while the check collects.

Aurelia 1: the guard is shared hook code; the leak-check specs run on the v1 fixture three times.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `leak-check`: ADDED "Removed components are not read during the check", "Weak reference reads are listed".

## Impact

`src/hook/leaks.ts` (`createLeakCheck`: `isHeldOut`), `src/hook/install.ts` (`getStoredController`), new `tests/hook-weakref-sites.spec.ts`, `tests/hook-leaks.spec.ts`, `e2e/tests/leak-check-devtools.spec.ts`, `docs/user-guide.md` (Memory, Check for leaks), `docs/antora/modules/ROOT/pages/memory.adoc`. No permission, dependency, UI control or pre-hook byte. One string compare per controller read outside the second trip: measured.
