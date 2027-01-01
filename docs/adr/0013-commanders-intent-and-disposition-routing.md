# Commander's intent and disposition routing — licensed judgment over plan literalism; issues become affirmative acts

**Status:** accepted (2026-07-02 — design ratified in the clean-handoff review; implemented in `skills/war/assets/workflow-template.js` + the worker/auditor standing files by the clean-handoff plan's Phase 1; refined by [ADR-0014 — AI-Commander's Intent](0014-ai-commanders-intent.md) — Decision 2's never-invents rule gains its single sanctioned exception, the `## AI-Commander's Intent` block `/war-machine --afk` authors; coupled — not amended — by
[ADR-0032](0032-red-team-grades-by-artifact-kind.md) + friction D7 refine the finding-severity model (Decision 4) and
friction D8 adds the auditor-prompt adjudicationClause (Decision 3), noted inline below; the Decision log records every later change)

WAR's agents had exactly one yardstick: the plan's literal text. The auditor's plan-faithfulness lens judged
work against the slice ("the plan did not authorize"), severity was the only routing signal (every Minor/Nit
→ a `war-followup` issue), and the ace path's sole enforceable judgment was a filename regex. The v0.9.0 run
made the cost concrete: 9 residual nit-issues from one clean phase, an auditor refusing an obviously-good
test widening, and a one-word doc fix refused because it lived in `README.md`. The military-doctrine framing
the operator supplied (MCDP 1) names the missing piece: intent exists *"to allow subordinates to exercise
judgment and initiative — to depart from the original plan when the unforeseen occurs — in a way that is
consistent with higher commanders' aims."* This ADR records where intent lives, who writes it, and how
findings route once judgment is licensed. Full mechanics:
[the design spec](../specs/2026-07-02-war-clean-handoff-design.md) §4.1–4.3, §4.6–4.7.

## Decision

1. **Intent is plan content.** A required `## Commander's Intent` section — **Purpose** (why), **Method**
   (how the commander envisions winning; the latitude bounds), **End state** (numbered, individually
   *checkable* conditions) — lives in the plan file itself. Intent travels with the order; `/red-team` and
   `/war` already read that file.
