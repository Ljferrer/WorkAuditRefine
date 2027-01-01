---
name: a-poll-of-a-weaker-source-must-stop-once-the-final-source-was-read
description: A late poll of the journal can overwrite the asks of the phase return
metadata:
  node_type: memory
  type: project
  keywords:
    - source of truth
    - watcher restart
    - asksRead
    - endedAt
    - seat conflict
    - close report
    - status.json
    - overwrite
  provenance: code-verified
  slug: a-poll-of-a-weaker-source-must-stop-once-the-final-source-was-read
  phase: 2026-12-30-steer-a-running-phase/phase-1 task 1.1
  tags:
    - steering
    - state-sync
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2026-12-31T22:48:21.820Z
---

`steer.mjs` fills one question list from two sources: the live journal and the asks of the phase return.
The phase return is the stronger source. Only it holds a seat-conflict ask, because the engine writes that ask itself.

**What went wrong.** `cmdClose` skipped the journal after `receipts` had read the return. `cmdWatch` did not.
A watcher started after `receipts` synced from the journal and withdrew the seat-conflict ask.
The close report then lost a question that was never shown.

**Rule.** If a sync replaces a whole set, each writer must first check that no stronger source has already written it.
Make that check inside the same lock as the write.
When you add the check to one command, look for each other caller of the sync function.

**Test.** Give the two sources different content. The first test of this order had no question in either source, so it could not fail.

Verify still present before acting. Found as the `endedAt` return before `syncParked` in `cmdWatch`, and as `asksRead` in `cmdClose`, in `skills/war/assets/steer.mjs` at landed tip 652005c8.
Related: [[a-journal-reader-must-treat-an-audit-round-as-replaced-only-when-a-later-round-is-complete]].

> archived 2027-01-01: resolved — moved to archive
