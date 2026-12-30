# Red Team — The operator can correct a /war phase while it runs (2026-12-30)
**Verdict:** ADJUDICATED — every blocker is patched in the plan, and 31 of the patched blockers were not proven again by a new probe run.
**Rounds:** 2

Plan: [`docs/plans/2026-12-30-steer-a-running-phase.md`](../plans/2026-12-30-steer-a-running-phase.md). It is its own source of truth (merged plan). Base: `ead2d979`, plugin 0.21.49. Artifact kind: `tdd-plan`.

## Attack surface

Spine: claims-vs-reality, executable-proof, coverage-vs-source, consistency-placeholders, dependency-feasibility, intent-vs-plan.

Bespoke: trial-replay, check-literals, file-census, engine-notes-2.1, engine-stop-3.1, hotspot-4-5, lead-docs-6, drift-guards, default-flip-old-absent. The second round added patched-plan-consistency.

- Round 1: 15 probes, each fail confirmed by a second agent. The gate said BLOCKED with 34 blockers, 18 of them with a decision for the operator.
- Round 2, on the patched plan: check-literals, file-census, default-flip-old-absent and patched-plan-consistency. They found 3 new Major gaps.
- One last run of file-census, after the second patch: no Major finding, 1 Minor.

Final gate input: 16 probes expected, 16 on target, none dropped. The escape guard returned 0 after each of the three runs.
Fallback: none.

## Executed proof

- The TRIAL-5 prototype on 0.21.49 → 0 of 21 tests before the patch, 21 of 21 after. In the 36 test files that name the engine, only the three predicted tests went red. This run had no command cap.
- A real `war-helper` seat copied 4 signed notes in 3 runs → 12 of 12 signatures matched. The notes held quotes, accents, emoji, tabs, backslashes and about 1,700 characters.
- Each End-state check at the base → red for the right reason. The old check of End state 9 printed PASS on a skipped test. The new form does not.
- Each task's file list, against stubs of the tasks in a clone → two test files and one document were missing from Task 2.1. The last run found no missing file.
- Free prompt text at `ead2d979` → 12 bytes, and the budget test passes.
- The engine's behavior on notes, stops and hot spots → checked with scripted seats in clones. These runs gave most of the Major findings below.

## Findings

### Critical

None.

### Major

Resolved, and proven again by a new probe run:

- [Major] The check of End state 9 passed on a skipped test. Resolution: all checks reject `# SKIP` and `# TODO`, and End state 9 resolves the merge base first.
- [Major] Task 2.1 missed the test harness file, the return list in `SKILL.md` and `workflow-template.late-defect-2.test.mjs`. Resolution: all three are in its `Files:`.
- [Major] The document task changed one glossary entry and used one set of old words for two files. Resolution: Task 6.3 names each sentence, and its test holds one row per file.

Patched, and not proven again (`adjudicated`):

- [Major] A note whose late fix fails put the phase on hold, and D17 did not separate expired from refused. Resolution: D17, and the *Exits* rule of Task 2.1.
- [Major] Two notes with one file and one title merged into one queue row, so one note got no receipt. Resolution: *Own row* in Task 2.1.
- [Major] The three receipt outcomes did not fit every kind of note. Resolution: D16, End state 7, guardrail 4.
- [Major] A stop made the phase unable to land, because End states of the stopped work were judged. Resolution: D4, End state 5, Task 3.1.
- [Major] A relaunch read the plan from an old launch checkout. Resolution: Task 6.1, *End state*.
- [Major] The line "End state n changed" had no launch argument. Resolution: `endStateChanges`.
- [Major] The runbook for a held phase told the Lead to pass the full task list after a stop. Resolution: an own arm in `resume-and-recovery.md`.
- [Major] A repeated hot spot was dropped after the first audit round. Three existing tests could end the task on a hot spot. Resolution: Task 5.1, *Finding* and *Limit*.
- [Major] The severity used a measured gain that does not exist at the audit. Resolution: D8 uses the expected gain.
- [Major] A Major hot spot with an `ask` still blocked. Resolution: Task 5.1, *Ruling*.
- [Major] The engine cannot revert a commit or read a commit body. Resolution: the worker measures before it commits, and returns the numbers.
- [Major] The guardrail "never from the status file" conflicted with the `/zero-in` round count. Resolution: D12, guardrail 8.
- [Major] The scripts lacked a command that `/zero-in` needs. Resolution: *record*, and *init* without a phase launch.
- [Major] The Checkpoint had no rule for rulings that already ran, and `--afk` had none for questions. Resolution: Task 6.1, *Checkpoint* and *Question*.
- [Major] Several ADR updates had no owner. Resolution: each ADR update names its task.
- [Major] The watcher copied one of three parking rules, and four facts had no drift guard. Resolution: Task 1.1 and the drift-guard table.
- [Major] A backstop row deferred a check that a sandbox can run. Resolution: the check ran, and the row now covers only the Workflow case.
- [Major] The first patch left the watcher without the hot spot rule. Resolution: Task 5.1 changes both copies in one commit.
- [Major] The first patch let `/zero-in` write its ignore rule where Git does not read it. Resolution: Task 6.2 passes the main checkout.

