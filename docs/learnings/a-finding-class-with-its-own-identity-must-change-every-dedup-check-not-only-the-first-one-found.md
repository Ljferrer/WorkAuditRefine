---
name: a-finding-class-with-its-own-identity-must-change-every-dedup-check-not-only-the-first-one-found
description: A finding class with its own identity must reach every dedup check and waiting list
metadata:
  node_type: memory
  type: project
  keywords:
    - remintKey
    - remintNear
    - frameless
    - dropDup
    - hot spot frame
    - finding identity
    - dedup key
    - rowKey mirror
  provenance: code-verified
  slug: a-finding-class-with-its-own-identity-must-change-every-dedup-check-not-only-the-first-one-found
  phase: 2026-12-30-steer-a-running-phase/phase-5 task 5.1
  tags:
    - dedup
    - findings
    - workflow-template
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T14:21:04.319Z
---

The plan said that the engine knows a hot spot by its `frame`, not by its title. The first build used the frame in `judgeHotspots` only. Each audit round then found one more place in `skills/war/assets/workflow-template.js` with the old identity. All were fixed before land.

1. **The near check.** `remintNear` joins rows by task, file and a 10-line window. A hot spot near a fixed row of another seat was dropped as a repeat and never fixed.
2. **The exact key.** `remintKey` had task, file and title. Two hot spots with one title in one file counted as one.
3. **A waiting list that no registry knows.** `aceStage` holds hot spots in a local list while the plain batch runs. The re-audit of the batch raised the same frame again, so one hot spot got two fix attempts.
4. **A stored row without the new field.** The row of a ruled question has no frame, so the new key missed it. `frameless` now gives a second lookup.
5. **A stamp under the wrong key.** With two lookups, the found row can have another key than the searching row. Stamp `remintKey(dup)`, not the key of the new row.

**Rules.**
- Before you give a class of finding its own identity, list every reader: `remintKey`, `remintNear`, `remintBlock`, `dropDup`, the four registries and each local queue. Change them in one commit.
- Change `rowKey`, `frameless` and `reminted` in `skills/war/assets/steer.mjs` in the same commit. They mirror the engine.
- Write the dedup test with two different seats. `remintNear` exempts rows of one seat at one sha, so a test with one seat stays green on fault 1.
- Do not stamp `queuedKeys` to mark a wait. `remintNear` then folds a plain row beside it onto the waiting row.

Locate-cue (verify still present before acting): the names above, read at 56366fa4, which has the tree of landed tip a627ac3a.

See also [[fix-the-finding-class-not-the-site-and-prove-every-new-guard-red-before-commit]], [[dedup-registry-must-cover-every-queue-producer-and-every-resolver-consumer]] and [[a-near-remint-folded-onto-an-aced-record-never-reaches-handoff-absorbed]].
