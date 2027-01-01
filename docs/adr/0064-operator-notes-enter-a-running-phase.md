# Operator notes enter a running phase at fixed points

**Status:** accepted (2026-12-30; plan `docs/plans/2026-12-30-steer-a-running-phase.md`, PIN-1 to
PIN-6, PIN-10 to PIN-14)

## Context

A `/war` phase took no operator input while it ran. A question of an auditor waited until the phase
ended, and a correction became a later phase. In the runs from 2026-10-15 to 2026-12-30 a question
waited 74 minutes at the median.

The engine runs in a sandbox with no file, shell or timer access, so it cannot watch for input. It can
ask a helper to read a file. The run journal is written while the phase runs, so a script beside the
phase can show a question at once.

## Decision

**The operator corrects a running phase through signed notes, which the engine reads at fixed points.**

1. **Fixed reads.** A helper reads the notes file before each later wave and once more after the last
   merge, before the End-state checks. The engine applies each note through the paths that a late fix
   and a ruling already use.
2. **The phase never waits for the operator.** A note that comes after the last read expires and moves
   on to the next phase, to one dispatch or back to the operator.
3. **What a note can do.** The kinds of a note are `ruling`, `change`, `stop` and `end-state`. A ruling
   is `fix`, `file` or `drop`. A stop works only before its task starts. An End-state change goes into
   the plan first, and it keeps a check.
4. **What a note never does.** It never waives a finding, never lowers its severity and never tells an
   auditor what to conclude. The operator's other routes for a finding stay as they are.
5. **No hook carries a note to a running agent.** A note reaches a task only before the task starts,
   through its text, or after its merge, as a late fix.
6. **Signed.** A note counts only with a valid signature. Each launch makes a random run key, the note
   script signs with it, and the engine checks it. The key is a named exception of
   [ADR 0060](0060-enforce-each-rule-at-the-highest-level-that-can-express-it.md).
7. **The operator's own words.** Only the operator's words become a note, also under `--afk`.
8. **Receipts.** Each note gets exactly one receipt. Each receipt ends `applied`, `refused` or `expired`.
   It reads applied only when the effect of the note is real.
9. **Git stays the restart source.** No `/war` phase restarts from the notes file or from the status file
   of the run ([ADR 0008](0008-git-is-the-resume-source-of-truth.md)).
10. **Questions and status.** A watcher beside the phase shows each question that an audit agent parks. If
    it cannot read the journal, it warns and the phase runs on. Each run keeps one `status.json`, replaced
    whole. An answer from another session counts only with the operator's exact words, the question id and
    the source session.

The Lead's steps are in `skills/war/references/steering.md`. The fields and the effect of each kind are in
`skills/war/references/schemas.md` § `operatorNotes`.

## Considered options

- **A hook that gives the note to a running agent (rejected).** Hook text reaches an agent only at its
  next tool call. From the start of a task to the next read, a hook is in time for 14 % of the window,
  so the gain is small. The worker and its auditors could also judge different texts.
- **A message to a running workflow agent (rejected).** The Claude Code docs list no user input during a
  workflow run, and do not describe such a message.
- **A phase that waits for an answer (rejected).** An absent operator would stop the run.
- **An unsigned notes file (rejected).** A worker's Bash can write into the run folder, so an agent could
  write a ruling.
- **A note that waives a finding (rejected).** It would put an unaudited way around the panel into the
  phase.

## Consequences

- The Checkpoint is no longer the only place for a ruling. [ADR 0013](0013-commanders-intent-and-disposition-routing.md)
  holds the ask route, and its strike-list gate still rules each ask that is open when the phase ends.
- A question that the engine itself writes, such as a seat conflict, still waits for the Checkpoint,
  because it needs a new audit.
- A launch with no notes file sends the same prompts as before.
- The late fix of a note has its own round budget
  ([ADR 0058](0058-late-defects-are-fixed-in-the-run.md)), and a helper does the read
  ([ADR 0057](0057-tiny-read-only-git-dispatches-run-on-a-helper-card.md)).
- A worker's Bash can read the run key. The Checkpoint lists every note with its text and receipt, so the
  operator sees a note that they did not write.
- An operator can weaken an End-state check through a note. The receipt shows the old and the new check.

## Decision log

- 2027-01-01 · ADR authored in the living form · #2988 (plan 2026-12-30-steer-a-running-phase, Task 6.3)
