## Context
Backlog, open: the dot of the Profiler stays when an agent stops its recording while another tab is shown, because `poll()` asks only while its tab is visible. It is the same code, so it is taken along.

## Verify first
- How a tab learns that its recording ended while it is hidden: an event of the stream or a read when the tab bar draws. No new poll of the page.
- "Origin" for a service keeps its word.

## Decisions
- The dot has the name of the tab and "recording" in its accessible name, as today.
- The Overview line has the same words and the same way to the tab for all four.
- The stop by an agent is seen without a visit to the tab. If that needs hook bytes, it stays in the backlog.
- Stored settings keep their keys; only labels change.

## Risks
- The setting has a hint and a link from two tabs; all three change together.

## Results
### Verify first
- The end of a recording in a hidden tab. Timeline: the hook pushes it. Memory: its poll runs hidden too. i18n: only a reload can end it from outside, and the tab hears of that. Profiler: the page already posts `agents-recorded` when an agent has stopped its profile, and every extension page gets it. The panel reads the status once then, after a reload, and when another tab is opened. No hook bytes, no new poll. The page can forge the event; it only causes that one read.
- "Origin" for a service keeps its word; no text about services changed.

### Decisions made while building
- The accessible name of the dot was not there: it was hidden from screen readers. It is now an image named "recording".
- The tab's label gives the title of the dot and the line in the Overview; there is no text per tab any more.
- The checkbox in Settings keeps "Record where actions and messages come from": alone in a list, "they" would name nothing.
- "This event was dropped from the buffer." stays, as the requirement has it: it names where the event was, not the limit.
- `overview-tab` has a delta too, because its requirement named only two recordings.
- The names of requirements stay, so that later changes find them.

### Left out
- A profile that an agent starts while the panel is open has no dot until the Profiler tab is mounted again. The hook sends nothing at a start, so this needs hook bytes (backlog).
- A profile that stops at its limit loses its dot with the next change of the tab, for the same reason.
- An i18n recording that goes on in a frame the panel left has no dot when the panel comes back, until the i18n tab is opened. The tab does not load the plugin script unseen.

### Bytes
hook.js 258,768, hook-plugins.js 19,918, hook-agents.js 29,941, prehook.js 3,714: unchanged by this item.

The unit tests were written beside the code, not seen red first. Playwright was not run.
