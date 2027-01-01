---
name: steer-and-flame-scripts-landed-with-known-residuals
description: steer.mjs and flame.mjs landed with known output gaps
metadata:
  node_type: memory
  type: project
  keywords:
    - flame.mjs
    - steer.mjs
    - ranked list
    - no path
    - eval frame
    - speedscope
    - stacks.folded
    - unreadable journal
  provenance: code-verified
  slug: steer-and-flame-scripts-landed-with-known-residuals
  phase: 2026-12-30-steer-a-running-phase/phase-1 tasks 1.1 and 1.2 + phase-4 task 4.1
  tags:
    - residuals
    - flame
    - steering
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T08:48:29.918Z
---

Phase 1 landed both scripts with gaps. Phase 4 closed two gaps of `flame.mjs`.
The `flame.mjs` list and the `absorb` item were read at landed tip e22d770c. The other `steer.mjs` items were read at 652005c8.

**`skills/war/assets/flame.mjs`, closed in phase 4.**
- `rank` gives a native `[no path]` frame no row when another frame of its stack has a position. A frame that starts with `(`, such as `(garbage collector)`, keeps its row.
- `main` also writes `stacks.microseconds.folded` with whole-number weights for speedscope.
  The speedscope importer (`src/import/bg-flamegraph.ts`, read 2026-12-31) matches `/^(.*) (\d+)$/` and skips every other line.
  `stacks.folded` keeps decimal milliseconds, so speedscope draws nothing from it. Never give the microseconds copy back to `flame.mjs`, because it reads each weight as milliseconds.

**`skills/war/assets/flame.mjs`, still open.**
- An `[eval]` frame has no `file`. A stack of `[eval]` and `node:` frames counts as `(outside the repository)`, although the code can be repository code.
- A file outside the repository named `subprocess.py`, such as `asyncio/subprocess.py`, counts as a synchronous child process.

**`skills/war/assets/steer.mjs`.**
- No test in `steer.test.mjs` pins the condition of the `absorb` arm in `record`, which is `named(f) || f.severity === 'Minor'`.
  The only `absorb` row that a polish seat repeats names a file and is a Minor, so it satisfies both halves. Two seats raised this at the phase-close sweep, and the landed tip still has no such case.
  The missing cases are a named Nit, a fileless Minor and a fileless Nit. See [[a-threshold-check-needs-a-fixture-at-the-boundary-and-per-arm-because-a-live-corpus-row-cannot-red-the-logic]].
- If a launch died and its journal is unreadable, a watcher started then prints only that the launch ended. `cmdClose` then skips the same journal silently.
  Its comment says that the watcher already warned, which is false here. The fault stands only in `watch.fault` of `status.json`.
- `repoPath` keeps a backslash in a `--file` value. Nobody judged if that is a defect on Windows.
- The re-mint gap of the watcher closed in phase 3. A later stop-note gap is in [[the-operator-notes-engine-landed-with-known-residuals]].

Verify still present before acting. A later phase of the plan can close these.
