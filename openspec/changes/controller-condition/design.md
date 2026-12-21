## Context

Read on HEAD `bb7b71d3`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD (open): `src/hook/template-snapshot.ts:129-149` sets `expression` only for `repeat` (`unparseExpression(repeatVm.forOf)`); `if`/`else` read `vm.value` for `condition`; `switch`/`case` nothing. `unparseExpression` and the binding AST lookup (`binding.ast || binding.sourceExpression || binding.expression`, `:227`) already exist in the module. The panel prints `ctrl.expression` when it is set (`inspector-view.html` `.controller-expr`).

## Verify first

1. In the fixture's `if` controller, find the binding whose `target` is the `if` view-model and `targetProperty` is `value` (on the host controller's `bindings`, or on the template controller's own controller); note where it lives on Aurelia 2.
2. Check Aurelia 1's template controller read: is there a `If` binding with a `sourceExpression` reachable from the same walk? If not, Aurelia 1 stays as it is (no equivalent cheaply reachable) and the commit body says so.
3. Prototype and measure `build/hook.js`; above +200 bytes, drop `else` pairing first, then `case`; above +200 with `if` alone, stop and record it in the backlog as not built.

## Decisions

**D1 Expression from the value binding.** For `if`, `switch` and `case`, find the `value` binding targeting the view-model and `unparseExpression` its AST, in the existing walk; no new hook call, no tree change.

**D2 No tree badge.** Noise and per-tree-read bytes (NI4); ASK USER 1 keeps it open.

## Not done

- The muted tree badge of 3.9 (ASK USER 1, default not built).
