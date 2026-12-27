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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
