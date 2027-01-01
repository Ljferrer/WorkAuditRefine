---
name: the-operator-notes-engine-landed-with-known-residuals
description: The operator-notes engine landed with known residuals for phases 3 to 6
metadata:
  node_type: memory
  type: project
  keywords:
    - operator notes
    - recoveredNote
    - RECOVERED TASKS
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

Phase 2 landed the notes engine in `skills/war/assets/workflow-template.js` with this gap.

- **Two texts can say that no gate ran for a recovered task when one did.** They are the `RECOVERED TASKS` prompt line and `recoveredNote`. This needs a task that merged before a relaunch and a note's late fix that merged. An audit seat traced the effect as conservative: no End-state status becomes wrong.

Each code fact was read at integration tip 87b4abdf in the run's `_refinery` worktree. That commit is the second parent of landed tip 0b5140a1.
Verify still present before acting. A later phase of the plan can close these.
