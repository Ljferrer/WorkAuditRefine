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
  phase: "2026-12-31-directory-build/phase-3 (tasks 3.1, p3-latefix-1)"
  tags:
    - gate
    - privacy
    - tests
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T03:47:49.156Z
---

# A new store, write or send reds the privacy inventory suite

`.github/privacy-inventory.test.sh` runs in the repository gate.
It scans the files in `hooks/`, `skills/` and `agents/`, and it compares them with `PRIVACY.md`.
Prose counts too: a command in a code span or a fenced block of a skill or card is a write call.

## What to change with your diff

- **A new folder, log name or commit trailer:** add a row to `PRIVACY.md`, or an exception with a reason in the judge.
- **A write call added or removed:** set the exact count of that file in `WRITERS`. The check refuses a change in both directions.
- **A new `gh` write or network call:** add a row to the send table and an entry in `KINDS`.
- **A new file that names the author's repository:** add it to `AUTHOR_FILES`.
- **A row added to or removed from a table:** change the floor in `pv2` and the `only N rows under` text of its red row. The comment above `pv2` names only the removal case. If a row is added and the floor stays, the lost-row red row fails.
- **No honest reason for an item:** remove the item or ask the operator. Do not invent a reason (ADR 0065).

## What a green suite does not prove

- PV3 treats a table row as one unit and skips a unit that says "older version". The `card.log` row of `PRIVACY.md` says that, so a false claim in that row passes.
- The Python pattern misses `open(os.path.join(a, b), "a")`, `open(p, mode="w")` and `os.makedirs(d)`.
- The `gh` pattern needs the text `gh <group>`. It misses an argument array such as `execFileSync('gh', ['gist', 'create'])`.
- `mkdir` without `-p` is not a counted shell write.
- A write helper such as `writeWhole` in `skills/war/assets/steer.mjs` can save a new file under a folder that has a row.
- `AUTHOR_FILES` maps a file to one post. A second post from a listed file passes.

If your change uses one of these forms, check `PRIVACY.md` by hand.

## Pattern

A text scan that exempts a whole unit for one phrase also exempts each false claim in that unit.
Apply the exemption to the sentence or the cell, not to the row.

Verify still present before acting. Read at landed tip `a80e6033` in the run's `_refinery` worktree: `pv1` to `pv4`, `PY`, `SH`, `GH`, `WRITERS` and `AUTHOR_FILES` in the suite.

Related: [[the-directory-build-suite-reads-head-and-makes-the-gate-red-for-changes-far-from-it]], [[weak-test-assertion-passes-without-feature-being-exercised]].
