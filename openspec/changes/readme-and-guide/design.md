# Design

## Context

Guide sections (`docs/user-guide.md`): Install, Open the inspector, Detection notices, Components tab, Highlight/picker/reveal, Apps in iframes, Timeline, Profiler, Memory, Router, Services, Store, Messaging, Plugins, Elements pane, Settings, Keyboard shortcuts, Narrow layouts, Opting out, Aurelia 1 differences, Known limitations, Troubleshooting. Antora pages: `index`, `components`, `timeline`, `profiler`, `memory`, `router`, `services`, `store`, `messaging`, `plugins`, `elements-pane`, `console`, `settings`, `shortcuts`, `aurelia-1`, `troubleshooting`.

## Decisions

**D1 README.** Replace the WIP block with `Release candidate: 2.0.0-rc.1. Not yet on the Chrome Web Store; install it from a local build (see Installation).`; Features: one line per tab in the panel's order (Components, Timeline, Profiler, Memory, Router, Services, Store, Messaging, Plugins), then Elements pane, Performance track, Console references, Aurelia 1 and 2; Current Limitations: one line linking the guide's Known limitations (the Map/Set line moves there if not already); Release Process: pre-releases per `rc1-version`; Installation keeps the local build steps.

**D2 Guide pass.** For each section: open the RC1 build on the fixtures (headless screenshots from the docs spec suffice), compare every sentence, fix what differs. Known limitations: keep the Goes to limit; add `Updates that run inside a component's own activate count in its own time and in Updates.` under Profiler; remove any limit rounds 20-22 fixed (the leak check note only if item 2 needed it). Every name follows design-constraints §10.

**D3 Antora.** Each page's prose equals its guide section (images aside); a throwaway `bun` script strips AsciiDoc and Markdown markup and diffs; not committed.

**D4 TODO.md.** Deleted; README "Contributing" keeps the development steps it already has.

**D5 Links.** A throwaway `bun` check resolves every relative link in README, the guide and `docs/deployment.md`.

## Copy

README status line and the Profiler limit sentence above; everything else is a correction to match the build.

## Risks

- A guide sentence that describes behaviour no test pins may be wrong in a way the pass misses; the walkthrough of item 11 reads the guide once more.
