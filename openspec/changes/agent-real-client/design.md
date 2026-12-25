## Context
Read in the published package 1.17.0 (nothing was run):

- `open_devtools` exists and is on by default (option `devtoolsComments`). It calls Puppeteer's `page.openDevTools()`, for which the code names Chrome 144 as the minimum.
- `list_3p_developer_tools` first asks Chrome for a `devtoolstooldiscovery` listener on `window`, so our tools are missing until the hook is installed. `execute_3p_developer_tool` asks again on every call and awaits `execute`, so a tool may answer late.
- A started Chrome has no extensions unless `--categoryExtensions` is set; that also adds `install_extension` with a path to an unpacked folder. It is not offered together with `--browserUrl`.
- The client sends usage statistics by default and trace addresses to CrUX; both can be turned off.
- Results: elements become snapshot uids, class instances become a text, plain objects stay.

On this machine: Chrome 159, Playwright's Chromium 1248, Node 24.

## Verify first
- Way A, attach: Playwright's Chromium with `dist/` loaded, a fresh temporary profile and a debugging port; the client with `--browserUrl` and `--categoryExperimentalThirdParty=true`. Call `open_devtools`, then `list_3p_developer_tools` until the group appears. Does our devtools page load? How long does it take?
- Way B, one config: the client starts the installed Chrome itself with `--isolated`, `--categoryExtensions` and `--categoryExperimentalThirdParty=true`; `install_extension` with `dist/`, then `open_devtools`. Same questions.
- After a reload of the page: how long until the tools are back, and what does a call in between answer?
- Does the client keep page elements alive after `take_snapshot`? The leak check (item 6) would report them as leaks. Test: snapshot, remove a component, collect garbage, look at a `WeakRef`.
- Does the stack of a console message reach the agent (`get_console_message`)? Item 3 may use it.

## Decisions
- Start: `npx -y chrome-devtools-mcp@1.17.0 --no-usage-statistics --no-performance-crux`, over stdio. The helper speaks JSON-RPC by hand (initialize, tools/list, tools/call), about 60 lines; no package.
- A fresh temporary `--user-data-dir` per run, removed afterwards. Only processes the helper started are closed.
- When `open_devtools` does not load our devtools page, the manual way stays and the docs say so. No permission, no `web_accessible_resources`, no pressing keys in DevTools.
- The answers go into this file under "Result" as a table: way, works or not, time, message.
- The developer of this item may run this one trial and its spec. Every other e2e run is QA's.

## Noise review
Nothing visible.
