## Why
`Longest script: click → slowClick() (301 ms)` is dead text, Ranked puts 0.4 ms first after a click of 300 ms, and one navigation shows two times. Feature: round 98 item 9, review points 3, 7 (Ranked) and 12 (Profiler). Depends on: `one-notation`.

## What Changes
- Sources and Editor at the longest script when it is a plain method call of a known component, title `Open slowClick() of app in Sources`.
- One line above Ranked when something longer is not in it: `Not ranked: click → slowClick() 300 ms`. The name opens that activity.
- Tooltip of Total: `Hooks and updates. Event handlers are not included.`
- The second time of an activity, `303 ms frame`, moves into the tooltip of the first. While Slow interactions is shown, Waterfall and Ranked are hidden.

## Capabilities
### Modified Capabilities
- `profiler-tab-ui`.

## Impact
`profiler-tab.*`, `src/shared/profile.ts`; profiler.adoc.
