---
name: a-shared-task-fixture-keeps-the-plan-slice-text-that-the-engine-appended-in-an-earlier-test
description: A shared task fixture keeps planSlice text that an earlier test run appended
metadata:
  node_type: memory
  type: project
  keywords:
    - THIRD_TASK
    - joinNote
    - planSlice mutation
    - shared const fixture
    - test order dependence
    - state leak between tests
    - workflow-template test
  provenance: code-verified
  slug: a-shared-task-fixture-keeps-the-plan-slice-text-that-the-engine-appended-in-an-earlier-test
  phase: 2026-12-30-steer-a-running-phase/phase-3 (p3-polish)
  tags:
    - tests
    - steering
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T06:25:42.097Z
---

The engine changes task objects in place. `joinNote` and the carried-defect fold both run `planSlice +=` on the task that `args` supplied.
A module-level task constant in a test file therefore carries the added text into each later test.
A negative assert on that text then depends on test order.

**How to apply.** Build the task inside the test, or spread the constant and set `planSlice` again: `{ ...THIRD_TASK, planSlice: 'slice 3' }`.
That override looks redundant and is not. Keep its comment, so a cleanup does not remove it.

Verify still present before acting. Found in `skills/war/assets/workflow-template.steering-1.test.mjs` (`THIRD_TASK`) and `skills/war/assets/workflow-template.js` (`task.planSlice +=`) at landed tip 53a92024.

> archived 2027-01-01: resolved — moved to archive
