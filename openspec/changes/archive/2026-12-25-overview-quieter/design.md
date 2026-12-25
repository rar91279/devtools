## Context
Rulings of the judge in `docs/team/roadmap.md`, "Rulings", and the user's decisions of 2026-12-24; not reopened here. At HEAD: `pageFacts` fills the box, `appCards` the tile details, `libraries()` the line "9 packages, all …".

## Verify first
- Who else reads `PageVersions.vite` and `getPageUrl()`: the first only the Overview, the second also Profiler and startup, so only the Overview's own read goes.
- `mixedLibraries()` also feeds the Problems tab; its messages must not change.

## Decisions
- **Heading:** "Aurelia 2.0.0-rc.2", title as today (`versionTitle`). Without proof "Aurelia 2" with the reason (`majorOnlyTitle`). Both majors: "Aurelia", and each app's own header shows its version, as today. No app: "Aurelia" without a title. The heading keeps its place when the exact version arrives.
- **Tiles:** Components without detail. Routes "at /users/1", nothing at "/"; the tile's title ends with the full route. Store: names from two stores on; with one store the name stays in the title, so it is not lost. The accessible name follows what is seen.
- **Libraries (new form of `libraries()`):** names without scope and prefix, sorted. "Libraries (4), all <version>" when every listed package has the Aurelia version, else "Libraries (4)" and the version beside the ones that differ, marked as today. Without a proven Aurelia version nothing can be said to differ: versions beside all names, unless all are equal ("all <version>"). Aurelia 1: always the version.
- **Internal packages of Aurelia 2,** left out unless their version differs: kernel, metadata, platform, platform-browser, runtime, runtime-html, template-compiler, expression-parser, route-recognizer and the package `aurelia`. They come with every app or with the router; nobody picks them. The number counts what is listed.
- **Place:** a section is a grid of tiles and a column of fixed width; the column is there from the start in a wide panel, also while no library is known, so late versions move no tile. When narrow it follows tiles and facts as the last part of the section. Only with two apps of different majors in a narrow panel can the second section move once; accepted, because the versions of two apps of one major are never proven.
- "App in …" for iframes and the status line with "N in other frames" stay (ruling 9): only that line shows the apps of the top frame while an iframe is selected.

## As built
- `PageVersions` and `getPageVersions()` held nothing but the versions without `vite`, so they are gone; the Overview reads `getPackageVersions()`.
- `mixedLibraries()` returns the messages only, the one part the Problems tab reads.
- The word "differs" is gone: a version beside a name says it, and the tooltip names both.
- Below 400 px the heading is smaller, so a version such as "2.0.0-beta.25" stays on one line at 280 px and nothing below it moves.
- The app switcher's menu still counts attributes and names the stores, as before.
- With apps of both majors a library list longer than the tiles can move the second section once in a wide panel too.

## Answers that must stay
Which version, and how it is known: heading. Which app, how much of it, where is the router: tiles. Which libraries, and does one not fit: the list. How many attributes: status bar of Components.

## Noise review
Gone: a box with three facts, the attribute count, one store name, "9 packages". New: nothing.
