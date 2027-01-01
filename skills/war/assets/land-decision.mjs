// Pure land/hold decision for the WAR per-phase Workflow.
// MIRRORED inline in ./workflow-template.js (the Workflow sandbox can't import) — keep in sync.
//
// Reasons that HOLD the land for the Lead (a hard escalation). gate_failed/error are
// deliberately NOT here: they leave nothing merged, surfaced as 'held:nothing-merged'.
// gate-evidence: a mapped acceptance-criteria test is provably unrun (present in the pre-merge diff
// but absent/0-count in the executed gate output). SOFT by default; HARD when provably unrun (F04 R3), or per gateHardOf below.
// (D8, gateHardOf in workflow-template.js) gate-evidence is ALSO HARD when a gate-audit-family seat returns verdict === 'escalate'
// (even with zero findings — defence-in-depth) or a Critical/Major whose suggested_fix is blank or a no-fix sentinel; a
// Critical/Major that names a fix never holds here — it joins the late-fix pass (ADR 0058). The 'gate-evidence' reason is
// REUSED intact, no new enum member (ADR 0005).
// unrunnable-deps: a task whose deps can never be satisfied (a ghost dep), produced by the Workflow's
// post-loop sweep; a hard hold. Present in BOTH mirrors — the inline copy and this canonical export are
// identical (L1: the former scheduler-local divergence is removed).
// no-test: a requiresTest task whose diff never grew a mapped test after the bounded add-test/re-audit sub-loop exhausted budget (M2).
// unpackaged: a requiresPackaging task whose diff still trips assert-packaging-in-diff.sh (adds a file a Dockerfile's enumerated
// COPYs miss) after the combined floor-retry sub-loop exhausted the shared budget. Mirrors no-test; must land in BOTH mirrors + the drift guard.
// done-unmet: a doneWhen-bearing task whose own `Done when:` acceptance command still exits red via assert-done-when.sh
// (exit 1 — a red command or a timeout; exit 2 git/env error never collapses here) after the bounded make-this-command-pass
// sub-loop exhausted the shared budget (precision-chain D1, Task 2.3). Mirrors no-test/unpackaged; must land in BOTH mirrors + the drift guard.
// budget-uncited: the Budget-Raise floor's route (assert-budget-raise-cited.sh exit 1 — a prompt-surface ceiling raise with no
// Budget-Raise trailer), carried on the wire as status:'no-test' + floor_route:'budget-uncited' and normalized by the Workflow's routedMr
// at every merge-task dispatch site; a hard reason under its own name so the escalation record names the tripped floor (D6, ADR 0005).
// Mirrors no-test/unpackaged/done-unmet; must land in BOTH mirrors + the drift guard.
// late-defect (late-defects-fixed-in-run D20, PIN-20): the late-fix pass ran out of the origin task's fix rounds
// (fixRounds >= run.roundLimit) on the FINAL phase — or met a phase another hard reason already holds (the rows of a stop note
// are no such hold: holdsBesidesStop in workflow-template.js), where the pass never runs — so the
// defect holds the land for a Lead ruling; on a non-final phase the same defect carries on carriedTasks instead.
// Produced only by the late-fix pass, which runs before the land decision; never a land-phase status.
// defectClass ('plan') is escalation-record METADATA on the escalation record, orthogonal to `reason` — it is NEVER a member of this
// array nor of KNOWN_LAND_DECISIONS (ADR 0005). A worker-authored plan/spec defect is *classified*, never routed through a new reason
// enum member; the negative drift-guard in land-decision.test.mjs pins both tokens ('plan-defect'/'held:plan-defect') out of both sets
// permanently, so "completing" the sentinel feature into an enum here fails loud.
export const HARD_ESCALATION_REASONS = ['escalate', 'audit-blocked', 'conflict', 'land_stale', 'dep-failed', 'gate-evidence', 'unrunnable-deps', 'no-test', 'unpackaged', 'done-unmet', 'budget-uncited', 'late-defect']

