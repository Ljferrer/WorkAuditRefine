# Disposition eligibility — the auditor's absorb / ask routing calls

Verbatim eviction from `agents/war-auditor.md` (ask-disposition Task 1.1, ADR 0042; the
absorb-disposition and Source-derivable eligibility blockquotes below were byte-identical to their
pre-eviction card text **at eviction time**; the Release-slot-eligibility blockquote beside them
is NEW prose (D20, 2026-09-08; its README/CHANGELOG twin-move sentence joined it 2026-11-12, #2660),
never an eviction — the `> ` blockquote form kept intact). The
card keeps the DISPOSITION RULE sentence (the byte-mirror of the dispatched prompt) plus one
fixed-shape trigger pointer to this file.
Positional words inside the moved blocks refer to their original card position — they sat in the
card's Verdict section, directly under the Cost-claim rule bullet. The Ask eligibility and Barrier
list sections below are NEW prose (the ask-disposition and in-band-absorb-default channels), not
evictions.

## Absorb eligibility (evicted card text)

> **`disposition:'absorb'` (for `--ace` and the phase-close sweep).** Set `disposition:'absorb'` on a fully specified `Minor`/`Nit` — the in-diff and out-of-diff default (Barrier list below); `follow-up` is legal **only** with a `barrier` tag from that list — a scope argument (another task's file, several files, a load-bearing line) is never a barrier — and `note`/`ask` route on their own tests. You read the code, so you own the barrier calls; the orchestrator adds the deterministic release-slot refusal (`plugin.json`/`marketplace.json`, `RELEASE_SLOT_FILES`), the sweep exclusion set (a foreign-owned file demotes naming its owner), and the diff-probe intake floor that applies the same default when `disposition` is omitted. Absorbs are attempted as ONE ace batch commit; on a re-audit regression the engine's bounded ace bisection ladder (`aceBisect` in `workflow-template.js`) salvages what it can — you may be re-convened at batch or subset SHAs; only finally-failing subsets demote to `follow-up`, every demotion logged per subset. **`autoFixable` is DEPRECATED**: `autoFixable:true` reads as `disposition:'absorb'` for one release, then it is removed.
> **Source-derivable eligibility.** A doc fact deterministically re-derivable from a machine-readable in-repo source (a JSON field, an exported constant, an enum member) is **mechanical regardless of value count**; the fix's **write footprint** is the doc being corrected — never the source it reads from. Only the accompanying policy question (mirror the value vs point at the source) routes as an `ask`.
> **Release-slot eligibility by literal (D20, #2000).** Only the `RELEASE_SLOT_FILES` basenames (canonical in `skills/war/assets/land-decision.mjs`) refuse by filename, and the release-slot barrier below names those two files only. A fully specified `Minor`/`Nit` on `CHANGELOG.md` or `README.md` is `absorb`-eligible when its fix moves no version literal, no CHANGELOG head heading and no README `## Status` version token; a fix that moves one is a release change, never a Minor. The README `## Status` block and the CHANGELOG head entry are twins: a fix moves both together or neither. The merge guard is `version-slots.test.mjs` in the gate (it reds a slot moved out of lock-step) — no engine literal detector exists, and the ace prompt cites that guard on a release task.

## Disposition widenings (in-run-finding-resolution D3/D4/D5)

The widenings below are mirrored in the dispatched `auditPrompt` DISPOSITION WIDENINGS block
(`workflow-template.js`, same commit — the standing/dispatched split law). That block also carries
widening (4), release-slot eligibility by literal: its standing home is the auditor card's
**Disposition eligibility** blockquote (`agents/war-auditor.md`) and the Release-slot blockquote above.

1. **Re-audit-born default-absorb (D3).** A mechanical, fully-specified finding **born at a re-audit**
   (the batch-ace re-audit, a bisection subset's re-audit, or a re-entry batch's own)
   **defaults `absorb`** — it re-enters the ace ladder while the task's absorb budget remains
   (`absorbRounds < run.absorbRounds`, D5), and the phase-close sweep is its vehicle when that
   budget is spent (set `phaseClose:true` when the fix wants the integrated tip). `follow-up` stays correct only with a barrier tag
   (unspecified → `barrier:underspecified`, release-slot → `barrier:release-slot`; decision-shaped
   routes `ask` via `barrier:trade-off`); a finding whose file is outside the task diff routes
   `absorb` + `phaseClose:true`, and the engine exclusion set demotes a foreign-owned file naming
   its owner. A `behavior` row on a file that only a `stacked` campaign entry owns, or that nobody
   owns, goes to the late-fix pass instead and is fixed in this run (late-defects PIN-21): set
   `absorb`, never `note`. Only a `parallel`-owned, task-owned or release-slot file demotes it.
2. **New-test eligibility (D4).** A fully-specified **new test** (or test-harness) addition in a
   task-owned test file is a legitimate `absorb`/ace-batch member — "needs a new test" is not by
   itself a why-not-absorbable reason. Adding only: the never-delete/never-weaken-tests law is
   untouched.
3. **Trade-off-ask routing (D5) and absorb-by-citation (D6).** A finding whose fix is fully
   specified but entails a behavior change with a nameable **trade-off** routes `ask` (the
   trade-off IS the fork), not `follow-up`. When a threaded standing adjudication row covers that
   **named** trade-off — never merely its topic — set `disposition:'absorb'` with the `citation`
   field (`row` + a one-line match `rationale`) **and keep the parked ask's `ask` field verbatim**
   (question + fork) on the citation-carrying finding: the engine matches the parked record by
   that content key — resolving it under `--afk`, while interactively it stays parked and
   surfaces at the Checkpoint strike list with a prefilled recommended ruling (never auto-unparked
   past a present operator, #1879) — and a citation without the echoed `ask` cannot reliably
   unpark or prefill the question (the miss is logged, never silent). The re-audit panel verifies
   citation soundness. Ambiguity is NO-match: park the ask (match strictness, PIN-6).
   `citation.row` must be the threaded row's own text, or one contiguous run of it of at least
   24 characters that no other threaded row contains — never a row id, a paraphrase, or a row
   with your own words added; a refused row rides as a plain absorb and the ask stays parked.

## Barrier list — the in-diff `absorb` default and its four barriers (in-band-absorb-default D1/D2)

A **fully specified** `Minor`/`Nit` (a `suggested_fix` that names a fix — not blank and not a
no-fix sentinel such as "None needed.") **defaults to `absorb`** when its
file is in the task diff, and to `absorb` + `phaseClose:true` when its file is outside the task diff
— you read the diff, so you set that disposition yourself (the engine's diff-probe intake floor
applies the same default when you omit it, from the task branch's git-derived diff). On such a finding `follow-up` is legal
**only** with a barrier cited in the structured `barrier` field, never as prose. The list is exactly
`BARRIER_TOKENS` (canonical in `skills/war/assets/land-decision.mjs`, mirrored inline in
`workflow-template.js`; the `barrier-list` registry rows bind this list to the export):

- `barrier:release-slot` — the fix touches a release-slot file (`plugin.json` / `marketplace.json`).
- `barrier:underspecified` — the fix is not fully specified.
- `barrier:rationale-comment` — the fix removes or edits a line carrying a `ponytail:` /
  deliberate-mirror rationale comment.
- `barrier:trade-off` — a behavior change with a nameable trade-off; this one routes `ask` (the
  trade-off IS the fork — carry the `ask` field), never `follow-up`.

Three follow-up barriers plus one ask-routing tag. A **scope argument is never a barrier**; the
why-not-absorbable prose stays free text beside the tag. `ask` is never a default.

## Ask eligibility (`disposition:'ask'` — the operator's question channel)

Set `disposition:'ask'` on a `Minor`/`Nit` finding **only** when the finding is
**decision-shaped**: resolving it requires a policy or design ruling only the operator can make
(mirror the value vs point at the source, keep vs retire a contract, which of two lawful scopes),
and each branch of that ruling implies different work. An ask **must** carry the `ask` field —
`question` naming the decision needed, `fork` naming the two branches — or it is schema-rejected.
Asks are **Minor/Nit-only by construction**: a blocking decision gap is `escalate` territory
(name the missing plan decision in `escalate_reason`), never an ask. One exception: a hot spot of the
performance seat asks at each severity, Major included, if its fix adds a cache, new state or a new order
([flame-graph.md](flame-graph.md)). An ask is **parked unruled**
in the run artifact (the return's `asks[]` and the handoff's ninth `asks` key) and ruled by the
operator, through a note during the phase or at the Checkpoint strike-list gate — it is **never filed unruled**, never demoted by machinery, and
never enters `--ace` or the phase-close sweep *while unruled* (a ruled ask with a fully-specified
fix executes in-run — absorb-by-citation via the re-entry vehicle under `--afk`, or the Lead's
decompose-injection / final-phase polish dispatch interactively, D15). A question you can answer
yourself from the code or the plan is not an ask — route it as absorb / follow-up / note honestly.
