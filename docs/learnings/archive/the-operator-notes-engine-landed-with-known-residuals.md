---
name: the-operator-notes-engine-landed-with-known-residuals
description: The operator-notes engine and steering.md landed with known residuals
metadata:
  node_type: memory
  type: project
  keywords:
    - operator notes
    - recoveredNote
    - RECOVERED TASKS
    - steering residuals
    - stop note
    - parkedQuestions
    - init --plan-file --afk --claimed
    - steering.md
    - WAR_PROMPT_BASE
  provenance: code-verified
  slug: the-operator-notes-engine-landed-with-known-residuals
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1 + phase-3 task 3.1 + phase-5 task 5.1 + phase-6 tasks 6.1 and seed-5 + phase-7 task 7.1 and p7-polish
  tags:
    - residuals
    - steering
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T21:26:22.204Z
---

The notes engine in `skills/war/assets/workflow-template.js` has these gaps after phase 3.
Phase 3 closed four other gaps that an earlier version of this lesson listed.

- **Two texts can say that no gate ran for a recovered task when one did.** They are the `RECOVERED TASKS` prompt line and `recoveredNote`. This needs a task that merged before a relaunch and a note's late fix that merged. An audit seat traced the effect as conservative: no End-state status becomes wrong.
- **Closed in phase 4: a finding could escape the filter of a stopped End state.** `onStoppedRow` now drops each leading list number on both sides through `unnumbered`. See [[a-staged-end-state-row-can-start-with-its-list-number-so-a-text-match-must-drop-it]].
- **Closed in phase 6: the watcher could show a question that the engine drops after a stop.** `parkedQuestions` in `skills/war/assets/steer.mjs` skips a gate-audit row on a stopped End state (`stoppedEndStates`).
  - The filter works only with flags of `steer.mjs init`. § Launch of `skills/war/references/steering.md` now passes `--plan-file`, `--claimed`, and `--afk` for an unattended run.
  - With `--claimed`, a stop hides only the End states that the launch claims. Without it, each number of the stop counts.
  - The phase 5 code comment accepted two residuals: a stop on a task whose dep failed still hides the question, and an End state worded differently in the plan and in the launch arguments hides nothing.
- **`skills/war/references/gate-audit-checklist.md` does not name `STOPPED_MARK`.** A seat judged the result correct without it, because the intent clause tells each seat which End states are not judged.

Phase 7 closed four gaps of the Lead's page `skills/war/references/steering.md`, in 28763b8f (read by the Lead at 90137921):

- § Question now sends the push notification before it opens the card.
- A launch with an applied stop and an applied End-state note now has an order: the stop answer goes into the plan only after *close* is green. The Lead ran the old order, and git refused the cherry-pick over the uncommitted edit with exit 128.
- § Late note now writes the new task and its `Done when` bullet into the plan before the push.
- § Relaunch now names the source of each field of the `endStateChanges` row of a stop answer.

These gaps of the page are still open:

- **The status file of a `/war` run never reads `waiting`.** *record* refuses a run with a phase launch. The page says so. Issue #2989 holds the question for the operator.
- ***close* lists a settled *file* or *drop* ruling as an open note.** Each `returned` move goes into `openNotes`. The reason text says what the Lead did.

The release phase (phase 7) left these gaps:

- **The repository gate does not test that a run without notes sends the old prompts.** The `steering-off: ` test in `skills/war/assets/workflow-template.steering-1.test.mjs` skips when `WAR_PROMPT_BASE` is not defined. Neither `.claude/war/config.json` nor `skills/war/assets/repo-gate.mjs` defines it. A green gate proves nothing about this guardrail.
  - To run it, set `WAR_PROMPT_BASE` to the commit to compare with and run that one test file.
  - A base equal to the engine under test compares the engine with itself. Pick an older commit.
  - A later plan that changes a prompt on purpose makes this test red against an older base.
- **The comment above `const intent` in `skills/war/assets/workflow-template.js` still says "the lines of the notes".** A row in `args.endStateChanges` can come from the operator after a stop, with no note. Only the comment is wrong. See [[source-comment-lags-emitted-prompt-after-rewrite]].

The phase 7 items were read at landed tip b580113a in the run's `_refinery` worktree. The phase 6 items, the `STOPPED_MARK` item and the presence of the two recovered-task texts were read at landed tip f5a7addc in the run's `_refinery` worktree. The phase 4 closure was read at e22d770c. The effect traces come from audit seats and were not run.
Verify still present before acting.

> archived 2027-01-02: resolved — moved to archive
