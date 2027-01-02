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
  modified: 2027-01-01T06:25:48.926Z
---

`steer.mjs` holds a hand copy of the engine's parking rules, because `workflow-template.js` cannot export.
`steer.test.mjs` compiles slices of the engine source and compares both copies over every row shape.
That is a good pattern for a mirror of sandbox code. Its limit is the stub list.

**The first instance (closed in phase 3 by 5c9dd1f9).** At tip 652005c8, `engineRules` stubbed `remintBlock` to return null.
`sweepParks` and `terminalParks` in `steer.mjs` had no re-mint check, so the watcher could show a question that the engine never holds.
The parity test stayed green. Both functions now call `reminted`, and `engineRules` compiles the real `remintBlock`.

**The second instance (open at tip 53a92024).** A filter outside the compiled slice is as invisible as a stub.
Phase 3 added `judgedOf`, which drops findings on a stopped End state before `routeGateAuditRows` runs.
`engineRules` compiles `routeGateAuditRows` without `judgedOf`, so no parity test sees that the watcher lacks the rule.

**How to apply.** For each stub in a parity test, ask if the real function can change the route.
If it can, compare that arm too, or name the gap in a comment beside the stub.
When you change a parking rule in `workflow-template.js`, change `steer.mjs` in the same commit.
Also check what filters the rows before they reach the compiled slice.

Verify still present before acting. Found in `skills/war/assets/steer.test.mjs` (`engineRules`), `skills/war/assets/steer.mjs` and `skills/war/assets/workflow-template.js` at landed tip 53a92024.
Related: [[weak-test-assertion-passes-without-feature-being-exercised]], [[steer-and-flame-scripts-landed-with-known-residuals]].

> archived 2027-01-01: resolved — moved to archive
