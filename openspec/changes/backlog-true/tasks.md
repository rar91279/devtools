## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 All rows, newest first; one commit for closed rows, one for merged ones.
- [x] 1.3 A short table at the end of "Round 102": how many rows were open, closed, merged and left.
- [x] 1.4 `openspec validate --all --strict` is green.

## 2. QA (one QA at the end of the round)

- [x] 2.1 Ten closed rows, picked by QA, are really done at HEAD.

## Results

Built on 2026-12-29. Documents only: no code, no bytes, no changelog line.

- Open rows in the tables of rounds 85 to 102: 117 before, 28 closed, 17 joined, 5 removed, 67 left. The table stands at the end of "Round 102" in the backlog.
- Verify 1: every open row was read. Most rows about behaviour were compared with the code; wishes and rows that only a browser can show were not, and stay open. `template` of the agent tools and the property list were tried with the real packages of both versions in a temporary unit test, which is deleted.
- Verify 2: true for the pairs, with two differences. The own plugin in the Plugins line is no open pair: 100/8 built it. "Most time in" was split by 102/12: the frame and its component are done, the method, the lifecycle step and the words of the panel stay as three rows.
- Verify 3: five such rows are removed.
- Verify 4: the rows of round 102 have their final state.
- "Waiting": 1 to 5 are done, 6 to 11 are left. Playwright 1.62.1 brings Chrome 151, and npm has no newer 2.1 build, so 7 and 8 still wait.
- Found: Conditions on Aurelia 1, twice open, were built in 90035473. The head of the file linked a page that c8450f28 had removed.
- Rounds up to 84 were only searched for rows that say open, waiting or not built; eleven of those got their final state.
