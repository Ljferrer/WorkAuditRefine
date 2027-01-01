---
name: the-operator-notes-engine-landed-with-known-residuals
description: The operator-notes engine landed with known residuals for phase 6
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
    - init --plan-file --afk
  provenance: code-verified
  slug: the-operator-notes-engine-landed-with-known-residuals
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1 + phase-3 task 3.1 + phase-5 task 5.1
  tags:
    - residuals
    - steering
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T14:21:12.541Z
---

The notes engine in `skills/war/assets/workflow-template.js` has these gaps after phase 3.
Phase 3 closed four other gaps that an earlier version of this lesson listed.

- **Two texts can say that no gate ran for a recovered task when one did.** They are the `RECOVERED TASKS` prompt line and `recoveredNote`. This needs a task that merged before a relaunch and a note's late fix that merged. An audit seat traced the effect as conservative: no End-state status becomes wrong.
- **Closed in phase 4: a finding could escape the filter of a stopped End state.** `onStoppedRow` now drops each leading list number on both sides through `unnumbered`. See [[a-staged-end-state-row-can-start-with-its-list-number-so-a-text-match-must-drop-it]].
- **Closed in phase 5, but off until the Lead passes two flags: the watcher could show a question that the engine drops after a stop.** `parkedQuestions` in `skills/war/assets/steer.mjs` now skips a gate-audit row on a stopped End state (`stoppedEndStates`).
  - The filter needs the plan from `init --plan-file`. The question rule for an unattended run needs `init --afk`. At the phase 5 tip no Lead text in `skills/war/SKILL.md` or its references names either flag of `steer.mjs init`.
  - The slice of Task 6.1 does not name them. The gate-audit seat raised this as an `ask`, with no ruling known at land.
  - The code comment accepts two residuals: a stop on a task whose dep failed still hides the question, and an End state worded differently in the plan and in the launch arguments hides nothing.
  - A seat named a third one: the filter also hides a question on a listed End state that this phase does not claim.
- **`skills/war/references/gate-audit-checklist.md` does not name `STOPPED_MARK`.** A seat judged the result correct without it, because the intent clause tells each seat which End states are not judged.

Each fact was read at landed tip 53a92024 in the run's `_refinery` worktree. The phase 4 closure was read at e22d770c. The watcher item was read at 56366fa4, which has the tree of phase 5 landed tip a627ac3a. The effect traces come from audit seats and were not run.
Verify still present before acting. A later phase of the plan can close these.