// SOFT_ENV_REASONS (#1411): the soft env/infra family of per-task escalation reasons —
// 'env-blocked' (a run.provision step failed: the worker was never spawned) and 'env-died' (a
// post-spawn API/quota/transport death: the seat spawned, then the harness died under it — the
// observed classes: session/rate limits, quota exhaustion, 529/overloaded, connection resets).
// (Worded "env", never the full word: the #598 isolation guard pins this file free of the
// gate-failure-classification vocabulary.) MIRRORED inline in ./workflow-template.js (the Workflow
// sandbox can't import) — keep in sync; the D2 mirror-registry row in workflow-template.engine-1.test.mjs is
// the drift guard. Task-level `reason` values only: NEVER members of HARD_ESCALATION_REASONS
// (ADR 0005's infra-stays-soft precedent — held:workflow-error never entered it either) and NEVER
// landDecision values. Soft means the phase LANDS minus the dead/blocked task (decideLand:
// landed.length && !hard ⇒ 'landed'), the task recorded in the return for the Recovery-relaunch
// re-run; a phase where nothing merged still reads 'held:nothing-merged'.
export const SOFT_ENV_REASONS = ['env-blocked', 'env-died']

// The canonical landDecision known-set — the SINGLE source of truth for every phase-land outcome.
// SUPERSET of two smaller sets it must contain: decideLand's in-flow outputs
// ('landed' | 'held:escalation' | 'held:nothing-merged') and the Workflow's emitted values (those
// plus 'held:submodule-pr', 'held:land-failed', and the catch block's 'held:workflow-error').
// 'held:phase-incomplete' is canonical-but-NOT-emitted by the Workflow — the Lead classifies it when a
// phase notification is non-'completed' (§4.2). The drift-guard in land-decision.test.mjs pins this array
// behaviorally (Workflow-emitted + decideLand ⊆ this) and across the doc surfaces (SKILL.md, schemas.md == this);
// workflow-template.engine-1.test.mjs's segmented-land no-widening fixture deepEquals a verbatim copy of this array
// (#1807) — a sanctioned widening updates that pin in the same commit.
export const KNOWN_LAND_DECISIONS = ['landed', 'held:escalation', 'held:nothing-merged', 'held:land-failed', 'held:phase-incomplete', 'held:workflow-error', 'held:submodule-pr']

// landed:    array of task ids merged onto the integration branch this phase
// escalated: array of { reason, ... } for tasks that did not merge
// → 'landed' | 'held:escalation' | 'held:nothing-merged'
export function decideLand({ landed = [], escalated = [] } = {}) {
  const hard = escalated.some((e) => HARD_ESCALATION_REASONS.includes(e && e.reason))
  if (landed.length && !hard) return 'landed'
  if (hard) return 'held:escalation'
  return 'held:nothing-merged'
}

// BARRIER_TOKENS (in-band-absorb-default D1, PIN-1/PIN-2): the seat's structured `barrier` enum — the
// only lawful reasons a fully specified in-diff Minor/Nit routes `follow-up` instead of the `absorb`
// default. Three follow-up barriers plus one ask-routing tag: 'barrier:release-slot' (release-slot
// file), 'barrier:underspecified' (fix not fully specified), 'barrier:rationale-comment' (the fix
// removes or edits a line carrying a `ponytail:` / deliberate-mirror rationale comment), and
// 'barrier:trade-off' (behavior change with a nameable trade-off — meant for `ask`). A scope argument
// is never a barrier. Finding-level tokens only: NEVER members of HARD_ESCALATION_REASONS,
// SOFT_ENV_REASONS, or KNOWN_LAND_DECISIONS. MIRRORED inline in ./workflow-template.js (the Workflow
// sandbox can't import) — keep in sync; the D2 mirror-registry `barrier-list` rows in
// workflow-template.engine-1.test.mjs bind the inline copy, the auditor card sentence, the
// disposition-eligibility.md list, and the schemas.md AuditVerdict `barrier?` row to this export.
export const BARRIER_TOKENS = ['barrier:release-slot', 'barrier:underspecified', 'barrier:rationale-comment', 'barrier:trade-off']

