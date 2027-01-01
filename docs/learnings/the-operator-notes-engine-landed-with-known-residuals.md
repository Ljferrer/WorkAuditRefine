---
name: the-operator-notes-engine-landed-with-known-residuals
description: The operator-notes engine landed with known residuals for phases 3 to 6
metadata:
  node_type: memory
  type: project
  keywords:
    - operator notes
    - applyRuling
    - citationPrefill
    - ruled ask
    - notes-read
    - recoveredNote
    - CLAUDE.md helper list
    - steering residuals
  provenance: code-verified
  slug: the-operator-notes-engine-landed-with-known-residuals
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1
  tags:
    - residuals
    - steering
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T02:32:59.662Z
---

Phase 2 landed the notes engine in `skills/war/assets/workflow-template.js` with these gaps.

- **A ruled ask can keep its citation prefill.** `recordAced` checks `asks[i].ruling` before it sets `citationPrefill`. That covers the order "note first, citation later".
  In the other order, a citation absorb merges in an early wave and a note rules the ask afterwards. `applyRuling` sets `a.ruling` and does not delete `a.citationPrefill`.
  The `asks` projection of the handoff then prints both keys, so an interactive Checkpoint asks the operator to confirm a question that a note already ruled.
  Two seats raised it in the fifth audit round as an `absorb` with the fix `delete a.citationPrefill` in `applyRuling`. It shipped unfixed. See [[in-diff-absorb-autofixable-finding-can-ship-unfixed-despite-a-real-fix-round]].
  The steering-1 test "a citation absorb that the sweep merges leaves a ruled ask in place" covers only the first order.
- **The empty-file rule of the notes-read prompt can match a failed read.** The prompt says that output with no `@@` line means an empty file. An error text has no `@@` line either. The read fails open, so the cost is a lost log line. See [[git-diff-no-index-of-an-empty-file-exits-1-with-a-header-and-no-hunk]].
- **Two texts can say that no gate ran for a recovered task when one did.** They are the `RECOVERED TASKS` prompt line and `recoveredNote`. This needs a task that merged before a relaunch and a note's late fix that merged. An audit seat traced the effect as conservative: no End-state status becomes wrong.
- **The planned `CLAUDE.md` edit can miss `notes-read`.** The helper sentence there lists `audit-pin`, `diff-probe` and the five Git relays. The Phase 6 preamble of the plan gives that sentence to the Lead and asks only for "the Git relays" with no count. Add `notes-read` in the same edit. The file is near its byte limit.
- **One comment is stale.** In `workflow-template.engine-1.test.mjs`, a comment says that the integrated-tip seat convenes only on a dep-crossing phase. `tipGate` also turns it on after a note's merged late fix.

Each code fact was read at integration tip 87b4abdf in the run's `_refinery` worktree. That commit is the second parent of landed tip 0b5140a1.
Verify still present before acting. A later phase of the plan can close these.
