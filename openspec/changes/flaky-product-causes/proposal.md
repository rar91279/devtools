## Why

Some flaky tests have product causes that real users meet too. They show up on a slow machine or in a visible window:
- A call made while hook.js is still installing answers "DevTools hook not available". On a slow machine, a user who presses Record right after opening the panel gets that error.
- Services can stay empty for good, because one stuck read keeps `pollPending` set.
- An event aggregator first seen before its container is listed stays unknown until the next tree change.
- The Sources pane may miss the paused component when it is shown after the pause.
- The panel learns of an agent's stop only after a 2 s quiet window. A read sent before the stop leaves it on "recording".
- In a visible Chrome window, the first arrow-key step of a split pane jumps 7 px further than the others.

Review round 86: H2, H3, H5, H6, H7, H8.

## What Changes

- Panel calls made while the hook is installing wait for it, at most 3 s, instead of answering "DevTools hook not available".
- Services: the container and registration reads time out (`withinTimeout`), so a poll can never stick.
- Message log: on a lookup miss, the child aggregator list is read fresh once before the aggregator counts as unknown.
- Sources pane: when it is shown while the page is paused, it reads the paused component once more.
- The hook emits `timeline-config` when recording turns on or off, an agent's stop included. The Timeline tab follows it at once.
- Split pane: an arrow-key step starts from the start pane's rendered size, so every step is exactly 16 px (64 px with Shift).

## Capabilities

### Modified Capabilities
- `devtools-panel`: hook calls wait for a pending install.
- `services-tab`: the poll never sticks.
- `message-bus-inspection`: a child aggregator is found after a late container.
- `sources-sidebar`: the paused component is read when the pane is shown.
- `timeline-tab-ui`: the panel follows a recording change at once.
- `split-pane`: the first key step starts from the rendered size.

## Impact

Code:
- `src/sidebar/sidebar-debug-host.ts`
- `src/panel/tabs/services-tab.ts`
- `src/hook/message-log.ts`
- `src/sources/sources-app.ts`
- `src/hook/timeline.ts` (or the configure path in `install.ts`)
- `src/shared/types.ts` (event kind)
- `src/panel/tabs/timeline-tab.ts`
- `src/sidebar/components/split-pane.ts`

Plus unit specs. Hook at most +150 bytes (`timeline-config` +80, message-log +70). Aurelia 1 and Aurelia 2.