// RELEASE_SLOT_FILES (in-band-absorb-default D2, PIN-3/PIN-11): the two pure version-slot JSONs the
// engine refuses from the per-task ace, the phase-close sweep, and the terminal pass — nothing else
// (README's `## Status` blurb stays guarded by version-slots.test.mjs, never by this list). The
// engine matches on the BASENAMES derived from these paths through one helper, so the refusal keeps
// its breadth in any directory (`sub/dir/plugin.json` refused, `plugin.json.bak` not). MIRRORED
// inline in ./workflow-template.js (the Workflow sandbox can't import) — keep in sync; the D2
// mirror-registry `sweep-exclude` row in workflow-template.engine-1.test.mjs and the F07 drift test in
// war-config.test.mjs bind the inline copy to this export.
export const RELEASE_SLOT_FILES = ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']

// DEMOTE_REASONS (in-band-absorb-default D13, PIN-15): the closed prefix enum every engine
// `follow-up` demotion cites — `demote()` validates each follow-up reason against it at runtime and
// on a miss prepends 'demote:unclassified' (itself a member) with a loud log, never a throw, so an
// engine-filed issue body's prefix line is never blank. The members: absorb-regressed (the ace
// fix itself broke a re-audit and was forward-reverted), absorb-blocked (a held absorb on a task
// that never merged), fileless, task-unapproved, sweep-skipped, sweep-discarded, terminal-pass,
// exclusion-set, release-slot, floor-skipped (a seat row filed with no intake floor run: a failed
// probe, or a row raised at the escalation arm, the sweep, or the terminal pass, where no probe applies),
// ask-unruled-afk (Lead-side, the Checkpoint --afk no-match lane), unclassified, land-gate (a
// pre-existing red first found at the final phase's land gate, after the late-fix pass), hotspot-limit
// (a hot spot that the engine stops fixing, so that it never holds a phase). Finding-level prefixes only: NEVER members of HARD_ESCALATION_REASONS, SOFT_ENV_REASONS, KNOWN_LAND_DECISIONS, or
// BARRIER_TOKENS. MIRRORED inline in ./workflow-template.js (the Workflow sandbox can't import) —
// keep in sync; the D2 mirror-registry `demote-census` row in workflow-template.engine-1.test.mjs and the F07
// drift test in war-config.test.mjs bind the inline copy to this export.
export const DEMOTE_REASONS = ['demote:absorb-regressed', 'demote:absorb-blocked', 'demote:fileless', 'demote:task-unapproved', 'demote:sweep-skipped', 'demote:sweep-discarded', 'demote:terminal-pass', 'demote:exclusion-set', 'demote:release-slot', 'demote:floor-skipped', 'demote:ask-unruled-afk', 'demote:unclassified', 'demote:land-gate', 'demote:hotspot-limit']

// FINDING_CLASSES (late-defects-fixed-in-run D7/D24, PIN-7/PIN-24): the auditor-owned `findingClass`
// a seat sets on each Minor and Nit, orthogonal to severity and disposition. A `behavior` note never
// stays a note (the intake floor routes it absorb or ask); a `cosmetic` row, and a row with no class,
// keeps today's route. Docs point at this export and never list the values. MIRRORED inline in
// ./workflow-template.js (the Workflow sandbox can't import) — keep in sync; the D2 mirror-registry
// `finding-class` rows in workflow-template.engine-1.test.mjs and the F07 drift test in
// war-config.test.mjs bind the inline copy to this export.
export const FINDING_CLASSES = ['behavior', 'cosmetic']