### Minor

The gate lists 32 Minor findings, and several repeat a Major above. The plan has a fix for each, except the accepted notes under Residual risk.

## Resolutions applied (grill decisions)

- Severity of a hot spot → the expected gain of the auditor's own fix → D8, End state 13, Task 5.1.
- A Major hot spot whose fix adds a cache, new state or a new order → ask the operator first, and under `--afk` fix it without a question → D8, Task 5.1.
- End states of a stopped task → not judged in this phase, and the operator decides each one at the Checkpoint → D4, End state 5, Tasks 3.1 and 6.1.
- The round count of `/zero-in` in the status file → the restart rule covers only `/war` → D12, guardrail 8.
- When a receipt says applied → one moment per kind of note → D16, guardrail 4, End state 7.
- A note that goes back to the operator → a valid ending, listed as open → D10, End state 7, Task 1.1.
- A hot spot that comes back → stays open and counts toward the 2 rounds → D20, Task 5.1.
- A performance fix without a real gain → no commit, and a note → D19, Task 5.1.
- The watcher → follows every parking rule for audit agents, and questions of the engine go to the close report → D1, Task 1.1.
- A changed End state on a relaunch → own argument, and the new text wins over the plan in the tree → Tasks 3.1 and 6.1.
- The first real flame graph → the Lead checks it, not `/war-review` → Deferred validations.

## Adjudications

- "the expected gain sets the severity of a hot spot" supersedes "the measured gain sets the severity of a hot spot" — D8, End state 13: no measured gain exists at the audit — operator-ratified (2026-12-30)
- "a hot spot whose fix adds a cache, new state or a new order waits for a ruling and blocks nothing, and under `--afk` it is fixed without one" supersedes "a Major hot spot requests a fix" for that class — D8, Task 5.1 — operator-ratified (2026-12-30)
- "the End states that only the stopped work satisfies are not judged in this phase" supersedes "the phase judges each End state that it claims" after a stop note — D4, End state 5 — operator-ratified (2026-12-30)
- "no `/war` phase resumes from `status.json`, and `/zero-in` reads its round count from it" supersedes "no run resumes from `status.json`" — D12, guardrail 8 — operator-ratified (2026-12-30)
- "a receipt says applied when the effect of the note is real, by the moments in D16" supersedes "a receipt says applied only after the merge" — D16, guardrail 4 — operator-ratified (2026-12-30)
- "an expired note names a next task, a dispatch or a return to the operator with a reason" supersedes "an expired note names a next task or a dispatch" — D10, End state 7 — operator-ratified (2026-12-30)
- "a hot spot raised in the first audit round stays open when it comes back" supersedes "a hot spot is accepted only in the first audit round" — D20 — operator-ratified (2026-12-30)
- "the fix worker measures before it commits, and without a gain it leaves no commit" supersedes "the engine reverts the change" — D19, Task 5.1 — operator-ratified (2026-12-30)
- "the watcher follows every rule by which the engine parks an audit agent's question" supersedes "the watcher mirrors `intakeFloor`" — D1, Task 1.1 — operator-ratified (2026-12-30)
- "`endStateChanges` carries the changed End states on a relaunch, and the threaded text wins over the plan in the tree" supersedes "its own argument" with no name — Task 3.1, Task 6.1 — operator-ratified (2026-12-30)
- "the Lead checks the first flame graph" supersedes "`/war-review` checks the first flame graph" — Deferred validations — operator-ratified (2026-12-30)
- "a note expires when its 2 rounds end without approval, and is refused when a seat escalates" supersedes "if it fails its audits, the note expires" — D17 — AI-declared
- "`barrier: 'barrier:trade-off'`" supersedes "`barrier: 'trade-off'`" — Task 2.1, *Ruling*: the engine knows only the full tag — AI-declared
- "12 bytes of prompt text are free at `ead2d979`" supersedes the value measured at `b5f58814` — Pivotal constraints, A7 — AI-declared
- "four tests go red by design in Task 2.1" supersedes "three tests" — Task 2.1 — AI-declared
- "the auditor card and its prompt keep their Checkpoint sentence" supersedes "no live document says that a ruling can come only at the Checkpoint" for that card — End state 17, because End state 9 holds the prompt unchanged — AI-declared

## Residual risk

- 31 Major findings are patched but not proven again. The engine probes ran against the plan before the patch. A consistency probe read the patched text, and it ran no engine code.
- The prototype has no receipt timing, no evidence rule and no early-pass rule. The gates at the Phase 2 and Phase 3 tips decide those.
- An auditor's expected gain is an estimate with no field data. A backstop row covers it.
- The helper copied notes outside a Workflow, not inside one. A backstop row covers it.
- Node prints a plain `ok` for a suite whose tests are all skipped. The plan therefore requires flat tests, and no check enforces that.
- End state 18 reads `unverified` in Phase 7, because its one task has no test. The Lead confirms it from the gate results.
- End state 19 reads the local copy of `origin/master`. An old copy gives a wrong answer, so Task 7.1 fetches first.
- An operator can still weaken an End-state check with a note. The receipt list shows the old and the new check.
