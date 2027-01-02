---
name: distinct-findings-within-ten-lines-fold-into-one-so-the-lead-must-read-merged-rows-and-carry-them
description: "Distinct findings within 10 lines fold into one. Read merged[] and carry the lost ones"
metadata:
  node_type: memory
  type: project
  keywords:
    - near re-mint
    - remintNear
    - FOLLOWUP_LINE_WINDOW
    - merged rows
    - lost finding
    - carried seed
    - phase close
    - D25
  provenance: code-verified
  slug: distinct-findings-within-ten-lines-fold-into-one-so-the-lead-must-read-merged-rows-and-carry-them
  phase: 2026-12-31-directory-build/phase-6 (seed-1)
  tags:
    - war
    - findings-pipeline
    - lead
  created: 2027-01-02
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T09:20:59.369Z
---

**Fact.** `remintNear` treats a finding as a repeat if the task and file match and the lines are within `FOLLOWUP_LINE_WINDOW` (10).
It compares titles only if both lines are absent.
So a different defect near a recorded one folds into that record. A fix for the record does not fix the folded defect.

**Evidence.** In the plan 2026-12-31-directory-build, the Lead's seed list gives this fold as the reason for carried rows from phases 3, 4 and 5.
Phase 6 existed only to fix two test gaps that folded this way in phase 5.
Test suites are exposed most, because many distinct gaps sit close together in one file.

**Rule for the Lead.** At each Checkpoint, read the `merged[]` rows and the `near re-mint of` log lines.
Compare each folded title and rationale with its surviving record.
If the defect differs and is still live at the landed tip, seed it into the next phase with its own fix text.
Prove the gap first: change the code, and check that the suite stays green.

**Locate.** Verify still present before acting: `const remintNear` and `const FOLLOWUP_LINE_WINDOW` in `skills/war/assets/workflow-template.js`.
Both were found in the `_refinery` worktree at ddd35911, the source of the land merge cd356254.
The fold reason comes from the Lead's seed list. This note did not read the run log.

Related: [[a-near-remint-folded-onto-an-aced-record-never-reaches-handoff-absorbed]], [[carried-rows-can-be-already-fixed-at-the-next-phase-base]].
