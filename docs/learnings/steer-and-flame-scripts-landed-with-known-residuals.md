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
  phase: 2026-12-30-steer-a-running-phase/phase-1 tasks 1.1 and 1.2
  tags:
    - residuals
    - flame
    - steering
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2026-12-31T22:48:39.817Z
---

Phase 1 landed both scripts with these gaps. Each code fact was read at landed tip 652005c8.

**`skills/war/assets/flame.mjs`.** Task 4.1 of the same plan has an agent read this output.
- A native frame with no position, such as `spawn`, gets its own row marked `[no path]`. The row takes a `--top` place. `rank` skips only frames marked `outside`.
- An `[eval]` frame has no `file`. A stack of `[eval]` and `node:` frames counts as `(outside the repository)`, although the code can be repository code.
- A file outside the repository named `subprocess.py`, such as `asyncio/subprocess.py`, counts as a synchronous child process.
- `stacks.folded` holds decimal weights (`toFixed(3)`). Plan row D22 says that speedscope draws this file.
  Its importer (`src/import/bg-flamegraph.ts`, read 2026-12-31) matches `/^(.*) (\d+)$/` and skips every other line, so it draws nothing. Task 4.1 of the plan carries the fix.

**`skills/war/assets/steer.mjs`.**
- If a launch died and its journal is unreadable, a watcher started then prints only that the launch ended. `cmdClose` then skips the same journal silently.
  Its comment says that the watcher already warned, which is false here. The fault stands only in `watch.fault` of `status.json`.
- `repoPath` keeps a backslash in a `--file` value. Nobody judged if that is a defect on Windows.
- The watcher can show a question that the engine did not park. See [[a-mirror-parity-test-that-stubs-a-callee-cannot-see-the-rule-the-stub-replaced]].

Verify still present before acting. A later phase of the plan can close these.
