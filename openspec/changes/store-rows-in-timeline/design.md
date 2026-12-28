## Context

`onStoreActions` in `devtools-shell.ts` gives the panel each action with `t` on the clock of the Timeline and its `cause` with `rowId`. The rows are made in the panel. The Timeline was built for rows of the hook only, so the traps are there.

Contracts: `architecture.md` section 4. New in `types.ts`: a type for the layers of the panel, which adds `store` to the layers of the hook. `TIMELINE_LAYERS` is bundled in `hook.js` and stays as it is.

## Verify first

1. Actions reach the shell while the Store tab was never opened, and what "Pause" of the Store stops.
2. What the panel misses after Reload and record and after dropped events, and whether `getStoreSnapshot` can fill it.
3. `parseExcludeRules` drops unknown layers and is bundled in the hook: the panel must keep a rule for `store`, and the hook must go on ignoring it, without a byte.
4. `@init`, `@attached`, `@import` and `@cleared` are entries of the extension or of the start, no actions.

## Decisions

- `sendLayers` and `activeLayers` send only layers of the hook. The answer of the hook must not switch the chip `Store` off.
- A store row has an id of its own (`store:<name>:<index>:<time>`; the index alone starts again when an app starts again without a reload). It never touches `lastSeq` or the search for gaps, and stands by its time.
- It counts towards the buffer; the oldest row goes, whatever its type.
- The chip `Store` stands last and only while the page has a store or such rows, so the keys 1 to 6 keep their types; it gets no number.
- The title is the label of the Store log. Payload goes through the shared value list, so Hide values applies; a hidden value is not found by the filter.
- Details have "Show in Store". "Show in Timeline" in the Store now finds the row of the action itself.
- While the Store is paused no rows come; the chip's title says so.
- The file keeps version 1 with the new type. An older extension refuses such a file; the CHANGELOG says so.
- Agents do not get the rows in `aurelia_timeline`: that needs hook bytes. They read actions with the store tool.

## Risks

- Two sources with one order: a store action can arrive after a later hook row. Insert by time, and keep the place of the list.
- If the size grows beyond one session, exclude and the file come second and are reported, not hidden.
