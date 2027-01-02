---
name: a-new-store-write-or-send-in-a-shipped-file-reds-the-privacy-inventory-suite
description: "A new store, write call or send in a shipped file needs a PRIVACY.md row and new counts"
metadata:
  node_type: memory
  type: project
  keywords:
    - PRIVACY.md
    - privacy-inventory.test.sh
    - write call count
    - WRITERS
    - new log file
    - gh write
    - stored data
    - ADR 0065
  provenance: code-verified
  slug: a-new-store-write-or-send-in-a-shipped-file-reds-the-privacy-inventory-suite
  phase: "2026-12-31-directory-build/phase-3 (tasks 3.1, p3-latefix-1) + phase-4 (seed-5, p4-latefix-1)"
  tags:
    - gate
    - privacy
    - tests
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T07:00:18.954Z
---

# A new store, write or send reds the privacy inventory suite

`.github/privacy-inventory.test.sh` runs in the repository gate.
It scans the files in `hooks/`, `skills/` and `agents/`, and it compares them with `PRIVACY.md`.
Prose counts too: a command in a code span or a fenced block of a skill or card is a write call.

## What to change with your diff

- **A new folder, log name or commit trailer:** add a row to `PRIVACY.md`, or an exception with a reason in the judge.
- **A write call added or removed:** set the exact count of that file in `WRITERS`. The check refuses a change in both directions.
- **A new `gh` write or network call:** add a row to the send table and an entry in `KINDS`.
- **A new file that names the author's repository, or a changed number of names:** set the exact count and the post of that file in `AUTHOR_FILES`.
- **A row added to or removed from a table:** change the floor in `pv2` and the `only N rows under` text of its red row. The comment above `pv2` names only the removal case. If a row is added and the floor stays, the lost-row red row fails.
- **No honest reason for an item:** remove the item or ask the operator. Do not invent a reason (ADR 0065).

## What a green suite does not prove

- `mkdir` without `-p` is not a counted shell write.
- A write helper such as `writeWhole` in `skills/war/assets/steer.mjs` can save a new file under a folder that has a row.
- PV3 skips a sentence or a cell that says "older version". A false claim in that same sentence or cell passes.
- PV3 needs only one "delet" word in the rest of a table row. A false cell with no keep word passes, such as "It stays in the folder".
- `PY` misses `os.replace`, `os.rename`, `shutil` copies and the `r+` mode.
- `GH_ARGS` reads only two plain words after `gh` in an argument array. A flag first, a `gh api` path or an array in a variable adds no send key.
- `AUTHOR_FILES` checks the count of names. A second post that adds no name passes, and so does a swap at the same count.

If your change uses one of these forms, check `PRIVACY.md` by hand.

## Pattern

A text scan that exempts a whole unit for one phrase also exempts each false claim in that unit.
Apply the exemption to the sentence or the cell, not to the row.

Verify still present before acting. Read at landed tip `43e18273`: `pv1` to `pv4`, `PY`, `SH`, `GH`, `GH_ARGS`, `WRITERS` and `AUTHOR_FILES` in the suite.

Related: [[the-directory-build-suite-reads-head-and-makes-the-gate-red-for-changes-far-from-it]], [[weak-test-assertion-passes-without-feature-being-exercised]].
