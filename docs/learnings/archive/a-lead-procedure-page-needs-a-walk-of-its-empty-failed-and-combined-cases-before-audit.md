---
name: a-lead-procedure-page-needs-a-walk-of-its-empty-failed-and-combined-cases-before-audit
description: "Walk the empty, failed and combined cases of a new Lead procedure before its audit"
metadata:
  node_type: memory
  type: project
  keywords:
    - runbook
    - Lead procedure
    - step order
    - steering.md
    - fix rounds
    - edge case
    - checkpoint steps
    - normal case only
  provenance: agent-unverified
  slug: a-lead-procedure-page-needs-a-walk-of-its-empty-failed-and-combined-cases-before-audit
  phase: 2026-12-30-steer-a-running-phase/phase-6 task 6.1
  tags:
    - docs
    - audit
    - runbook
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T19:20:44.168Z
---

Task 6.1 wrote a new page of Lead steps. Each audit pass found new gaps of one class: a step written only for the normal case.

Examples from the audit log, most of them fixed before land:
- **Empty case.** A push step ran with no new commit, and the push command dies then. A command named an input file that exists only sometimes.
- **Failed case.** A launch that started without notes could never pass the close gate.
- **Combined case.** Two optional steps both edit one worktree, and neither says who commits first.
- **Cross-section order.** One section ordered a relaunch before steps that another section puts first.

For each step, ask: what if there is nothing to do, what if the earlier step failed, and what if two optional steps both apply. Then read the sections in the order that the page gives.
Answer a rare case with one stop sentence, not a new procedure: [[a-rare-case-in-a-prompt-gets-one-stop-sentence-not-a-procedure]].

Audit findings resolved in a fix round before land are recorded here as pattern, not live instance. The live gaps are in [[the-operator-notes-engine-landed-with-known-residuals]].

> archived 2027-01-01: resolved — moved to archive
