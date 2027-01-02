---
name: repo-gate-termination-test-can-red-once-on-a-killgroup-eperm-under-full-gate-load
description: "MITIGATED: two gate cleanup reds, kill EPERM and rmSync ENOTEMPTY, have fixes"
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
  provenance: code-verified
  slug: repo-gate-termination-test-can-red-once-on-a-killgroup-eperm-under-full-gate-load
  phase: "2026-11-08-engine-comment-and-duplication-tidy/phase-2 (task 2.1 merge), landed 044a11f76d821eb44f8c5080df2aecb499c22e18; ENOTEMPTY sibling at 2026-12-31-directory-build/phase-3 (p3-polish), fixed at phase-4 (seed-8)"
  tags:
    - gate
    - flake
    - test-infra
  created: 2026-11-11
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T07:00:29.010Z
---

# Two gate tests went red on cleanup, and both now have a fix

## What to do

- If a gate reds with `kill EPERM` or with this `ENOTEMPTY` at a tip that has the fixes, do not class it `environment` from this lesson. Read the stack, because the cause is new or the fix is not enough.
- If a phase-close sweep reports `polish-discarded` after a gate red, its fixes did not land. Carry them to a later phase. The sweep does not classify or re-run a red gate.

## The kill EPERM red

- A merge gate had 89 jobs and 1 failed. The test was "termination kills descendants, drains active jobs, and never reports a complete gate" in `skills/war/assets/repo-gate.test.mjs`.
- The child gate's `killGroup` threw `kill EPERM` from `process.kill(-pid, signal)`. The test expected exit 143 and got 1.
- At that time `killGroup` swallowed only `ESRCH`. Commit `28de3913` made it swallow `EPERM` too. Any other code still throws.
- The test "a group kill that throws EPERM still exits 143 and never reports a complete gate" covers the fix.
- Cause (hypothesis): macOS returns EPERM when the group holds only exiting or zombie members. No refute pass ran.

## The late-defect-2 teardown ENOTEMPTY

- Three `finally { rmSync(...) }` blocks in `skills/war/assets/workflow-template.late-defect-2.test.mjs` could throw `ENOTEMPTY`.
- It had two recorded hits. The second one (2026-12-31-directory-build phase 3) discarded an approved polish commit that did not touch the test.
- Commit `e6bdb5a5` added `maxRetries: 10, retryDelay: 50` to each call.
- No run reproduced `ENOTEMPTY`, so nothing proves that the retries stop it. The cause is a hypothesis: a git child still writes during the walk.
- If it comes back, check that Node honors the 50 ms delay, or wait for the git child before cleanup.
- Merged from `late-defect-2-charge-test-teardown-rmsync-can-fail-enotempty-under-gate-load` (memory tighten, 2026-11-14).

Related: [[audit-tree-fingerprint-d8-row-can-red-under-gate-load-and-discard-a-docs-only-polish]].

Verify still present before acting: the `EPERM` arm of `killGroup` in `skills/war/assets/repo-gate.mjs`, and `maxRetries` in the late-defect-2 test.
Both were read at landed tip `43e18273`. The code is verified. The two causes are not.
