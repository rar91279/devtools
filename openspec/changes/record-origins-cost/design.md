## Context
`createOriginCapture` (`src/hook/origins.ts`) takes up to 30 frames per call and trims them to 20. It is read by the message log and the store. architecture.md section 4: no contract changes.

## Verify first
- Which calls run it: publish and dispatch only, or also the framework's own messages. Checked: also the framework's messages, and a dispatch while the Store log is paused; the note lists every case.

## Decisions
- Cases: publish and dispatch; off and on; a call from 5 and from 40 frames deep; a small page and a busy one (1,000 calls in a row, 200 subscribers); Aurelia 1 and 2.
- Numbers: median and slowest time per call, the difference, and the memory of a full log with stacks.
- Developers run it in Bun and mark the numbers as such. The numbers that count come from QA in Chrome, alone on the machine.
- The note ends with a recommendation for the default and what the user would notice. No code changes the default.
