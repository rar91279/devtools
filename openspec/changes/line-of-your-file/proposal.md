## Why

Feature R99/2 (group 1, review point 2, M). Depends on no other change of this round.

Messaging says `counter.ts:73`, the file has 29 lines. The text shows the line of the generated file, while the click opens the right one.

## What Changes

- One shared label asks the same lookup as the click. First `counter.ts`, then `counter.ts:23`.
- It is used in Published from, Dispatched from, the Problems list and its stack, Errors in the inspector and the frames of the creation graph.
- A source map that cannot be read leaves the file name alone. A file without a source map keeps its line.
- Framework frames fold by the original file once it is known.

**Aurelia 1:** same label; on Aurelia 1 the folding can hide the frames around an app method.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-source-navigation`: A shown line is a line of your file; Framework frames fold by the original file; Subscribers show the line of your file
- `timeline-tab-ui`: Set from on a change

## Impact

- `src/sidebar/format.ts` (`siteLabel`), `src/shared/problems.ts`, `src/shared/stack.ts`, `stack-trace.ts`, `inspector-view.ts`, `creation-flame.ts`, `src/sidebar/sidebar-debug-host.ts` (locator)
- Bytes: 0 in the hook files.
