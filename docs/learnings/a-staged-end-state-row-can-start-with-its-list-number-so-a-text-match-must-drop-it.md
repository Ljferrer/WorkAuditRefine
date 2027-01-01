---
name: a-staged-end-state-row-can-start-with-its-list-number-so-a-text-match-must-drop-it
description: "A staged End-state row can start with its list number, which breaks a text match"
metadata:
  node_type: memory
  type: project
  keywords:
    - phase.endState
    - list number prefix
    - ROW_NUMBER
    - normRef
    - noteOrdinalByRow
    - intentOrdinalByRow
    - bare text fixture
    - End-state binding
  provenance: code-verified
  slug: a-staged-end-state-row-can-start-with-its-list-number-so-a-text-match-must-drop-it
  phase: "2026-12-30-steer-a-running-phase/phase-3 (task 3.1, p3-latefix-2)"
  tags:
    - end-state
    - workflow-template
    - test-fidelity
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T08:48:39.300Z
---

The Lead can stage a phase End-state row with its list number, such as `5. A stop note keeps a task from starting`.
`intentItemsOf` drops that number from each intent item. `normRef` does not drop it from a row.
So a numbered row matches no intent item, and `intentOrdinalByRow` holds `null` for it.

**What went wrong.** Stop notes and End-state notes bound no numbered row, so the engine refused them or still ran the check.
Every fixture staged bare text, so the gate stayed green and no per-task audit round raised it.
The gate-audit seat found it because the rows in its own prompt read `1. 5. A stop note ...`.

**The fix.** Notes read `noteOrdinalByRow`, which strips `ROW_NUMBER` first.
`intentOrdinalByRow` was left alone on purpose, because its phase-wide marks reach the prompts of a run with no note.

**Closed in phase 4.** `onStoppedRow` compares through `unnumbered`, which drops every leading number on both sides.
One strip is not enough: the gate-audit prompt shows a numbered row as `1. 2. beta holds`, and a seat can copy both numbers, one or none.

**Still open at landed tip e22d770c.**
- The handoff binding still compares through `normRef`. A seat that cites a numbered row without its number, or with both numbers, binds nothing there.
- A numbered row is never marked phase-wide, so each per-task seat judges it.

**How to apply.**
- If you match End-state text, strip the list number on both sides, or state why not.
- Give the fixture a row with a list number, and make that number differ from the intent ordinal. Each number in `NUMBERED_ROWS` equals its ordinal, so a match by number also passes. `MISNUMBERED_ROWS` has the differing number.
- Cite one row of each number form in the fixture, `2.` and `3)`. A test that cites only the dot form stays green if the `)` arm of the pattern goes away.

Verify still present before acting. Found in `skills/war/assets/workflow-template.js` and `skills/war/assets/workflow-template.steering-2.test.mjs` at landed tip 53a92024.
Related: [[claimed-end-state-ids-are-intent-ordinals-and-phase-row-indexes-are-a-different-numbering]], [[the-operator-notes-engine-landed-with-known-residuals]].
