---
name: the-operator-notes-engine-landed-with-known-residuals
description: The operator-notes engine landed with known residuals for phases 4 to 6
metadata:
  node_type: memory
  type: project
  keywords:
    - operator notes
    - recoveredNote
    - RECOVERED TASKS
    - steering residuals
    - onStoppedRow
    - stop note
    - STOPPED_MARK
    - parkedQuestions
  provenance: code-verified
  slug: the-operator-notes-engine-landed-with-known-residuals
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1 + phase-3 task 3.1
  tags:
    - residuals
    - steering
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T06:25:24.978Z
---

The notes engine in `skills/war/assets/workflow-template.js` has these gaps after phase 3.
Phase 3 closed four other gaps that an earlier version of this lesson listed.

- **Two texts can say that no gate ran for a recovered task when one did.** They are the `RECOVERED TASKS` prompt line and `recoveredNote`. This needs a task that merged before a relaunch and a note's late fix that merged. An audit seat traced the effect as conservative: no End-state status becomes wrong.
- **A finding can escape the filter of a stopped End state.** `onStoppedRow` compares the staged row with `plan_ref` through `normRef`, which keeps a leading list number. If the row is `2. beta holds` and a seat cites `beta holds`, the finding does not match. It can then start a late fix on the stopped work or hold the phase. See [[a-staged-end-state-row-can-start-with-its-list-number-so-a-text-match-must-drop-it]].
- **The watcher can show a question that the engine drops after a stop.** The gate-audit seats route `judged.findings`, which has no row on a stopped End state. The gate branch of `parkedQuestions` in `skills/war/assets/steer.mjs` has no stop filter. A seat raised this as an `ask`. No ruling was known at land.
- **`skills/war/references/gate-audit-checklist.md` does not name `STOPPED_MARK`.** A seat judged the result correct without it, because the intent clause tells each seat which End states are not judged.

Each fact was read at landed tip 53a92024 in the run's `_refinery` worktree. The effect traces come from audit seats and were not run.
Verify still present before acting. A later phase of the plan can close these.
