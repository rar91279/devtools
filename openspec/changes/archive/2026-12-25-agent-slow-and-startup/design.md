## Context
- `reloadAndRecord` in `sidebar-debug-host.ts` reloads with `inspectedWindow.reload({ injectedScript })`; the hook reads `RecordOnStart` once at its start.
- An open Timeline tab starts its recording again after a reload. The hook in the new page knows nothing of the agent's claim, so its `stop` answers "An agent did not start this recording" (read in code, not tried).
- `startupOf(profile, componentId, v1)` and `compareActivities(before, after)` are pure functions.
- The page forgets everything on a reload; only the devtools page lives on.

## Verify first
- The claim over a reload, red first: agent starts, page reloads with the Timeline tab open and closed, agent stops.
- Does the client bear it when the page reloads right after a tool has answered?
- Size of a recording that is kept for the comparison: the start of both fixtures, and 500 activities.

## Decisions
- `aurelia_profiler` `start` with `reload: true` answers first ("The page reloads now. Call stop when it is ready.") and reloads 100 ms later. The page signals `agents-reload`, again without a payload; the devtools page uses its own fixed configuration (Profiler and Timeline, marked as the agent's). A page that forges it reloads itself, which it can do anyway.
- It refuses while the panel records or measures a startup.
- `stop` with `component` (a name; ids change with a reload) adds the steps of its first activation: name, `ms`, `own`, `waiting` and what it waited for, then children and total.
- Per activity `waitedFor`: at most 3 requests with address, `ms` and status, by `waitedFor` of `profile.ts`. Query strings pass Hide values.
- `stop` with `compare: true` adds the 10 largest changes against the agent's previous recording. The hook asks the devtools page to keep that recording (at most 2 MB, one per tab); it gives it back only to a page of the same origin, and drops it when the origin changes or DevTools closes. Nothing is written to a storage.
- The claim travels with it: the devtools page marks the recording as the agent's when it goes on after the reload.
- "The recording stopped at its limit" and the notes of the panel come from the same constants.

## As built
- **Claim:** the hook says in its config and in `timeline-config` that an agent began the recording (`agent`), and the Timeline tab hands that back when it starts the recording again in the new page. The devtools page would have had to win a race against the tab, and a claim that waits in the page could fall on the user's next recording. A `recording: true` without `agent` ends the claim: the user wants the recording too. With the Timeline tab closed the recording does not go on, as before.
- **Reload:** it also refuses while the Timeline records, because the marked recording would take the user's. The `stop` of the Profiler ends the Timeline that came with the reload.
- **Previous recording:** kept as one span per row that Compare shows (`summed`), which gives the same comparison. The page holds it too, so a second `stop` in the same document waits for nothing; DevTools closing drops both. The devtools page hands it over before the judgement script, which every `stop` waits for, so it needs no signal and no wait of its own.
- **Size (bun, made-up spans, not Chrome):** one activity of 400 spans: 60,623 characters whole, 9,691 kept. 500 activities of 40 spans: 3.0 million whole; 1.5 million kept with 15 component names, 2.4 million with 40, which is over the limit and is not kept. Summing, writing, reading and comparing 500 activities takes 35 ms.

## Noise review
Nothing new in the panel. While an agent records, Record shows as pressed, as today.
