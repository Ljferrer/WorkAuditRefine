---
name: repo-gate-termination-test-can-red-once-on-a-killgroup-eperm-under-full-gate-load
description: "Two tests can red the full gate on cleanup, with kill EPERM or rmSync ENOTEMPTY"
metadata:
  node_type: memory
  type: project
  keywords:
    - EPERM
    - ENOTEMPTY
    - killGroup
    - rmSync flake
    - repo-gate.test.mjs
    - late-defect-2
    - gate flake
    - polish-discarded
  provenance: agent-unverified
  slug: repo-gate-termination-test-can-red-once-on-a-killgroup-eperm-under-full-gate-load
  phase: "2026-11-08-engine-comment-and-duplication-tidy/phase-2 (task 2.1 merge), landed 044a11f76d821eb44f8c5080df2aecb499c22e18; recurrence of the ENOTEMPTY sibling at 2026-12-31-directory-build/phase-3 (p3-polish)"
  tags:
    - gate
    - flake
    - test-infra
  created: 2026-11-11
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T03:48:00.297Z
---

# The repo-gate termination test can red once on a kill EPERM

## Observed

- The task 2.1 merge gate ran `node skills/war/assets/repo-gate.mjs`: 89 jobs, 1 failed.
- The one failure was the `repo-gate.test.mjs` test "termination kills descendants, drains active jobs, and never reports a complete gate".
- The child gate's `killGroup` threw `Error: kill EPERM` from `process.kill(-pid, signal)`. The test expected exit 143 and got 1.
- `killGroup` swallows only `ESRCH`, so an `EPERM` escapes and turns the exit code into 1.
- The test passed 15/15 at base and again at the task tip with a fresh TMPDIR. The task diff did not touch repo-gate.
- The refiner classed it `environment` and re-ran the gate green (89/89), so the merge went ahead.

## Cause (hypothesis, not proven)

- A likely cause is macOS returning EPERM from a process-group kill when the group holds only exiting or zombie members.
- No refute pass ruled other causes out. Treat this as a hypothesis until someone reproduces it.

## What to do

- If this test alone reds with `kill EPERM` and the diff does not touch repo-gate, class it `environment` and re-run.
- A durable fix may be to treat `EPERM` like `ESRCH` in `killGroup` for the group kill. Prove the test still catches a live descendant first.
- Related flakes under gate load: [[audit-tree-fingerprint-d8-row-can-red-under-gate-load-and-discard-a-docs-only-polish]].

## Merged sibling: the late-defect-2 teardown ENOTEMPTY

The same gate-load class: one test reds on a cleanup path the diff never touched.
In `skills/war/assets/workflow-template.late-defect-2.test.mjs`, three `finally { rmSync(dir, { recursive: true, force: true }) }` blocks can throw `ENOTEMPTY` when a spawned git child still writes during the walk.
Treat that red as a flake. The durable fix is `maxRetries: 3, retryDelay: 50` on each `rmSync`, or a wait for the child before cleanup. The cause is a hypothesis (a late writer).
Merged from `late-defect-2-charge-test-teardown-rmsync-can-fail-enotempty-under-gate-load` (memory tighten, 2026-11-14).

**Recurrence (2027-01-01, 2026-12-31-directory-build phase 3).** The `p3-polish` merge gate had 99 jobs and 1 failed.
The failure was the same charge test, with `ENOTEMPTY` at its `rmSync`.
The polish diff touched only `.github/directory-build.test.sh` and a Vale profile comment.
The phase-close sweep does not classify or re-run a red gate, so the engine discarded an approved polish commit.
The gates before and after it, on tips without the polish, passed 99/99.
The three `rmSync` calls still have no `maxRetries` at landed tip `a80e6033`.
This flake now has two recorded hits, so apply the durable fix instead of another retry.
If a sweep reports `polish-discarded` after this red, its fixes did not land. Carry them to a later phase.

Verify still present before acting: `killGroup` and its ESRCH-only catch found in `skills/war/assets/repo-gate.mjs`,
and the test name found in `skills/war/assets/repo-gate.test.mjs` @ phase 2 tip 044a11f7. The cause is unverified.