2. **Staff may draft; the commander confirms.** MCWP 5-1's verbatim-authorship rule is deliberately relaxed
   for this domain: in combat, personal accountability for lives demands the commander's own words; for
   agent-produced production code, the **operator's approval is the gate, not the operator's keystrokes**.
   The authoring skill (`/war-strategy`'s interview beat) may draft from operator answers and may propose a
   full block — it must echo it back and obtain explicit confirmation (provenance `user-confirmed`) before
   the plan is complete. It never silently invents intent; a `--afk` run with no intent section degrades to
   today's literal behavior rather than running on Lead-invented purpose. The interview beat lives in BOTH
   `/war-strategy` homes (the two-homes ruling, 2026-07-02): on a bare invoke it ships as a handoff
   **directive** the downstream authoring skill executes — draft only from operator answers, echo the block
   back, obtain explicit confirmation; in with-artifact convert mode `/war-strategy` authors the
   war-shaped plan itself and runs the intent echo-back **inline**.
3. **The plan slice is the floor; the intent is the ceiling.** Threaded as `args.intent` into worker,
   auditor, ace/sweep, gate-audit, and servitor prompts. For auditors: work beyond the literal slice that
   serves the intent is APPROVE (judged on its own correctness), never a plan-faithfulness violation; only
   deviations that contradict intent or slice block. For workers: license to resolve ambiguity toward the
   Purpose, noting the deviation in the result. *(Coupled — the red-team spec's friction D8,
   [ADR-0033](0033-executed-probes-behind-escape-guard.md)'s sibling: `auditPrompt()` gains an
   `adjudicationClause` appended alongside this `intentClause` construct — a guarded-invariant addition, no
   new ADR — so auditor version-scoring keys on task instruction > red-team adjudication > plan body literal;
   mirrored VERBATIM into `agents/war-auditor.md` under the same both-surfaces duty as this decision.)* The
   ceiling's shape is the latitude-clause reading below.
4. **Findings route by auditor-owned `disposition`, orthogonal to severity.** The disposition set is
   `absorb` · `follow-up` · `note` · `ask`. `absorb` (mechanical, intent-consistent → ace or phase-close
   sweep; `phaseClose:true` when the fix needs the integrated tip or a shared file), `follow-up`
   (substantive work beyond the phase — must state why it is not absorbable, and on a fully specified
   finding must cite a `barrier` tag; becomes issue-tracked through N:1 clustered filing), `note` (report +
   servitor feed, never an issue *as a note* — a note that names a fix reroutes to `absorb`), `ask` (a
   decision-shaped Minor/Nit parked for an operator ruling). Defaults when omitted: a fully specified
   Minor/Nit (a non-empty `suggested_fix`) defaults to `absorb` (`phaseClose:true` when its file is outside
   the task diff); otherwise Minor → follow-up, Nit → note. `ask` is never a default. Critical/Major
   blocking is untouched. Its
   boundary is two-sided: on a split the one rebuttal round runs first; a panel whose surviving
   blockers ALL carry a concrete in-file `suggested_fix` dispatches a fix round plus a full-roster
   re-audit at the new SHA (bounded by `run.roundLimit`, approval unanimous on the post-fix
   `audit_sha`). ANY fix-less blocker, unchanged survivor after a fix round, or blocking seat
   without a blocking finding holds. A decision-forked blocker escalates with an `escalate_reason`
   naming the missing decision. A **seat conflict** pairs severities across the blocking line at
   one locus with mandate-shaped or adjudication-match rationale; its operator `ask` preserves
   the fix-now / follow-up-and-merge fork while held. It never erases blockers or grants approval;
   a ruling and re-audit precede approval in interactive and unattended runs (#2279/#2280).
   A seat conflict with no fix parks its ask and still holds the phase on purpose; a fixable
   blocker takes a fix round first (#2557).
   Explicit escalation and budget exhaustion still hold. *(Coupled —
   [ADR-0032](0032-red-team-grades-by-artifact-kind.md) refines *what counts as a finding at all* when
   `/red-team` grades a plan against a not-yet-mutated repo: a `deliverableAbsence`-flagged finding is a
   non-defect the red-team gate never blocks on. The red-team spec's friction D7 pins that gate's pass-only
   demotion set with a drift-guard — a guarded-invariant addition to the finding-severity model here, no new
   ADR.)* The sections below hold each routing rule's detail.
5. **The ace string backstop narrows to the two pure version-slot JSONs** (`plugin.json`,
   `marketplace.json` — canonical as `RELEASE_SLOT_FILES` in `skills/war/assets/land-decision.mjs`) —
   the only files where a filename alone is sufficient evidence
   for a sandbox that cannot read code. Release-slot eligibility is otherwise by literal, not by file
   (D20 of the 2026-09-06 verdict-integrity plan; #2000): a `README.md` or
   `CHANGELOG.md` absorb that moves no version literal, CHANGELOG head heading or README `## Status` version
   token rides the per-task ace like any other absorb, and a fix that moves one is a release change, never a
   Minor. The merge guard is `version-slots.test.mjs` in the gate (a slot moved out of lock-step reds there;
   no engine literal detector), beside the prompt prohibition (`never move a version literal`) + mandatory
   re-audit + forward-revert/discard on every polish path.
6. **End state is verified before land, by executed artifact and positive attestation.** The post-merge
   gate-audit pass checks this phase's claimed End-state conditions at the confirmed tip: provably unmet →
   HARD (holds the land); a condition no seat attests — or whose artifact is missing, unreadable, or stale
   — lands the typed `unverified` status, never `met` by silence (see artifact-first verification below).
   `/red-team` gains an `intent-vs-plan` spine lens grading checkability, phase mapping, and sufficiency
   before any run consumes the intent.

### The deliberately-unwired marker is an audit-lens finding-class exemption

Findings route by auditor-owned `disposition` (Decision 4), and one narrow finding-class exemption sits on
the auditor's side: a construct whose adjacent `ponytail:` / `deliberately-unwired:` comment names *why*
it is intentionally uncalled (an invariant it documents, a deliberate ceiling) is **not** a dead-code
finding — re-flagging it is out of scope. Absent such a comment, dead-code findings proceed as usual.

The engine-hardening spec's §7 offered a fork — ADR 0002 (scope by `agent_type`) *or* ADR 0013 — and the
operator ratified 0013: the marker is a **lens-calibration** rule (which findings the auditor raises at
all), the disposition model's home, not a capability-confinement rule (ADR 0002's domain). The convention
lives in `agents/war-auditor.md`'s standing card only — a pure lens-calibration clause reaches every seat
including the inline gate-audit passes through the standing surface, so no `auditPrompt()` mirror is
needed (the same standing-surface-only precedent as this ADR's own D7 checklist). See
[ADR-0034 — engine ingest guards & provision exit-code contract](0034-engine-ingest-guards-and-provision-exit-codes.md)
§Decision, whose plan lands this clause.

### Three adjudication producers, and the adjudication-match confirmation-note rule

Decision 3's `adjudicationClause` has three coequal producers, all threaded as `args.adjudications` rows:
the red-team report's `## Adjudications` block; the Lead's own scope rulings, assembled at the decompose
gate and at held-escalation adjudications per `skills/war/SKILL.md`, so a ruling the Lead has already made
reaches every audit seat instead of being re-litigated on a later relaunch; and the Checkpoint ask rulings
(the `ask` disposition below), so a ruling made at the strike-list gate reaches every later audit seat
instead of being re-asked. The clause carries a producer-agnostic ADJUDICATION-MATCH sentence: a finding
whose substance matches an adjudicated row is a confirmation note, never an escalation; a candidate
deviating from both the plan and the row is still judged normally. Both are guarded-invariant widenings
of the existing channel — no new ADR — emitted at the roster-seat `auditPrompt()` and at the three
gate-audit-family prompt sites, and mirrored VERBATIM into `agents/war-auditor.md` under the same
both-surfaces duty as Decision 3. Decision 3's byte-identical version-precedence sentence holds. See
[the design spec](../specs/2026-07-22-audit-adjudication-threading-design.md) §4, §6–§7, §10 criteria 5–8.

### Artifact-first End-state verification and the `unverified` status

Gate-audit End-state verification is by executed artifact and positive attestation, never a judgment
pass that reads silence as `met`:

- **Execution is refiner-side, artifact-first.** A claimed `check:`-tagged End-state condition is
  executed by the land-barrier endstate-check dispatch — once per phase at the integrated tip,
  between serial-merge completion and the gate-audit pass, unconditionally — teeing one artifact per
  condition (`_refinery/.war/endstate-<phaseId>-<n>.log`), each stamped with the tip SHA it ran at.
  Auditors stay read-only ([ADR-0002](0002-scope-by-agent-type.md)): seats read the artifacts, never
  run commands.
- **Attestation is a positive channel.** Every gate-audit-family seat returns one
  `endStateAttestations` row per claimed condition — the condition verbatim, status
  `met` | `unmet` | `unverified`, and the evidence the seat actually read: a `check:`-tagged
  condition from its teed artifact, a `gate:`-tagged condition from the gate evidence as actually
  captured, a judged (untagged) condition from named observables at the confirmed tip.
- **Silence is `unverified`, never `met`.** The handoff End-state status set carries `unverified`: a
  condition no seat attests — or whose artifact is missing, unreadable, or stale (its stamped tip
  SHA mismatching the confirmed tip) — lands `unverified`. Whole-pass absence stays all-`deferred`,
  and findings stay defect-only (attestation rides the rows, never a finding).
- **The vacuous-phase carve-out to all-`deferred`.** A phase that DECLARED tasks but landed zero is
  vacuous: the tip carries no work from the phase, so a `check:` executed at that unchanged tip proves
  nothing about work never done. On such a phase every claimed condition lands **`unverified`** with
  the zero-tasks-ran note, not `deferred` — clamped ahead of both derivation channels, so an
  end-state-only seat's `met` attestation on a vacuous tip can never land green. Everywhere else a
  non-vacuous phase whose gate-audit did not run is still all-`deferred`. Two shapes are deliberately
  NOT vacuous — a ratified zero-task claims-bearing launch (no tasks declared), and a fully pre-merged
  recovery phase (the barrier-recovered `preMerged` ids count as landed).

Decision 6's severity mapping holds — a provably unmet condition is HARD and holds the land — and its
`/red-team` `intent-vs-plan` lens is unaffected. The defect-only findings channel keeps its three cases,
including the SOFT cannot-verify note — attestation and findings are two channels, and the seat records
both. Ratified by
[the precision-chain & loop-breaker plan](../plans/2026-08-05-precision-chain-and-loop-breaker.md)
(D2/D8, Tasks 1.2/3.1/3.2; red-team F5/F7, operator-ratified 2026-08-05).

### The latitude-clause reading

Decision 3 makes the plan slice the floor and the intent the ceiling. Without an explicit shape for the
ceiling, every mechanism a plan slice named read as pinned, so a forced mechanism substitution — the
named idiom cannot work as specced while an equivalent one can — routed as a deviation to adjudicate or
a follow-up issue even when the operator never cared which idiom won. The latitude-clause reading (#1431):

- **Authored intent may enumerate implementer's-choice mechanisms.** The intent block's optional
  `Mechanism latitude:` sub-bullet names the mechanisms that are reference realizations, and its
  paired `Binding guardrails:` sub-bullet names the bounds that stay blocking. The clause is
  authored intent — operator-confirmed per Decision 2, or AI-declared under
  [ADR-0014](0014-ai-commanders-intent.md)'s `--afk` exception, never Lead-invented — offered by
  the authoring surfaces (the merged-plan template, the interview beat, the war-machine drafter
  duty).
- **The guardrails list is the blocking floor.** Both runtime seats read a threaded intent carrying
  an explicit `Mechanism latitude:` clause as licensing in-band mechanism substitution: the worker
  treats a substitution that satisfies the binding guardrails and the End states as in-band work —
  noted in its result, never a follow-up issue; the auditor reads "contradicts the slice" against
  the binding guardrails, not against every pinned mechanism literal in the slice — a substitution
  inside the enumerated latitude that holds the guardrails and End states is APPROVE, never a
  plan-faithfulness finding, while one that breaches a guardrail or an End state blocks exactly as
  before. Both standing cards and their dispatched twins carry the arm under the same
  both-surfaces duty as Decision 3.
- **The clause never waives a check, gate, or backstop**
  ([ADR-0017](0017-packaging-floor-docker-gate-ratified-backstops.md)). End states pin outcomes and
  each stays checkable as written; a clause-less intent produces the same adjudication outcome as
  before, and an intent-absent run still dispatches byte-identical worker prompts.

### Ace bisection on regression, source-derivable absorb eligibility, and the roundLimit default

The realized-absorb-rate campaign (#1547 items 1–4) shapes how this routing plays out at the per-task
ace path and on the auditor's eligibility home:

- **Bisection on regression.** An ace batch that regresses the re-audit does not discard
  wholesale: the engine's bounded `aceBisect` ladder (`workflow-template.js`) excises named
  culprits first and re-applies the remainder as ONE subset, reserving blind halving for ambiguous
  attribution — applied serially at the tip, depth ≤ 2, same-file findings never split across
  subsets. Only a subset that failed its own re-audit demotes to `follow-up`, every demotion logged
  per subset; a spent absorb budget sends the still-queued subsets to the sweep as absorbs (the
  absorb budget below). The ace path still never turns a mergeable task into a hold or escalation,
  and Critical/Major blocking is untouched.
- **Source-derivable absorb eligibility (lens calibration).** The `disposition:'absorb'` eligibility
  block clarifies: a doc fact deterministically re-derivable from a machine-readable in-repo source is
  **mechanical regardless of value count**, and "single-file" reads on the fix's **write footprint**
  (the doc being corrected), not the source it reads from — only the accompanying policy question
  (mirror the value vs point at the source) routes as an issue. The block's normative home is
  [`skills/war/references/disposition-eligibility.md`](../../skills/war/references/disposition-eligibility.md)
  (moved byte-identically off the standing auditor card by the 0.20.0 ADR-0042 eviction);
  `agents/war-auditor.md` retains only the trigger pointer into that file. This is a calibration of the
  auditor's judgment only; the mirrored DISPOSITION RULE sentences and `auditPrompt()` are unchanged by
  it.
- **The roundLimit default is 6.** `DEFAULTS.run.roundLimit` in `war-config.mjs` is 6, with
  `workflow-template.js`'s fallback literal drift-guarded to it (operator-ratified). The ace ladder runs
  on its own absorb budget (below), never on the fix-round slots.

### The `ask` disposition — park the finding, rule it by a note or at the Checkpoint

The ask-disposition plan (#1550; `docs/plans/2026-08-25-ask-disposition.md`) gives decision-shaped
Minor/Nit findings a lawful channel — a policy question filed as a `follow-up` issue is a decision made
by whoever closes the backlog, not by the operator while the context is live:

- **A fourth disposition member: `ask` — Minor/Nit-only, in plain sight.** The disposition set is
  `absorb` · `follow-up` · `note` · `ask`. An `ask` carries a mandatory question + fork (the
  decision needed and its two branches) and delivers a decision-shaped Minor/Nit finding to the
  operator with its fork intact. The Minor/Nit-only scope holds **by construction**:
  `dispositionOf` is reachable only through the severity filter — Critical/Major findings route
  via `blockingOf` and never carry a disposition. One exception is a hot spot, which can ask at each
  severity (the hot spot route below). `demote()` refuses an ask loudly and
  unconditionally: log() + re-route onto the `asks[]` record — never into `minorsFiled`/`notes`,
  never a throw (a throw would destroy the parked records the refusal exists to protect).
- **Never filed unruled.** Unruled asks park in the artifact — the top-level return's `asks[]`
  beside `minorsFiled`, plus a lossy ninth handoff key — and are excluded from in-phase
  consolidation and issue filing. The operator rules an ask through a signed note while the phase
  runs, or at the ONE Checkpoint strike-list gate. A note rules it *fix*, *file* or *drop*, and the
  ask stays in `asks[]` with its `ruling`. The gate rules every ask that is still open in a single
  pass, behind an **absolute advance floor** — the DAG never advances over
  an unruled ask. The floor binds interactively; under `--afk` a standing-adjudication match
  resolves by citation, a no-match demotes to follow-up with the question preserved (visibly not
  loss-free), and a suppression row is minted only from an operator ruling, provenance-marked.
  A ruled ask executes in-run (the re-entry section below); one that cannot execute files
  Lead-side with filing parity (Evidence-artifacts duty + dedup against engine-filed rows).
- **The adjudication producer set widens two → three.** Checkpoint ask rulings join the red-team
  report's `## Adjudications` block and the Lead's own scope rulings as `args.adjudications` rows
  (the three producers above).
- **Channel 2 — the blocking-class round-grinding valve — is enacted in Decision 4 (#1664).** The
  premise that framed the `roundLimit` 3→6 flip as a stuck-decision valve was falsified in mechanical
  form: `escalate` already exits the fix loop at round 1, and the rounds that grind are
  `request_changes` rounds by construction. Decision 4's two-sided boundary is the valve: a
  decision-forked blocker escalates with an `escalate_reason` naming the missing decision, and a
  mechanical blocker whose fix survives takes a bounded fix round, so the `roundLimit`=6 ceiling bounds
  only fixable rounds.

### N:1 clustered filing and dedup-as-corroboration-comment

Decision 4's `follow-up` disposition becomes issue-tracked in the N:1 filing shape (issue #1577;
ratified by the engine-reliability-and-filing-fidelity plan, Phase 5 Task 4):

- **Engine-side consolidation precedes filing.** Before the filing dispatch sees anything, the
  engine collapses `follow-up` rows keyed on same file + line within a bounded window
  (`FOLLOWUP_LINE_WINDOW` in `workflow-template.js`; normalized-title fallback when line is
  absent) and a distinct raising seat — two rows from one seat never collapse (a collapse is
  cross-seat corroboration): merged-away rows survive on the surviving row with their title,
  rationale, and seat+task corroboration (`seats[]` plus a `merged[]` sub-list), and the
  consolidation is logged (N rows → M candidates).
- **Dedup is a corroboration comment, never a duplicate issue.** The filing dispatch lists open
  `war-followup` issues once; a candidate row matching an open issue (exact title, or same file +
  same root cause) posts this batch's finding as a **corroboration comment** on the existing
  issue — carrying the same evidence lines a filed body would — and reuses that issue number for
  the row. No new issue is created on the dedup arm.
- **Filing is one issue per cluster.** Remaining candidate rows are clustered by file + root
  cause, and ONE `war-followup` issue is filed per cluster: title from the cluster's lead row;
  body carrying, per member row, the why-not-absorbable reason, the task id, its seats as
  corroboration, each merged-away finding's title and rationale when the row carries merged
  corroborations, and the `## Evidence artifacts` section (values copied verbatim; `unrecorded`
  stays `unrecorded`). Members share one issue number.

The filing shape changes the recorded issue *cardinality* (N findings : 1 issue) and gives the dedup arm
its comment channel; it does not change who owns a finding or how it routes. The Consequences bullet
"Issues become affirmative acts" holds a fortiori: clustering and dedup further suppress issue-litter
without dropping any finding's record. Ruled-ask Lead-side filing keeps parity with this shape per
`skills/war/references/file-followups.md`.

### Budget-bounded ace re-entry, the disposition widenings, absorb-by-citation, and in-run ruled-ask execution

The in-run-finding-resolution plan (`docs/plans/2026-08-27-in-run-finding-resolution.md`) widens the
in-run vehicles this routing can reach. The measured pathology was issue litter: a mechanical,
fully-specified finding *born at a re-audit* had no in-run vehicle at all, so it demoted to `follow-up`
and outlived the run as a filed issue. The operator's ruling is the standing one: **fix what is broken
when it is identified.**

- **Budget-bounded re-entry — the ladder re-opens for fresh absorbs.** A fresh
  `absorb`-dispositioned finding born at a wave-side re-audit (a plain approve-branch re-audit, a
  bisection subset's re-audit, or a re-entry batch's own re-audit) dispatches **another ace-style batch
  on the same machinery** — same eligibility, the same `Ace-Subset` trailer discipline carrying the
  existing round index, the same tip-preflight idempotency, the same forward-revert posture. It is
  **not a new round type and not a new status member** (canonical: `aceReentry` in
  `skills/war/assets/workflow-template.js`). Shape ratified by the operator on issue #1731's
  comments, superseding that issue body's one-echo sketch. Re-entry dispatches only while the absorb
  budget holds (`absorbRounds < run.absorbRounds`, below); a forward-reverted finding demotes and never
  re-enters (the oscillation bound).
- **A fourth re-audit source never re-enters.** ADR 0049's merge-slot pin-transfer **mismatch**
  re-audit takes a different route: its absorb-eligible findings route straight to the phase-close
  sweep via `routeReauditMinors`' `noReentry` opt, unconditional on budget headroom (the merge slot sits
  inside the integration lock, and a re-entry there would re-open the ladder the wave side already
  closed). The absorb budget therefore bounds the three wave-side sources only. The living-doc homes
  (`skills/war/SKILL.md`'s `--ace` bullet, GLOSSARY.md's **Re-entry** row, `design.md` §18, and
  `schemas.md`'s `aced` comment) carry the scoped wording.
- **The fallback ladder, in order.** Re-enter while the absorb budget holds ⇒ a spent budget routes the
  finding `phaseClose: true` (the phase-close sweep is its vehicle) ⇒ sweep-discard demotes to
  `follow-up`. Every demotion is logged; nothing is silent. This is the terminal-disposition ladder
  Decision 4 records, with a rung added at the top — not a new ladder.
- **The disposition widenings** (dispatched `auditPrompt` DISPOSITION block **and** the standing home
  `skills/war/references/disposition-eligibility.md`, in lock-step): (1) a mechanical, fully-specified
  finding **born at a re-audit** defaults to `absorb` — it re-enters while budget remains and takes
  `phaseClose: true` when the fix wants the integrated tip; `follow-up` stays correct for unspecified,
  decision-shaped, or sweep-excluded (release-slot / cross-task) findings. (2) a fully-specified
  **new-test (or test-harness) addition in a task-owned test file** is a legitimate absorb — "needs a
  new test" is not by itself a why-not-absorbable reason. The never-delete-or-weaken-tests law is
  untouched: this widening is *adding only*. (3) a finding whose fix is fully specified but entails a
  behavior change with a **nameable trade-off** routes `ask` (the trade-off IS the fork), not
  `follow-up`.
- **Absorb-by-citation — a parked ask whose ruling is a quoted standing row.** **Under `--afk`**, a
  parked `ask` matching a threaded standing operator-ratified adjudication row may resolve to an
  **actionable absorb**, executed through the re-entry vehicle. **Match strictness:** the row must cover the
  finding's **NAMED trade-off**, never merely its topic; ambiguity is NO-match and demotes — the
  demotion is the consequence of the rule, never a substitute for it. **Soundness duty:** the
  re-audit panel is explicitly charged with verifying that the cited row covers the trade-off; an
  unsound citation is a **blocking** finding — the batch forward-reverts and the finding demotes
  **naming the mismatch**. **Record:** the durable record (the ace commit message and the `aced`
  row) carries the **row-id plus a one-line match rationale** — presence is the floor, format is
  latitude. Row-to-trade-off matching is panel judgment charged in the prompt, never engine-side
  semantic matching: the engine matches the parked record by content key, records the citation,
  and routes. `--afk` still **never mints** a standing adjudication row; interactively the
  ask stays parked and surfaces at the Checkpoint with a prefilled recommended ruling.
- **Citation telemetry.** Citation-resolutions ride `/war-review` — which standing rows fire and how
  often. Counting is free (the `aced` record already carries the citation), and an over-broad row
  firing constantly is the measured signal to narrow it.
- **A ruled ask executes in-run; filing is filing-on-non-execution.** An interactively-ruled ask whose
  fix is fully specified **executes in this run** — injected into the next phase's decompose as a small
  first-class task carrying the ruling, or, in the final phase, run as one bounded polish-style post-land
  dispatch. An issue is filed **only** on cannot-execute (no vehicle, cross-task, budget) or
  execution-failure (regression ⇒ revert), with the ruling recorded in the filed issue either way —
  never silently, never as default litter — and with the filing parity above. Ruled-ask adjudication
  rows are written in standing-row format, so today's interactive ruling becomes tomorrow's `--afk`
  citation source.

The Consequences bullet "Issues become affirmative acts" holds a fortiori — every widening here moves
work *out* of the issue backlog and into the run that found it.

### The absorb budget

The in-band-absorb-default plan (`docs/plans/2026-09-03-in-band-absorb-default.md`, Phase 2 — D5, PIN-7)
gives the ace ladder its own round budget:

- **The absorb budget is the SOLE bound.** The knob `run.absorbRounds` (integer ≥ 1, default 6,
  validated exactly like `run.roundLimit`; `war-config.mjs`) bounds a per-task counter
  `r.task.absorbRounds`. All three ace gates — the `aceBisect` subset stop, the `aceReentry` stop,
  and the batch ace's gate — read `absorbRounds < run.absorbRounds`. No `fixRounds` arithmetic
  remains on the ace side.
- **Charge sites.** The counter is charged once per ace-side COMMIT — the batch ace, a re-entry
  batch, a bisection subset commit, and (Phase 5) the terminal pass. Reverts, re-audit panels, and
  fix rounds never charge it. `fixRounds` counts blocking fix rounds and floor retries only; no
  ace-side commit charges it.
- **The trailer and the relaunch seed.** Every ace-side commit carries `Ace-Charge: <task>:<n>`
  (n = the counter after the charge; reverts carry none). The phase-start git-topology barrier
  returns `absorbCharges: { <task>: n }`, the HIGHEST trailer index on the task branch, and the
  engine seeds `r.task.absorbRounds` from it. A running task that the Lead override and the
  barrier map both leave unseeded is read once more by one `charge-probe` dispatch (D40, #2676),
  and only a task still unseeded seeds 0 with a loud log naming the map keys and the shape of
  each return that carried no map. A barrier map with one entry per running task dispatches no probe.
  Never a hold.
- **Exhaustion routes to the sweep, never to `follow-up`.** At all three gates a spent budget
  routes the finding `phaseClose: true` to the phase-close sweep with a log naming the counter;
  the still-queued (never re-audited) bisection subsets ride there too, staying absorbs. Only a
  subset that failed its own re-audit demotes. The batch ace's exhaustion arm splits: spent budget
  with no open blockers ⇒ the sweep; open Critical/Major blockers ⇒ the aceable rows hold on the
  task for the next approve, and a task that ends escalated, audit-blocked, or never merged demotes
  its held rows.
- **Living-doc homes.** `skills/war/SKILL.md`'s `--ace` bullet, GLOSSARY.md's **Ace bisection**,
  **Re-entry**, and **Absorb budget** rows, `design.md` §18, `disposition-eligibility.md` widening 1,
  and `schemas.md`'s `aced` rows carry the arithmetic and are guard-bound, this ADR included.

### The in-diff `absorb` default and the barrier list

The in-band-absorb-default plan (`docs/plans/2026-09-03-in-band-absorb-default.md`, Phase 3 — D1, D2,
PIN-1, PIN-2) sets the default for the fully specified case:

- **The in-diff default is `absorb`.** A `Minor`/`Nit` with a non-empty `suggested_fix` whose
  file is in the task diff defaults to `absorb`; one whose file is outside the task diff defaults
  to `absorb` + `phaseClose:true` (the phase-close sweep, under the exclusion set). The seat reads
  the diff and sets that disposition itself (the standing card and the dispatched DISPOSITION RULE
  carry the sentence, byte-mirrored), and the git-derived diff probe makes the engine apply the same
  default deterministically when a disposition is omitted. `ask` is never a default.
- **The barrier list.** On such a finding `follow-up` is legal only with a barrier cited in the
  structured `barrier` field of the finding (AUDIT_VERDICT, optional enum), never as prose. The
  list is exactly `BARRIER_TOKENS`, canonical in `skills/war/assets/land-decision.mjs` and
  hand-mirrored in `workflow-template.js` with a mirror-registry row: `barrier:release-slot`, `barrier:underspecified`, `barrier:rationale-comment` (three follow-up barriers) and
  `barrier:trade-off` (an `ask` route — the trade-off is the fork). A scope argument is never a
  barrier; the why-not-absorbable prose stays free text beside the tag. Body:
  `skills/war/references/disposition-eligibility.md` § Barrier list.
- **Living-doc homes.** `CLAUDE.md`'s Known-traps bullet, GLOSSARY.md's **Disposition** and
  **Barrier list** rows, `skills/war/SKILL.md`'s Audits bullet, `design.md` §18,
  `gastown-design-params.md`, `schemas.md`'s AuditVerdict row, `agents/war-auditor.md`, the
  dispatched rule, and this ADR's Decision 4 carry the default; the retired `absorb`-is-never-a-default
  wordings are guard-bound absent there (`old-default-absent`).

### Ace-off routing to the sweep and the demote-reason prefix

The in-band-absorb-default plan (`docs/plans/2026-09-03-in-band-absorb-default.md`, Phase 4 — D13, D14,
PIN-15, PIN-16) sets two rules on the terminal-disposition ladder:

- **Ace-off routing goes to the sweep.** `run.ace` gates the per-task ace ladder only (batch ace,
  re-entry, bisection); the phase-close sweep and the terminal pass run regardless. With `run.ace`
  off, a defaulted `absorb` (in-diff or out-of-diff, seat-set or floor-rerouted) routes
  `phaseClose:true` to the phase-close sweep under the exclusion set and never demotes on the
  ace-off path. The two "absorb requires --ace" demote arms in `workflow-template.js` are retired.
  Every preset resolves `run.ace === true`; a user config may still set it false.
- **Every engine `follow-up` demotion carries a `DEMOTE_REASONS` prefix.** The closed prefix enum
  is canonical in `skills/war/assets/land-decision.mjs` and hand-mirrored in
  `workflow-template.js` with a mirror-registry row and an `F07` registration. The members:
  `demote:absorb-regressed`, `demote:absorb-blocked`, `demote:fileless`, `demote:task-unapproved`,
  `demote:sweep-skipped`, `demote:sweep-discarded`, `demote:terminal-pass`, `demote:exclusion-set`,
  `demote:release-slot`, `demote:floor-skipped`, `demote:ask-unruled-afk`, `demote:unclassified`,
  `demote:land-gate`, `demote:hotspot-limit`.
  `demote()` validates every `follow-up` reason against the enum at runtime; on a miss it prepends
  `demote:unclassified` (itself a member) and logs the site loudly, never a throw. A failed
  attempt (an untouched file, a non-moved tip after a polish, subset or re-entry dispatch, a red
  gate at the ace tip, a regressed multi-commit range, #2485 D2/D4) stops filing and routes the
  row to the sweep as an absorb; a fix that broke something still files with
  `demote:absorb-regressed`. Each engine-filed issue body carries the prefix on its first
  `Demote-Reason:` line; the Checkpoint's `--afk` no-match ask lane files Lead-side with
  `demote:ask-unruled-afk`.
- **Living-doc homes.** GLOSSARY.md's **Demote reason prefix** row, `skills/war/SKILL.md`'s `--ace`
  bullet (the Residual rule), `schemas.md`'s `barrier` provenance row, and `file-followups.md` carry
  these facts; the retired every-absorb-demotes Residual-rule wording is guard-bound absent on
  `skills/war/SKILL.md` and on this ADR's Decision text (`ace-off-route`).

### The hot spot route

The steering plan (`docs/plans/2026-12-30-steer-a-running-phase.md`, D7, D8, D19, D20, PIN-7, PIN-8) gives
the `performance` seat a finding with a `hotspot` field: a slow place of the flame graph and the gain of a
concrete fix.

- **The engine sets the severity.** It comes from the expected gain, through the constants
  `HOTSPOT_MAJOR_GAIN` and `HOTSPOT_MINOR_GAIN` in `workflow-template.js`, and not from the word of the seat.
  A smaller gain, or no fix, is no finding. Only the first audit round of a task takes a new hot spot. The
  engine knows a repeated one by its `frame`.
- **A trade-off is an ask at each severity.** If the fix adds a cache, new state or a new order, the engine
  parks the hot spot before it collects the blockers. So a Major ask blocks nothing and gets no fix round. In
  an `--afk` run the engine clears the ask and routes the hot spot by severity. `steer.mjs` mirrors this
  rule, so that the watcher shows the question.
- **A hot spot never holds a phase.** A Major one gets at most `HOTSPOT_FIX_ROUNDS` fix rounds. Then, or when
  the fix worker returns blocked or the round limit is spent, `fileHotspot` files it with the demote reason
  for the hot spot limit, and the task merges. A slowdown that the task adds is a normal finding and can hold.
- **A fix needs a measured gain.** The fix worker returns the run times in `gains`. Without a gain the engine
  records a note, and the hot spot gets no second round. ADR 0049 has the panel for such a fix.

### A note that names a fix reroutes to absorb; gate-audit-family rows route like any seat's

The in-band-absorb-default plan (`docs/plans/2026-09-03-in-band-absorb-default.md`, Phase 4 — D4, D15,
PIN-17) bounds Decision 4's `note` clause on two points (#2056):

- **A note that names a fix reroutes to absorb.** The intake floor (`intakeFloor` in
  `skills/war/assets/workflow-template.js`) turns an in-diff `note` carrying a `suggested_fix` into
  `absorb`, and the gate-audit floor pass does the same over `phase_diff_files`. A rerouted note then
  walks the absorb ladder like any absorb, so its terminal rungs can file: `demote:absorb-regressed`
  at an ace re-audit regression, `demote:sweep-discarded` at a discarded sweep on the final phase,
  or on ANY phase when the polish panel approved the branch and its merge never landed (the
  approve trail, #2087). A `note` is therefore never an issue *as a note* — a note the floor
  rerouted is an absorb from that point on, and every such reroute is logged.
- **Gate-audit-family rows route like any seat's.** The per-task `execution-evidence`,
  integrated-tip, and end-state seats' Minor/Nit findings route by disposition exactly as a wave
  seat's do: a fully specified one goes `absorb` + `phaseClose:true` into the phase-close queue,
  stamped with its seat label; `follow-up` needs a `barrier` tag; `ask` parks. There is no
  `auditLog`-only sink.
- **Living-doc homes.** GLOSSARY.md's **Disposition** and **Terminal pass** rows, `schemas.md`'s
  disposition bullet, and `references/disposition-eligibility.md` carry these facts.

## Considered options

- **A standalone `/commanders-intent` skill (deferred).** The artifact is three blocks of plan prose;
  authorship, storage, and consumption are covered by a template section + an interview beat + two gate
  reads. A dedicated PME-style interview skill remains cheap to add later if the beat proves too thin.
- **Verbatim-only operator authorship (rejected — operator decision).** Correct for combat accountability;
  needless friction here. Approval-as-gate keeps the accountability property that matters (the operator has
  read and owns the intent) without demanding their keystrokes.
- **Severity-only routing, status quo (rejected).** Severity says how bad, not who owns it next; it
  structurally cannot express "fix this now, in-phase" or "record, don't file," which is why 9 observations
  became 9 issues.
- **Dropping the orchestrator's ace backstop entirely, auditor-consent-only (rejected).** One hallucinated
  `absorb` on `plugin.json` could ace a version slot; a deterministic string check the sandbox CAN do stays
  on the two files where filename = proof.
- **Lead-synthesized intent when the section is missing (rejected).** The Lead inventing purpose inverts the
  command relationship; degradation to literal behavior is fail-conservative.
- **Bound the ace ladder by the fix-round budget (retired).** Re-entry and bisection subsets once shared
  `fixRounds` with blocking fix rounds and the merge-floor retry loop, so the ace side starved recovery
  and the merge floor at once. The absorb budget gives the ace ladder its own counter.
- **`absorb` is never a default (retired).** It filed every fully specified Minor/Nit as an issue the
  run could have fixed; the in-diff default replaced it.

## Consequences

- **Intent quality is load-bearing.** A vague Purpose or uncheckable End state makes every downstream gate
  mushier. Mitigations: the checkability rule at authoring, the red-team lens before any run, Method bounds
  on latitude, and null-intent degrading to current behavior.
- **Issues become affirmative acts.** A `war-followup` issue exists only because an auditor argued it
  should; nit-litter dies by default-routing, while genuine debt (the CLI-wrapper class) still files.
- **Auditor scope creep risk shifts to the worker.** The latitude rule could license over-building;
  bounded by Method constraints, the audit's correctness lenses (extra work is still judged), and
  plan-slice drift surfacing as notes.
- **One release of dual-reading:** `autoFixable:true` honored as `disposition:'absorb'`, then retired.
- Both standing (.md) and dispatched (template) auditor surfaces change **in the same commit** — the known
  coverage-split trap (memory `standing-instruction-vs-dispatched-prompt-coverage-split`).

## References

- Design spec: [`docs/specs/2026-07-02-war-clean-handoff-design.md`](../specs/2026-07-02-war-clean-handoff-design.md)
  §3 (design tree), §4.1–4.3, §4.6–4.7, §10 criteria 1–3, 7–11.
- [ADR-0012 — Intra-phase visibility and the phase-close sweep](0012-intra-phase-visibility-and-phase-close-sweep.md)
  — the mechanism that consumes `phaseClose`-routed absorb findings.
- MCDP 1 *Warfighting* / MCWP 5-1 *Marine Corps Planning Process* — purpose-method-end-state framing
  (operator-supplied, 2026-07-01 design review).
- Reference run: epics #416/#417, follow-up litter #422 — the 9-finding replay yardstick (spec §10.12).

## Decision log

- 2026-07-02 · the two-homes ruling: the interview beat lives in both /war-strategy homes · clean-handoff review · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 6aa692bc
- 2026-07-10 · Addendum: the deliberately-unwired marker is an audit-lens finding-class exemption · engine-hardening spec §7 (ADR 0034) · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ cb07f484
- 2026-07-22 · Addendum: a second adjudication producer, and an adjudication-match confirmation-note rule · audit-adjudication-threading spec · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 06cb6980
- 2026-08-05 · artifact-first End-state verification and the `unverified` status · precision-chain plan D2/D8 · failed because: a judgment pass read a condition no seat attested as `met` by silence · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 981b3ba6
- 2026-08-17 · the latitude-clause reading · #1431 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 7d4c6727
- 2026-08-20 · ace bisection on regression, source-derivable absorb eligibility, and the roundLimit 3→6 flip · #1547 items 1–4 · failed because: the old default of 3 starved recovery once the bisection ladder drew on the same budget · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 44bbe6e1
- 2026-08-25 · Qualification: the vacuous-phase carve-out to all-`deferred` · vacuous-phase clamp · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 7c1b028b
- 2026-08-25 · Correction: the absorb-eligibility block's home is `disposition-eligibility.md` · 0.20.0 ADR-0042 eviction · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 7c1b028b
- 2026-08-25 · the `ask` disposition — park the finding, rule at the Checkpoint · #1550 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 10df1eef
- 2026-08-26 · N:1 clustered filing and dedup-as-corroboration-comment · #1577 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 40bb45d3
- 2026-08-27 · budget-bounded ace re-entry, three disposition widenings, absorb-by-citation, and in-run ruled-ask execution · #1731 · failed because: a fully-specified finding born at a re-audit had no in-run vehicle and outlived the run as a filed issue · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 46349f50
- 2026-08-31 · a fourth re-audit source that never re-enters · ADR 0049 pin-transfer mismatch re-audit · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 3b919f0f
- 2026-09-03 · the absorb budget supersedes the floor-retry reserve · plan 2026-09-03-in-band-absorb-default D5, PIN-7 · failed because: the `roundLimit − 2` reserve shared fix-round slots between the ace ladder and the merge-floor retry loop · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 57582943
- 2026-09-04 · the in-diff `absorb` default and the barrier list · plan 2026-09-03-in-band-absorb-default D1, D2 · failed because: with `absorb` never a default, every fully specified Minor/Nit filed as an issue · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 3a657bb9
- 2026-09-04 · ace-off routing to the sweep and the demote-reason prefix · plan 2026-09-03-in-band-absorb-default D13, D14 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 49afcb1d
- 2026-09-04 · a note that names a fix reroutes to absorb; gate-audit-family rows route like any seat's · #2056 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ d4d39ee1
- 2026-09-08 · Decision 4 edited in place under the 2026-09-06 living-ADR ruling (no dated amendment): the blocking boundary is two-sided — on a split the one rebuttal round runs first, a blocking finding that survives it with a `suggested_fix` dispatches a fix round plus a full-roster re-audit instead of escalating (#1989), a fix-less decision-forked survivor escalates with `escalate_reason` read into `escalated[]` while a mechanical blocking finding with budget never escalates (#1664), and a seat conflict on one locus parks an operator `ask` (#1914) · plan `docs/plans/2026-09-06-engine-and-audit-verdict-integrity.md` D17/D18/D19, Phase 11 Task 11.2 · the amendments' "pre-existing body text above byte-unchanged" closings hold as of their own dates.
- 2026-09-08 · Decision 5 edited in place under the 2026-09-06 living-ADR ruling (no dated amendment): release-slot eligibility is by literal, not by file — only the `RELEASE_SLOT_FILES` basenames (`plugin.json`/`marketplace.json`) refuse by filename, a `README.md`/`CHANGELOG.md` absorb that moves no version literal, CHANGELOG head heading or README `## Status` version token rides the per-task ace, a fix that moves one is a release change and never a Minor, and `version-slots.test.mjs` in the merge gate is the guard (no engine literal detector; #2000) · plan `docs/plans/2026-09-06-engine-and-audit-verdict-integrity.md` D20, Phase 12 Task 12.2 · the amendments' "pre-existing body text above byte-unchanged" closings hold as of their own dates.

- 2026-09-09 · Decision 4 amended under the explicit PR #2297 operator ruling: all survivors must be fixable; any fix-less/unchanged/finding-less blocking seat holds; mandate questions preserve evidence while held and require a ruling plus re-audit before approval. This supersedes the 2026-09-08 conflict exception (#2279/#2280).
- 2026-10-30 · Amendment: the ace path never holds an approved task because an ace worker committed after approval, and a blocked ace result is read from git, not taken as "no commit". Two residuals are the only exceptions to never-hold: a tip that does not descend from the pre-dispatch tip holds at the merge slot with the note "branch tip carries content committed after approval", and a revert-bearing pin-transfer probe that itself dies reads `env-died`. No `HARD_ESCALATION_REASONS` or `KNOWN_LAND_DECISIONS` member changes · plan `docs/plans/2026-10-28-blocked-ace-and-merge-provenance.md` D2 to D5, Task 5.2 · [ADR 0054](0054-merge-commit-provenance-and-the-blocked-ace-tip-probe.md).
- 2026-11-05 · Amendment: a third merge-slot exception to never-hold. A pin-transfer probe that finds uncommitted tracked edits in the task worktree returns `error` with `detail: "dirty task worktree: <paths>"` before any forward-revert or rebase, and the engine holds the task with reason `escalate` and the note `task worktree dirty at pin-transfer: <detail>` (auditLog `pin-transfer:dirty-worktree`), because a merge-task there would refuse its rebase or gate content that never merges, and the shared stash is never a workaround. A per-task merge-task that meets the same dirt holds the same way, with no Git reconciliation, and a polish or terminal sweep merge takes its fail-open discard (operator ruling 2026-11-05) · issue #2617.
- 2026-11-05 · Amendment: a fix-applying dispatch (fix round, floor retry, ace subset, ace re-entry, ace polish, phase-close sweep, terminal pass) runs only the tests it touched and any `Done when:` command, then commits. The engine's own gate at the new tip is the only full gate, and a red there fails the attempt. `FIX_GATE_RULE` in `workflow-template.js` carries the rule, and `agents/war-worker.md` carries it verbatim (operator ruling 2026-11-05) · issue #2617.
- 2026-11-05 · the glossary moved to GLOSSARY.md · #2636 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ b31d2203
- 2026-11-06 · Amendment: `demote:land-gate` joins `DEMOTE_REASONS` as its thirteenth member, edited in place into the 2026-09-04 Phase 4 amendment's member list. A `baseline` red first found at the final phase's land gate, after the late-fix pass, now files through `demote()` with the reason `demote:land-gate — found at the land gate after the late-fix pass`. The row is `engineFiled`, so the filed issue's first line reads `Demote-Reason: demote:land-gate`, not `seat-filed (barrier: none)`. A non-final phase still carries the row. No `HARD_ESCALATION_REASONS` or `KNOWN_LAND_DECISIONS` member changes (operator ruling 2026-11-06) · issue #2630.
- 2026-11-09 · Amendment: the relaunch seed has a third source. This supersedes the currency of the 2026-09-03 amendment's "0 with a loud log on error or absence". A task that the Lead map and the barrier map both leave unseeded is read once more by one `charge-probe` dispatch (schema `CHARGE_PROBE`). If it is still unseeded, `absorbRounds` is 0, and a loud log names the task, the keys each map carried and the shape of each return that carried no map. A barrier map with one entry per running task dispatches no probe. Never a hold. No `HARD_ESCALATION_REASONS` or `KNOWN_LAND_DECISIONS` member changes · plan `docs/plans/2026-11-08-engine-findings-ace-and-late-fix.md` D12/D40, Task 3.1 · issue #2676.
- 2026-11-10 · Amendment: single-layer choice (#2633, D6, PIN-6): `FIX_GATE_RULE` in `workflow-template.js` is the one copy of the rule; `agents/war-worker.md` step 4 carries only the trigger sentence "skip the full gate and follow the gate rule your prompt states", pinned by `prompt truth (D6, #2617)`.
- 2026-11-11 · adopted under the living-ADR law: every dated section folds into the body as current law, and Channel 2 reads as enacted in Decision 4 · #1850 (ADR 0063), #2269 · failed because: the deferral to #1664 stayed in the text after Decision 4 enacted the two-sided boundary · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 10df1eef
- 2026-11-11 · the relaunch-seed twin phrase reads `carried no map`, matching `schemas.md` · #2801 · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 06660104
- 2026-11-12 · Decision 4 states the seat-conflict posture in place: a seat conflict with no fix parks its ask and holds the phase on purpose, and a fixable blocker takes a fix round first · #2557
- 2026-11-12 · the `DEMOTE_REASONS` failed-attempt list matches GLOSSARY.md's **Demote reason prefix** entry: a dead ace worker leaves it, and a non-moved tip and a regressed multi-commit range join it · #2485 D2/D4 (plan 2026-11-08-doc-truth-drift-and-adr-hygiene D42) · failed because: a dead ace worker with a moved tip is re-audited, so it is no longer a failed attempt · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 49afcb1d
- 2026-12-31 · the operator can rule an ask through a note while the phase runs, beside the Checkpoint gate · #2967 (plan 2026-12-30-steer-a-running-phase, Task 2.1) · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 10df1eef
- 2027-01-01 · the hot spot route joins the body: severity by gain, an ask at each severity, a limit on fix rounds and a measured gain. `demote:hotspot-limit` joins `DEMOTE_REASONS`, and the member list loses its count word · #2974 (plan 2026-12-30-steer-a-running-phase, Task 5.1) · retired: docs/adr/0013-commanders-intent-and-disposition-routing.md @ 9f77e207
