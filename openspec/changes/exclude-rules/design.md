## Context

Code read on HEAD `cb0467be`. Contracts: architecture section 4 ("UI <-> page": pull through `inspectedWindow.eval`, push through `postMessage`); stored settings reach the hook through `PREF_HOOK_CALLS` in `src/devtools/devtools.ts` (applied after each install and on `storage` events, with or without a surface open).

- `src/hook/timeline.ts:218` `push(row)`: numbers the row, `followCause(full)`, stores, `trim()`, emits `timeline`. Every layer of both versions calls it (`v1-timeline.ts` through `ctx.push`). Callers use the returned row (`warnings.set(text, push(row))`, navigation rows updated later).
- `src/hook/message-log.ts:151` `record(ea, channel, message)`: builds `MessageLogEntry` (`name` is the channel string or the class name), pushes it, holds the payload, emits `message-logged`.
- `PREF_TIMELINE_LAYERS_OFF` shows the pattern for a JSON preference read with a parser.

## Decisions

**D1 Rule shape (types.ts).** `export type ExcludeRule = { on: 'event'; layer: TimelineLayer; title: string } | { on: 'component'; name: string } | { on: 'message'; name: string };` Preference `PREF_EXCLUDE_RULES = 'au-devtools.excludeRules'`, a JSON array; the reader drops malformed entries and caps the list at 50 (more is a sign of misuse and keeps the eval argument small).

**D2 Matcher (`src/hook/exclude-rules.ts`).** `createExcludeRules()` returns `{ set(rules: unknown): void; timeline(row): boolean; message(name: string): boolean }`. `set` validates and builds three `Set<string>`s (`layer + '\u0000' + title`, component names, message names). `timeline(row)` is `events.size + components.size === 0 ? false : events.has(...) || (row.componentName !== undefined && components.has(row.componentName))`. O(1) per row; with no rules one size check. Exact, case-sensitive match: names come from the rows themselves, so no pattern language is needed.

**D3 Where it applies.** `timeline.ts` `push`: if `rules.timeline(row)`, return the numbered-free row object (`{ ...row, id: '', seq: 0 }`) without `followCause`, storing, trimming or emitting, so callers keep working and the row never becomes a cause. `message-log.ts` `record`: return before building the entry when `rules.message(name)` (also before the stats update, so the Subscribers "published" badge counts only recorded messages; say so in the guide). The plain Timeline Event bus rows are matched by their own event rule, not by the Messaging rule: the two tabs keep separate rules, as their chips show.

**D4 Hook contract.** `install.ts` creates one matcher, passes it to `createTimeline` and `createMessageLog` deps, and exposes `setExcludeRules(rules)` (returns `true`). An older hook lacks it; `hookCall` already checks for the method.

**D5 Devtools page.** One `PREF_HOOK_CALLS` row `{ key: EXCLUDE_RULES_PREF, method: 'setExcludeRules', args: () => [readExcludeRules()] }` (same literal-key check as the other rows). If the leftovers change already widened the row for the Hide values pattern, follow its form.

**D6 UI.**
- The shell keeps `excludeRules` (read on start, written through `writePref`, synced across surfaces by the existing `storage` handling) and offers `addExcludeRule(rule)` / `removeExcludeRule(rule)`; the tabs call these.
- Timeline Event detail, Event section: text buttons in the Components-header style "Exclude this event" (title: "Stop recording <layer word> <title> rows") and, when the row has `componentName`, "Exclude <name>". Messaging message detail actions: "Exclude this message".
- Under each toolbar a chip row (`role="list"`, label "Not recorded") with one chip per rule of that tab: "<title>" with the layer word as title for events, "<name>" with "component" for components; each chip has a × button labelled "Record <name> again". The row is hidden when the tab has no rules.
- Adding a rule announces "<name> rows will not be recorded"; removing announces "<name> rows recorded again". Rows already shown stay.
- A loaded Timeline file ignores the rules (it is a file, not a recording).

**D7 Measure first (cost).** Before and after with `HOOK_MEASURE`: Timeline with 500 clicks on both fixtures, no rules and 10 rules; the no-rule run must stay within the run-to-run spread. Record in Results.

## Results

(filled by the Developer)

## Risks

- A forgotten rule hides rows the user later looks for: the chip row stays visible while any rule exists.
