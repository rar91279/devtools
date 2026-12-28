## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 The component, its page and its route in both apps.
- [x] 1.3 Adjust the specs that count routes, without running them.
- [x] 1.4 Build both fixtures. No bun.lock changes.
- [x] 1.5 Docs in sync: `e2e/fixtures/README.md` if it lists the pages.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] the page shows on both fixtures and the graph of `order-form` draws.
- [x] 2.2 Screenshot of the graph.

## Results

Verified first:

- Two specs list all routes: `aurelia1-hook` and `router-hook`. Both have the new one now. The others look routes up by path or match a number of any size.
- The page is not in the navigation bar. A hint in the Router card of both apps names `/order`.
- The compat fixture needs nothing.

Built:

- `src/pages/order-form` in both apps, route `order`: 26 fields and 14 getters are 40 properties. `internalNote` and the frozen `limits` come on top; nothing reads them in the template or a getter, and the button "Order for …" writes `internalNote`.
- The graph has 88 boxes on Aurelia 2 and 84 on Aurelia 1, where each text binds as a whole. All 40 properties are drawn. The plan said about 100.
- The fields have classes such as `customer-name`, so the boxes of the page parts can be told apart and found by name.
- `tests/order-form-fixture.spec.ts` counts the boxes on Aurelia 2 and keeps both apps the same. The number for Aurelia 1 comes from its built app, run once in happy-dom.
- Both fixtures built. No package.json and no lockfile changed.

Bytes, all unchanged: `hook.js` 258,935, `hook-plugins.js` 19,858, `hook-agents.js` 29,972, `prehook.js` 3,714.
