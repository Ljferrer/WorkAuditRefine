---
name: a-mirror-parity-test-that-stubs-a-callee-cannot-see-the-rule-the-stub-replaced
description: A mirror parity test stays green on a rule that its engine stub replaces
metadata:
  node_type: memory
  type: project
  keywords:
    - mirror test
    - parity
    - drift guard
    - stub
    - remintBlock
    - parking rules
    - steer.mjs
    - sandbox cannot import
  provenance: code-verified
  slug: a-mirror-parity-test-that-stubs-a-callee-cannot-see-the-rule-the-stub-replaced
  phase: 2026-12-30-steer-a-running-phase/phase-1 task 1.1
  tags:
    - tests
    - mirror
    - steering
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2026-12-31T22:48:28.277Z
---

`steer.mjs` holds a hand copy of the engine's parking rules, because `workflow-template.js` cannot export.
`steer.test.mjs` compiles slices of the engine source and compares both copies over every row shape.
That is a good pattern for a mirror of sandbox code. Its limit is the stub list.

**The gap.** `engineRules` stubs `remintBlock` to return null.
In the engine, the polish and terminal passes call `remintBlock` before `parkFixless`. On a hit they park nothing.
`sweepParks` and `terminalParks` in `steer.mjs` have no such check.
The watcher can therefore show a behavior question that the engine never holds. The parity test stays green.
`receipts` withdraws the extra question when the phase return carries its asks.
The gate-audit raised this as an ask with two options: accept the gap, or mirror the check. No ruling was known at land.

**How to apply.** For each stub in a parity test, ask if the real function can change the route.
If it can, compare that arm too, or name the gap in a comment beside the stub.
When you change a parking rule in `workflow-template.js`, change `steer.mjs` in the same commit.

Verify still present before acting. Found in `skills/war/assets/steer.test.mjs` (`engineRules`), `skills/war/assets/steer.mjs` and `skills/war/assets/workflow-template.js` at landed tip 652005c8.
Related: [[weak-test-assertion-passes-without-feature-being-exercised]], [[steer-and-flame-scripts-landed-with-known-residuals]].
