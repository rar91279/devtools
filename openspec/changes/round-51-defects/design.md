## Context

Contracts: architecture section 4 (pull via `inspectedWindow.eval`; `getPageUrl` reads `location.href`). No new `types.ts` additions. The Router tab already retries its origin read after a navigation (`router-tab.ts` `onPageNavigated`, `ORIGIN_RETRY_MS = 200`, `ORIGIN_RETRIES`).

## Decisions

**D1 Origin read after a navigation (R51-1).** `refreshStars` becomes "read the origin, retry while it fails": a failed or empty read leaves `editor.origin` and `starsOrigin` unchanged and schedules one more read after 200 ms, at most 10 times (2 s); a new call cancels a pending retry; the timer is cleared on detach. Only a successful read calls `editor.setOrigin(origin)` and, when it differs, re-reads the stars. A real move to another origin is still picked up as soon as the new page answers. Rejected: only keeping the last origin (a cross-origin navigation would keep the old root until a frame change); only retrying (stars and the root flicker to empty during the retry window).

**D2 Name gives way last (R51-2).** `.property-value` gets `flex: 1 1 0` (basis 0: it never pushes the row wider, it takes what is left); `.property-name` becomes `flex: 0 1 auto` with `max-width: 60%` and `min-width: min(6ch, max-content)`. At normal widths the name keeps its full width (the value takes the rest, as since `d539846b`); when the row runs out, the name ellipsizes down to about six characters and the buttons stay inside. CSS only. Rejected: a container query that lowers the 60 % at 200 px (one more breakpoint to keep in step with the pane widths).

**D3 Record creations cost (not a defect).** The target in `memory-creation-flamegraph` design D5 is "+2 ms on the click test median"; QA measured the click test at 3.8 ms on Aurelia 2 and 2.7-4.1 ms on Aurelia 1 with idle at 4.5-5.6 and 3.1-4.3 ms, so the target is met. The 20-added-users run is an extra run of creation-heavy work that the developer added; the developer's own numbers there were +2.5 ms (5.5/8.0, 4.7/7.2, 3.3/5.8 ms), the same as QA's +2.4 to +3.8 ms; that is about 0.12-0.19 ms per user card, recording is opt-in, off by default and costs nothing while off. The rate stays 1 in 10. The round 52 QA records the 20-user numbers again as a watch; it becomes a defect only if Record creations on the click test goes above idle + 2 ms.

## Risks

- A page that never answers `location.href` (crashed renderer) keeps the previous origin's root and stars for that panel; harmless, the next successful read corrects it.
- `flex: 1 1 0` on the value could change wrapping of the inline editor; `.property-editor` keeps its own `flex: 1 1 auto; min-width: 40px` and is checked in the rendered test.
