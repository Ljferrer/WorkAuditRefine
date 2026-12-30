# Git is the resume source of truth; labels and the ledger are lagging views

**Status:** accepted (design ratified; implementation tracked by the spec below)

WAR advertises a "three-layer resumable source of truth" — GitHub issue labels, `ledger.json`, and the Workflow `resumeFromRunId` journal ([`design.md`](../../skills/war/references/design.md) § "6. State & resume" — the "One authority, two durable advisory records" block) — but the three are written by different actors at different moments, with **no stated precedence** and **no check** that a recorded `merge_sha` is reachable on the branch; the resume sentence ([`SKILL.md`](../../skills/war/SKILL.md) § "Resume (on restart after a crash or interruption)") says only "read it + open issues and continue" (agent-architecture audit finding L2, 2026-06-29). A future reader will ask why the `ledger.json` — listed as a "source of truth" — is treated as disposable, and why resume trusts git over the records the Lead actually wrote. This records it. Full mechanics: [the design spec](../specs/2026-06-29-resume-precedence-reconciliation-design.md).

## Decision

**Git is the de-facto source of truth across the resume layers, and that precedence is now stated and acted on.** Three sub-decisions:

1. **A stated precedence: git branch state > GitHub issue labels > `ledger.json`.** Git wins because the refiner's push-first CAS ([`design.md`](../../skills/war/references/design.md) § "6. State & resume") never `--force`es a shared branch ([`SKILL.md`](../../skills/war/SKILL.md) § "Invariants (never violate)", the never-`--force`/`reset --hard`-on-shared-branches clause), so the integration/working branches are monotonic — a recorded merge is real *iff* its SHA is reachable. Labels beat the ledger because they are remote-durable and human-visible (they survive a local wipe); the ledger is the richest record but the weakest authority — local, uncommitted, written by no code, a **lagging view**.

2. **A resume reconciliation pre-flight (prose, no new code).** Before continuing, the Lead runs a read-only cross-check that repairs the lagging layers *toward git* and halts on an unexplained commit. Three divergence classes: **A** (ledger marks a task merged but its `merge_sha` is unreachable → the merge never landed → trust git, re-queue) and **B** (the branch carries work the ledger never recorded → crash after push → trust git, mark merged) auto-reconcile silently with a report; **C** (a branch commit no ledger task claims → a foreign/concurrent push) **halts** for the Lead — because trusting git is only sound for commits *this run* authored. Class C closes a real blind spot: the `--owned-file` ownership guard is enforced at branch *create*, not at resume.

3. **The journal is off-ladder.** The `resumeFromRunId` journal is an intra-phase replay cache, not a landed-state record. A resumed phase re-runs the gate and the push-first CAS, so a stale cached "merged" is caught at re-land, never trusted — no reconciliation is defined for it.

Recovery auto-skips additionally require `task-integrated.sh` proof: integrated ancestry and a
first-parent merge commit in the phase history whose parsed `WAR-Task: <task branch>` trailer names the
task and whose second parent equals the task tip (merge-commit provenance, ADR 0054). The engine writes
that commit, so worker commits need no trailer, and the committed provenance survives cloning and
rebasing. Unchanged task content at that merge commit across the paths it changed (`M^1..M^2`) is also
required, and each later first-parent change to those paths must be another task's merge commit (#2571)
or a late-fix commit (#2949), with stable input refs. A fast-forward-only, zero-commit or sibling-only branch has no such
merge commit and cannot establish that attribution. Later reverts or removals outside another task's
merge commit or a late-fix commit cannot count as completed
work merely because ancestry remains. Each probe uses its own repository and base (submodule
targetRepo/targetBase). Untagged legacy, cancelled-owned and unattributed-change branches take ordinary
work/audit; a shared commit count or local marker cannot establish task ownership (#2196).

## Considered options

- **Documentation-only precedence sentence (rejected as too thin).** Just stating "git wins" tells a resuming Lead to trust the branch, but leaves "continue from a stale ledger" as the default action; the active pre-flight converts a wasted re-run (or a silently-absorbed foreign commit) into a deliberate, reported reconciliation.
- **A transactional, code-written `ledger.json` (rejected, YAGNI).** A single code writer + validator would stop the ledger drifting, but it contradicts the architecture — the Lead orchestrates, it does not write code; the ledger is its notebook, not a database — and git's CAS-monotonicity already provides the durability it would buy. Deferred until a real mid-window crash is observed to bite.
- **A tested `verify-resume.sh` gate (rejected for now).** WAR's code-gate idiom (like `validate-*.sh`) applied to resume. Sound, but the only thing that can ever be wrong is a *lagging* record, so the cross-check is a one-time Lead procedure, not a per-run gate — a script is premature until the prose proves insufficient.

## Consequences

- `SKILL.md` and `design.md` §6 state the precedence and tag the ledger a lagging view; `schemas.md` notes `merge_sha` is advisory (authoritative only when reachable on the branch). The "three-layer source of truth" framing is corrected to one authority + two durable/advisory records.
- The reconciliation pre-flight is a **Lead checklist, not enforced code** — its mechanics (the A/B/C disposition table, the landed-phase check) live in `skills/war/references/resume-and-recovery.md`, while `skills/war/SKILL.md` keeps the trigger pointer plus a summary of the precedence chain, the one-way-repair invariant and the unexplained-commit halt; both are prompt-layer surfaces, with the same erosion risk as any prompt-layer rule. This is accepted deliberately: git's monotonicity is the real safety net; the pre-flight only saves wasted re-work and surfaces the foreign-commit case earlier.
- Repair is **one-way** — records are rewritten toward git; no step mutates git to match a record. A resuming Lead can therefore never corrupt a branch by reconciling.
- Class C halts on *any* unclaimed commit, including benign ones (e.g. a human hotfix pushed onto the integration branch). That false-positive cost is preferred over silently absorbing a concurrent run's work.

## References

- Design spec: [`docs/specs/2026-06-29-resume-precedence-reconciliation-design.md`](../specs/2026-06-29-resume-precedence-reconciliation-design.md) — precedence ladder, the A/B/C pre-flight, surface changes, validation criteria.
- Audit finding **L2** (2026-06-29 agent-architecture audit) — the originating defect.
- [ADR-0003](0003-plan-namespaced-branches.md) / the `--owned-file` ownership ledger — the create-time foreign-ref guard whose resume-time gap Class C closes.
- [ADR-0010](0010-submodule-landing-authority.md) — extends this model to make the submodule remote a co-source-of-truth: git is monotonic there too, so a gitlink SHA is authoritative iff reachable on the submodule remote, and the reconciliation pre-flight extends to verify it.

## Decision log

- 2026-09-09 · Operator authorized Git-resident task provenance before automatic recovery skips;
  sibling-only, empty-tagged and untagged legacy branches cannot be marked complete (#2196).
- 2026-10-30 · The recovery auto-skip proof moved from a worker-written `WAR-Task` commit trailer to the engine's first-parent task merge commit; git stays the source of truth and the repair direction is unchanged · plan `docs/plans/2026-10-28-blocked-ace-and-merge-provenance.md` D8, D14, Task 5.2 · [ADR 0054](0054-merge-commit-provenance-and-the-blocked-ace-tip-probe.md).
- 2026-11-02 · The recovery content proof moved from the task tip against the integration tip to the task tip against merge commit `M`, and each later first-parent change to an owned path must be another task's merge commit (#2571).
- 2026-12-30 · The recovery content proof also accepts a late-fix commit on an owned path, whichever task its `Late-Fix` trailer names. It is an engine-made, audited change like a sibling's merge commit · #2949.
