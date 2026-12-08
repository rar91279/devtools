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

## Build notes

- **README.** Beyond D1, the README's own Services, Store and binding-expression sections were dropped in favour of the guide's: they had drifted (a Store **Reset** with Shift+R that the tab no longer has, Ctrl+[ / Ctrl+] for tab switching instead of Alt+[ / Alt+]). The "Event-Driven DevTools Panels" section said the panel renders no custom panels; the Plugins tab shows them, so it now points to the Plugin API. "Both source and built files should be committed" was wrong (`dist/` is ignored) and is replaced. The opt-out notice is quoted as the build shows it.
- **Guide pass (D2).** Read against the RC1 build at `45d59af` with two throwaway `bun` checks plus reading the sections they flagged, not a click-through of every sentence: every quoted string and bold label in the guide was looked up in `src` (the misses were templated text or Chrome's own labels, checked by hand), and the guide was compared sentence by sentence with the Antora pages, each difference checked in `src`. Fixes: the intro and the tab list name Memory and every tab; the Store note for a page without the early hook quoted notices that do not exist (guide "Time travel unavailable on this page", Antora "Time travel is off …") and now quotes the build ("The extension was not active when this page loaded, so new actions are not shown and time travel is off." with **Reload page**); the Elements pane search badges are `no host element` and `shadow DOM`, and the pane has neither Show in Services nor Show in Router; the Router header shows the URL only when it differs from the path; Errors rows read Error, not ERR; Troubleshooting names Messaging for minified names and gains the Console drawer entry Antora had. Known limitations gain the Profiler own-time sentence (also in the guide's Profiler section and Antora `profiler.adoc` Limits) and the Console drawer line Antora had; the stray blank line inside the list is gone. No limit fixed in rounds 20-22 was still listed.
- **Antora (D3).** After the fixes the remaining sentence differences are wording and markup only (Antora uses `kbd:`, Esc and arrow glyphs and splits some sentences differently), not facts.
- **CLAUDE.md.** The overview names both surfaces; Key Files add `panel.html`, `panel-app.ts`, `devtools-shell.ts`, `src/sidebar/styles/` and the docs; Extension Scripts add `prehook.ts`, the link handler and the per-area hook modules wired by `install.ts`; Build Output adds `sidebar.css`, the shared chunks and the copied devtools page.
- **Links (D5).** A throwaway `bun` check over README, the guide, `docs/deployment.md`, `docs/store/listing.md` and `PRIVACY_POLICY.md` resolves every relative file and Markdown heading anchor; it was seen to report a missing file and a missing anchor.
