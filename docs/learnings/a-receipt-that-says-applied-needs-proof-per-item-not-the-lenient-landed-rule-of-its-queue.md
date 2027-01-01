---
name: a-receipt-that-says-applied-needs-proof-per-item-not-the-lenient-landed-rule-of-its-queue
description: "An applied receipt needs proof per item, not the queue's lenient landed rule"
metadata:
  node_type: memory
  type: project
  keywords:
    - false applied receipt
    - unlandedBy
    - operator_notes
    - Operator-Note trailer
    - landed-row rule
    - ace_diff_files
    - two rows share one file
    - fail-safe direction
  provenance: code-verified
  slug: a-receipt-that-says-applied-needs-proof-per-item-not-the-lenient-landed-rule-of-its-queue
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1
  tags:
    - engine
    - receipts
    - sweep
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T02:33:06.874Z
---

**Rule.** When a new kind of row rides an old queue, check what the old "it landed" rule accepts before you record success from it.

**What happened.** An operator *fix* ruling on a cosmetic ask rides the phase-close sweep queue.
The first version ended its receipt as `applied` whenever `unlandedBy` did not name the row as missed.
`unlandedBy` is lenient for findings: with no report, no file, or no overlap with any queued file, it reports nothing as missed.
So a sweep that never touched the file gave `applied`. Three seats blocked on it.
The first fix required the report to name the file. That was still too weak, because another row can change the same file.
The landed rule needs both: the report names the file, and the worker's `operator_notes` list holds the note id.

**Choose the error that can be corrected.** `steer.mjs receipts` turns a false `expired` into `applied` when a commit carries the `Operator-Note` trailer. Nothing corrects a false `applied`. So missing proof must read `expired`.

**Test shape.** The first test accepted `applied` or `expired`, so it could not fail. Pin one exact ending per report shape: no report, another file, no file, and the right file without the id.

**Locate-cue (verify still present before acting).** `unlandedBy`, its NOTE ROWS comment, and `noteTrailerClause` in `skills/war/assets/workflow-template.js`. Found at integration tip 87b4abdf, the second parent of landed tip 0b5140a1.

Related: [[a-new-merge-and-reaudit-pass-must-copy-every-duty-its-sibling-sites-carry]], [[the-operator-notes-engine-landed-with-known-residuals]].
