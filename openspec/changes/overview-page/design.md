## Context
Everything below is read today or known in the panel. architecture.md section 4: no contract changes.

| Fact | Source | Cost |
|---|---|---|
| Version, libraries, mixed versions | `getPackageVersions` | none; up to 2 s on a stalled dev server, so it fills in later |
| Vite dev server | `frameVersions().vite` | none, must be handed out |
| Components, attributes, most frequent component | the tree | none |
| Still activating, longest time | `pendingSince` in the tree | none |
| Route, number of routes | `getRouterSnapshot` | in place |
| Stores, plugins, host tag, hydrated, not started | `getApps` | in place |
| Problems | the Problems list of the shell | none |
| Page address | `getPageUrl()` | one small read |

Left out: bindings, listeners and memory (they walk the page), start time (known only with the pre-hook), number of services and of resources (one more read each, and the number helps nobody), dirty-checked count (on demand, `has:dirty`), scores and tips.

Links, checked on 2026-12-24, all answer 200: https://aurelia.io, https://docs.aurelia.io, https://aurelia.io/docs, https://github.com/aurelia/aurelia, https://github.com/aurelia/framework, https://discourse.aurelia.io.

## Verify first
- `images/128.png` at 56 px on both themes. It is copied into `dist/` already.
- That `tests/spacing.spec.ts` accepts lengths kept as custom properties in `overview-tab.css`.

## Decisions
- Layout of the UX expert: content at most 960 px wide, logo 56 px, heading 24 px / 600, sentence 13 px, tiles with radius 8 px and numbers of 22 px. Background of the header: a quiet gradient of 10 % magenta (dark 14 %) into `--bg`; none in forced colours.
- Tiles: UX proposes six, DevEx four. Decision: four, Components, Routes, Store and Problems. Services and Resources would cost a read each on every opening for a number that leads to nothing. A tile without content is not drawn.
- Sentence: "The web framework that stays out of your way." ASK USER; default: this one.
- Several apps: one header, then per app a 16 px heading with its tiles. With both majors the header says "Aurelia" and offers both docs links.
- App name: the root's name, with the page address beside it, because roots are often just `app`.
- "This page" keeps the recordings and the apps in iframes. The first-run hint stays.
- Narrow (320 px): logo 40 px, tiles in two columns, version box under the heading.
- The freedom of style is for this page only: its classes start with `overview-`, its styles stay in `overview-tab.css`, and a unit test checks both. design-constraints.md gets the exception in one sentence.
- Nothing is loaded from the network. No polling.

## Noise review
The user asked for this content. Every tile leads somewhere; facts without a value are not drawn.

## Risks
- Tiles are buttons with a number, a label and a detail: the accessible name reads "Components, 20, 7 attributes".
- Late versions must not move the tiles: the version box keeps its place with "Aurelia 2" first.
