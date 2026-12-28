## Why

Feature R99/20 (group 8, user, assessment section 2, L). Depends on no other change of this round.

"Who logs the user out?" `SessionStore.user` turns null at some moment. The Services tab only offers "Log to console", which shows one moment.

## What Changes

- First the room: one shared "own write" for edits of components, nested values and services, and watches kept by the object that holds the value.
- Log changes to console (W) and Pause when it changes (B) on the rows of State in Services: same menu, words, badges and keys.
- One value has one watch, whichever row switches it on.
- An edit in the panel, also of a nested value, never pauses.
- The watches come back after a reload when the service exists within 5 seconds.

**Aurelia 1:** same, without the line that wrote. A pause comes after the writer has left the stack.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `property-watch-and-break`: Watch a value of a service; One value has one watch; Service watches are restored after a reload; Inspector edits never pause; Row menu eligibility and closing
- `services-tab`: Watched values in State
- `timeline-recording`: Watched change rows

## Impact

- `src/hook/property-watch.ts`, `property-path.ts`, `services.ts`, `watch.ts`, `install.ts`, `timeline.ts` (`recordChange`)
- `src/sidebar/components/property-list.ts` (`keepProperties`), `services-tab.ts|html`, `src/devtools/watch-keeper.ts`
- Bytes: measured in scratch builds, never run: the plain way costs 816 bytes and does not fit together with R99/21; with the restructured watcher service watches end 125 bytes below HEAD. Real code will cost more. hook.js has 1,064 bytes free.
