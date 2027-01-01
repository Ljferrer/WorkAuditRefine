# Pin transfer and proportional re-audit — verification cost follows the risk class

**Status:** accepted (ratified by
[the plan](../plans/2026-08-30-engine-concurrency-and-pin-transfer.md), decisions D1/D2/D3/D6,
pins PIN-4/PIN-9/PIN-10/PIN-15; originating incidents: issues #1913 and #1897)

A WAR phase paid full-panel audit cost for work that carried no new audit risk. Two shapes of
that waste composed. In the measured phase, about 22 of 33 minutes of merge-queue wall-clock was
panel re-audit serialised inside the integration lock, most of it re-reading content the panel
had already approved (issue #1913). At the same time `run.maxParallel` throttled each fan-out
site on its own, so nested wave and roster fan-outs multiplied to roughly N² agents in flight —
7 observed at N=4 (issue #1897). The first defect spends verification where none is owed. The
second lets the engine spend concurrency it never agreed to. Both are the same question asked
twice: what does this unit of work actually cost to verify, and who is allowed to spend it.

## Decision

**Verification cost is proportional to risk class.** An approval is a claim about a diff, not
about a SHA, so it may be carried to a new SHA whenever a mechanical predicate proves the diff
did not change in a way the approving seat judged. Carrying it is **pin transfer**. Concurrency
is the same principle on the spending side: one counter, not one per site. Three forms follow.

### 1. Seat-approval transfer — the footprint-subset ace diff

After a wave-side advisory-polish (`--ace`) commit, the orchestrator compares the commit's
**git-derived** changed-file list against the file set of the findings the panel already judged.
When the changed set is a subset of that footprint, only the seats that raised those findings
re-run. Every other seat's approval transfers to the ace SHA unchanged. Any file outside the
footprint re-runs the full panel, and so does an absent or empty git set, a `files_changed`
cross-check mismatch, or a re-running seat that detects a file outside the claimed set (D3,
PIN-18). The agent's self-report is a cross-check, never the source. Since #2485 D7 the
git-derived list is the refiner tip probe's read of the ace range, and the worker's
`ace_diff_files` and `files_changed` are both cross-checks. Two more triggers re-run the full
panel: more than one commit in the probed range (#2485 D3), and a pre-dispatch tip whose tree is
not the approved tree. A performance fix for a hot spot also re-runs the full panel (ADR 0013, the hot spot
route), because the seat that asked for the speed cannot prove alone that the output is the same. So a hot
spot gets its own ace commit, and the one seat of the terminal pass never judges one. Every forward-revert is range-based (#2485 D17): a red gate or a regression
reverts the whole range above the last approved tip.

The rule is stated to the seat itself, in the standing auditor card
([`agents/war-auditor.md`](../../agents/war-auditor.md), the `## Pin transfer` section, which
since 2026-10-27 is a trigger pointer whose body lives byte-identical in
[`skills/war/references/pin-transfer.md`](../../skills/war/references/pin-transfer.md), ADR 0042): "only
the seats that raised those findings re-run; every other seat's approval transfers to the new
sha unchanged", and the re-running seat owes an independent check — "run the
`git diff --no-renames --name-only` it names yourself and compare", setting `scopeBreach: true`
on excess. The engine mirrors that duty into the dispatched delta-scaled re-audit prompt
([`skills/war/assets/workflow-template.js`](../../skills/war/assets/workflow-template.js), the
`DELTA-SCALED RE-AUDIT` clause).

### 2. Rebase pin transfer — the patch-id-equal, conflict-free rebase

At the merge slot the refiner requires a conflict-free rebase, then compares
`git patch-id --stable` of the **task's own diff**: dispatchBase→tip before the rebase, and
integration-tip→tip after. Stable patch IDs ignore whitespace, so equal IDs alone cannot
prove content preservation. The independent verifier also compares exact changed-path/blob/mode
identities using [Exact Git diff identity](../../skills/war/references/refiner-recovery.md#exact-git-diff-identity).
Only equality of both measures permits the whole panel's pin to transfer without another panel. A mismatch falls back to the in-lock full-panel re-audit for that one task — today's
behaviour, byte for byte (D2, PIN-1). The record stores `reauditedTip`, `rebasedTip` and both
patch-ids plus `preContentId`/`postContentId`, so a later audit re-verifies the transfer without replaying the rebase (PIN-14).

The literal predicate first proposed — a whole-tree `git diff <reauditedTip> <rebasedTip>` — was
replaced with patch equality on the operator's confirmation, because the rebased tree contains
every earlier task's merged changes and so is non-empty for every task after the first.

One arm precedes the equality test. If the post-rebase task diff is empty, the task had at least
one commit at the pre-rebase tip, and `git cherry` matches every listed non-merge task commit
upstream, the engine checks the complete final Git tree against the approved tree. Equal trees
permit `merged` with `already_upstream` provenance naming those matched commits, no panel and
no content merge (PIN-16). Cherry omits merge commits and can match later-reverted upstream work;
it cannot by itself prove current content. Different or unavailable final tree evidence requires
a full content re-audit comparing the original task and changes since approval. Unanimous fresh
approval plus unchanged published refs permits completion with a `mismatch` receipt, without an
empty merge. The canonical procedure is in refiner-recovery.md. The cherry legs run against the
pre-rebase task tip. An
empty diff with zero task commits, an unmatched patch, or an empty pre-rebase patch-id fails
**closed** to a hard escalation: `git patch-id --stable` prints nothing on an empty diff, so
empty-equals-empty must never transfer a pin (#1895). The consumer refuses an `already_upstream`
whose fields contradict it — `rebased_tip` equal to `dispatch_base`, a non-empty post-rebase
patch-id, or an empty `already_upstream_commits` — and routes by patch-ids instead (the
2026-09-06 engine-and-audit-verdict-integrity plan's D4 and PIN-8, #1973; the arm's record is
[ADR 0051](0051-verdict-intake-normalization-and-fail-closed-refiner-enums.md) section 2).

One step precedes the rebase for a task that recorded a polish claim-clash: the net-zero clash
range of [ADR 0061](0061-polish-claim-and-net-zero-clash-range.md). After its `FORWARD-REVERT`
step the refiner checks that the range above the approved sha is exactly the clash commit and its
revert, with `<tip>^{tree}` equal to `<approved>^{tree}`; when it is, the task branch moves back to
the approved sha (a `checkout -B` on the task's own branch, no content change), so the rebase runs
only through the approved sha and the net-zero pair never replays. That move is the one branch
move at the merge slot, and it never force-pushes or resets a shared ref.

The canonical arms and wire shape live in the `PIN_TRANSFER` schema and the merge-slot
pin-transfer region of `workflow-template.js`; the ledger is `pinTransfers` there. The merge-floor
retry loop is out of scope and stays in-lock and full-panel (this ADR's ratifying plan's D4).

### 3. Global dispatch semaphore — one ceiling for the whole run

`run.maxParallel` is a **global** ceiling: at most N agent dispatches in flight across the entire
run, not per fan-out site. One counting semaphore (`makeSemaphore`) sits at the single leaf
dispatch seam (`dispatch()` in `workflow-template.js`), through which every agent call passes —
workers, auditors, aces, fix workers, refiners, servitors, gate-audit seats. Per-site `batched()`
calls retire or sit under it, never beside it (D1, PIN-4).

Two semantics are load-bearing. The permit is taken immediately around the leaf `agent()` call
and released in a `finally`, so a rejected or thrown dispatch never leaks one. No enclosing slot
— wave thunk, merge slot, audit round — ever holds a permit while it awaits a nested dispatch, so
the ceiling can never deadlock a run whose wave width exceeds N (PIN-15). With the knob absent,
`dispatch()` calls `agent()` straight through and the path is byte-identical to an unconfigured
run today (PIN-3).

### Guardrails that bound all three forms

- **No approval is ever accounted at a SHA the task gate did not pass.** The gate runs at the ace
  tip before any re-audit or transfer; a red gate forward-reverts the ace range, the task merges
  its approved pre-ace tip, and the rows route to the phase-close sweep as absorbs (a failed
  attempt, never a demotion) — never a hold (PIN-12, PIN-2).
- **Unanimity survives in transferred form.** The `pinTransfers` ledger names every seat as
  transferred or re-ran, with its own SHA (PIN-10).
- **No soft markers.** A pin-transfer outcome never rides an in-band field on a hard-escalating
  wire status, and `PIN_TRANSFER` is its own schema rather than a widening of `MERGE_RESULT`, so
  no status enum, `HARD_ESCALATION_REASONS` member, or `KNOWN_LAND_DECISIONS` member moves for it
  (PIN-6).
- **Refusal preserves approval integrity.** Footprint excess and changed patches require a full
  audit; missing Git proof holds instead of transferring approval. Probe errors use the same
  independent content check before fallback (the PR #2297 finalization).

Success evidence is mandatory: transferred requires a usable rebased tip, non-empty equal patch IDs and independently equal exact content identities; otherwise a usable tip is fully re-audited. Every success-bearing status with an absent/malformed destination holds before any receipt or re-audit. An uncontradicted already_upstream also requires a usable dispatch base, non-empty PRE, explicit empty POST and non-empty valid matched commit SHAs; missing evidence holds. A separate read-only Git proof verifies the original approved content, actual refs and patch/cherry evidence. An error, missing or unknown status retains the ordinary fallback only for unchanged approved content or independently equal patch and exact content identities; changed content requires the full re-audit. See [refiner-recovery.md](../../skills/war/references/refiner-recovery.md#uncertain-merge-reconciliation) for the target preflight and proof procedure.

## Considered options

- **Re-audit every SHA, always (rejected — the status quo).** Correct, and the measured cost is
  two thirds of merge-queue wall-clock spent re-reading approved content inside a serial lock.
- **Transfer a pin on a bare conflict-free rebase (rejected).** A clean rebase proves no textual
  conflict, not that the task's own diff survived unchanged. Patch equality proves the property
  the approval actually rests on.
- **Let a seat judge whether its approval carries (rejected).** Transfer is mechanical by design.
  A judgment call here would ask a seat to reason about other seats' footprints, and the auditor
  card says so plainly: transfer "is mechanical, never a judgment call you are asked to make".
- **Keep the per-site throttle and lower N (rejected).** The composition is multiplicative, so
  the true ceiling stays unpredictable at every nesting depth, and lowering N throttles the
  shallow sites hardest. One counter at one seam is the only shape that states a ceiling truly.

## Relationship to other ADRs

- [ADR 0013](0013-commanders-intent-and-disposition-routing.md) — disposition routing owns what
  happens to findings a transfer or a reverted ace leaves behind; this ADR changes who re-reads,
  never how a finding routes.
- [ADR 0017](0017-packaging-floor-docker-gate-ratified-backstops.md) — no check, gate, floor or
  backstop is waived by any transfer form; a refused transfer restores the full panel rather than
  skipping it.
- [ADR 0041](0041-audit-evidence-precedence.md) — the per-claim-shape evidence ladder; the
  gate-green precondition here is the evidence a transferred approval rests on.
- [ADR 0051](0051-verdict-intake-normalization-and-fail-closed-refiner-enums.md) — section 2
  records the `already_upstream` refusal arm this ADR's pin-transfer section restates; its D4 and
  PIN-8 belong to the 2026-09-06 plan, not to this ADR's ratifying plan.
- [ADR 0061](0061-polish-claim-and-net-zero-clash-range.md) — the net-zero clash range step at the
  merge slot, the one sanctioned branch move before this ADR's rebase pin transfer.

## Decision log

- 2026-09-07 · section 2's `D4` attributed to this ADR's ratifying plan (the 2026-08-30 plan's D4 row), the relationship heading renamed `Relationship to other ADRs` so the ADR 0051 row fits under it · issue #2156

- 2026-09-09 · Require positive evidence before transfer or already-upstream completion; invalid destinations hold, missing transfer equality re-audits (#2154, PR #2297 initial Snipe).

- 2026-10-30 · Amendment: a blocked ace result no longer reaches pin transfer unjudged. The engine reads the branch tip after every ace dispatch and re-audits or forward-reverts it, and the `verifyPinTransfer` tree clause stays unrelaxed. Two residuals are the only exceptions to never-hold: a tip that does not descend from the pre-dispatch tip holds at the merge slot with the note "branch tip carries content committed after approval", and a revert-bearing pin-transfer probe that itself dies reads `env-died` · plan `docs/plans/2026-10-28-blocked-ace-and-merge-provenance.md` D5, D6, Task 5.2 · [ADR 0054](0054-merge-commit-provenance-and-the-blocked-ace-tip-probe.md).

- 2026-11-01 · Amendment: a real target move at `verifyPinTransfer` no longer throws. The engine dispatches `target-reconcile`, then repeats the snapshot, the probe and the proof for at most `roundLimit` passes. After a move, equal patch and exact content identities and the approved tree check are the only route to the merge, and the `already_upstream` arm's exact tree equality is the only route to completion without one. The re-audit fallback in section 2, the 'Refusal preserves approval integrity' guardrail, the 'Success evidence is mandatory' paragraph and the ADR 0017 row therefore do not apply after a move: the task holds with a `target moved:` note. A task snapshot that stays out of sync, or that fails after the run read a move, holds its task the same way at the pin slot and at each task merge dispatch, even if its last attempt died, and the phase keeps its handoff. A dead probe or proof keeps its `env-died` route. A task merge snapshot that reads the target out of sync and then reconciles to a new base holds too, because the pin proof never read that base (#2309, operator rulings 2026-10-31 and 2026-11-01).

- 2026-11-05 · Amendment: a red ace gate whose failing ids are all red at the pre-ace tip (`ace-base-gate`, with a `head_sha` echo at the ace tip) counts as green for the revert decision, and the log names the proceed-over. A new id, a red with no ids, or a dead or unfinished base check still forward-reverts the ace range. On a regressed re-audit, a blocker the pre-ace probe answers `yes` no longer counts as a regression: it joins the late-fix pass, and the whole-range revert sees only blockers the probe did not clear (D11, PIN-11). This qualifies the 'No approval is ever accounted at a SHA the task gate did not pass' guardrail and the range-based forward-revert sentence in section 1 · plan `docs/plans/2026-11-04-late-defects-fixed-in-run.md` D10, D11, PIN-10, PIN-11, Task 5.1.

- 2026-11-05 · Amendment: a third merge-slot exception to never-hold. A pin-transfer probe that finds uncommitted tracked edits in the task worktree returns `error` with `detail: "dirty task worktree: <paths>"` before any forward-revert or rebase, and the engine holds the task with reason `escalate` and the note `task worktree dirty at pin-transfer: <detail>` (auditLog `pin-transfer:dirty-worktree`), because a merge-task there would refuse its rebase or gate content that never merges, and the shared stash is never a workaround. A per-task merge-task that meets the same dirt holds the same way, with no Git reconciliation, and a polish or terminal sweep merge takes its fail-open discard (operator ruling 2026-11-05) · issue #2617.

- 2026-11-11 · section 2 names the net-zero clash range step of ADR 0061 at the merge slot, the one branch move before the rebase · #2809

- 2027-01-01 · section 1 gives a performance fix the full panel and its own ace commit · #2974 (plan 2026-12-30-steer-a-running-phase, Task 5.1)
