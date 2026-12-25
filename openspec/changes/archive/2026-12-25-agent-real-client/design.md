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

## Result
Tried on 2026-12-25, headless, Windows. Way A: Playwright's Chromium 1248. Way B: the installed Chrome 159 for the trial, Playwright's Chromium in the spec.

| Question | Way A, attach | Way B, the client starts Chrome |
|---|---|---|
| `open_devtools` loads our devtools page | yes, Aurelia 1 and 2 | yes, Aurelia 1 and 2 |
| Its answer | after 5.1 s, always: the client waits 5 s for a DevTools object this Chromium lacks | after 0.5 to 0.7 s |
| Our tools are there | 0.8 s after the call starts, so before it answers | up to 0.4 s after the answer |
| Before `open_devtools` | "No third-party developer tools available." | the same |
| After a reload | the next call answers, 15 to 55 ms; six calls right after a reload by the page all answered | the same |
| Extension | loaded in the profile by hand once | `install_extension` in every session: a kept profile does not keep it |
| Page open before the install | not tried | works without a reload |

- Way B refuses the path of the extension ("is not within any of the configured workspace roots") unless `--filesystemRoot=<folder>` names it. A client that tells its roots allows those too.
- DevTools belongs to one page: a page from `new_page` needs its own `open_devtools`.
- With several pages every call needs `pageId`; that is the default of the client.
- A tool that answers after 5 s works: the client waits for it.
- Console stacks reach the agent: `get_console_message` gives the stack of a `console.warn` and of an uncaught error, with the async part.
- `take_snapshot` and `click` keep no removed element alive. Two things do: an element given to a page tool by uid (until the page reloads), and an element in the answer of a page tool, such as `host` of `aurelia_component_state` (until another tool answer has an element). An element logged to the Console stays too, as always with DevTools open.
- Offline, `npx` needs about 80 s to give up; the spec then skips with "chrome-devtools-mcp@1.17.0 cannot be fetched: npm error code ECONNREFUSED".
- Not tried: a visible window, `--autoConnect`, Chrome Web Store installs, and an extension loaded by hand into the profile of the client.

Both ways work, so no step has to say "open DevTools by hand". The spec runs way A on both fixtures and way B on Aurelia 2.

## Noise review
Nothing visible.
