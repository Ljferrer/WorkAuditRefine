---
name: the-hot-spot-engine-landed-with-known-proof-gaps
description: The hot spot engine landed with known gaps in the proof of a gain
metadata:
  node_type: memory
  type: project
  keywords:
    - hotspot
    - hot spot
    - withoutGain
    - hotspotAuditClause
    - ruledAsks
    - gains
    - performance fix proof
    - flame graph residuals
  provenance: code-verified
  slug: the-hot-spot-engine-landed-with-known-proof-gaps
  phase: 2026-12-30-steer-a-running-phase/phase-5 task 5.1
  tags:
    - residuals
    - flame
    - workflow-template
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T14:20:49.110Z
---

Phase 5 landed the hot spot route in `skills/war/assets/workflow-template.js`. End state 14 passed its check, but that check runs only the `flame-gain: ` tests. These paths still skip a part of the proof.

- **A hot spot question ruled `fix` at the Checkpoint asks for no proof.** The `for (const ra of ruledAsks)` loop builds its row without `hotspot`. `hotspotFixClause`, `hotspotAuditClause` and `withoutGain` all skip a row without that field. A ruling by a note during the phase keeps the field.
- **The audit after a fix round gets no `HOT SPOT FIX` charge.** The `auditRound` calls of the audit loop pass `null` as the extra clause. Only the ace re-audit and the sweep panel get the charge, so a Major hot spot never does. Do not pass the present text there: see [[a-prompt-charge-that-orders-a-blocker-is-safe-only-where-a-blocker-reverts-the-commit]].
- **Unusable numbers are logged only in the fix loop.** `withoutGain` keeps such a row and logs nothing, so the ace path and the sweep are silent. `skills/war/references/schemas.md` says that the engine logs them.
- **Two fixture rows bind nothing.** In the test `flame-gain: a gain keeps the hot spot open until the panel no longer sees it`, the rows `frame: 'other'` and `before_ms: '100'` keep the numbers of a real gain. Without their guard they read as a gain, and a gain gives the same result there. Give each row `after_ms: 120`, as the `spread_ms: -1` row has.
- **The sweep text assumes one commit.** The polish rebase prompt says "the integrated tip plus one commit", and the charge says "this commit". A sweep with a hot spot can make more. Seats judged both as wording only.

Commit 5f496fa9 fixed the first three gaps, and commit 32720bed reverted the whole commit. The gate-audit seat reported both commits and did not know the reason for the revert. So look at 5f496fa9 before you write these fixes again.

Each fact was read at 56366fa4, the second parent of landed tip a627ac3a. The other parent is an ancestor of it, so both have the same tree. The effects were traced by reading and not run.
Verify still present before acting. A later phase of the plan can close these.

> archived 2027-01-02: resolved — moved to archive
