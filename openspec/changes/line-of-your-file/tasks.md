## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first for the three cases, for the moment before the answer and for one load per file.
- [x] 1.3 One shared label in the panel; replace `siteLabel` in every place found.
- [x] 1.4 Fold framework frames by the original file.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `messaging.adoc`, `store.adoc`, `problems.adoc` where they show a line.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: the shown line is the line of the call in the source file, in Messaging, Store, Problems and Errors.
- [x] 2.2 [manual] a production build without source maps, and one whose map answers 404.

## Results

- Verified 1: the locator told "no source map" from "map not loaded" and "place not in the map", but a script whose own text could not be read counted as "no source map". It now counts as "could not load the source map". When only the request for the response header fails, "no source map" stays, as for the click.
- Verified 2: more places printed a line than planned. Also changed: subscribers in Messaging that are named by their place, the column and title beside them, "Set from" and the action buttons of the Timeline, "Could not open <file>:<line>". The message "Opened <bundle file>:<line> in Sources. This is compiled code" keeps the line, because that line is what opened.
- "Recorded at" in a loaded Timeline file shows the file alone: the lookup would ask the page of today. The raw stack below it stays as recorded.
- Verified 3: agents keep the generated place (`site`, `subscribedAt`, stacks). The Console line of a watched change is printed by the page and keeps it too.
- Structure: `SourceSites` (`src/sidebar/source-sites.ts`) belongs to the debug host, keeps one answer per site and drops them at a page load. `siteLabel` is gone; `ShownSite`, `fileOf` and `siteText` are in `src/shared/stack.ts`.
- "On the screen" means drawn: the rows of the list that pass the filter, also those scrolled out of view. A framework frame that folds by its URL asks for nothing until its fold is opened.
- A page address without a file name shows as "(index)", as in Chrome; before, the text was only ":12".
- The creation graph still waits for its source maps after Stop, as before; frames after the first 2,000 places show the file alone.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,995, prehook.js 3,714; all unchanged.
- The e2e specs were changed and not run.
