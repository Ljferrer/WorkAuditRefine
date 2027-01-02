#!/usr/bin/env bash
# Structure test for skills/war-strategy/SKILL.md + references/plan-interview.md +
# references/strategy-verifier.md + references/fork-trials.md: locks all
# five sections, the three inline templates (merged plan / spec input shape / roadmap), the
# merged-template internals ratified by the 2026-08-04 interview-and-authoring-contract plan
# (Task 1), the #1431 latitude pins (the two optional intent sub-bullet slots — Mechanism
# latitude / Binding guardrails — the warrants-no-issue closing sentence plus its
# template-localized `">` twin, the ADR 0017
# never-waives bound, the doctrine's latitude-beat label, and the two beat-scoped doctrine
# pins binding the Stage-2 beat itself; the war-machine drafter-duty
# twin lives in skills/war-machine/war-pipeline-structure.test.sh), the 2026-08-24
# authoring-side-verification pins (the Stage-0 run-history recon lane + batched prefetch —
# with an OLD-absent assert on the retired single-query literal via the doctrine-side
# lacks_doc_i helper, which also hosts the #1601 retired rules-range guard — the Stage-1
# omittability probe, the Stage-2 verifier trigger pointer + arming principle, the
# ratified-pin ledger / WAIVE-channel / gate-1 pair-duty doctrine, the strategy-verifier
# charter content pins via $CHARTER, the SKILL-side pin-column / Evidence-consumed /
# oracle-duality template law, the #1494 fence Done-when connective convergence, the #1505
# HANDOFF latitude clause, the #1602 trichotomy-token pins, and the #1604 gap-review-clause
# pin), the 2026-10-26 fork-trials pins (#2447: references/fork-trials.md exists with its
# nine ratified headings via $TRIALS / trial_x (ten with #2436's `## Budget check`, whose
# header line, knob and Stage-1b pointer are pinned too), the Stage-1b classify sentence + its three
# mappings + pointer,
# the Stage-2 pair-beat bullet + the `Trials: t` status line, the Stage-3 read-aloud, the
# Stage-4 sweep row + Trials-block enumeration, the opt-in usage-comment rows (#2997), the
# two new decisive-slot rows, the SKILL-side Trials-run-block template law + §4 sentence +
# HANDOFF classify clause, and a lacks_doc_i OLD-absent twin on the retired
# `[assumed]`-first consumer wording), the interview doctrine's
# ratified internals, the doctrine's Evidence + slot law
# section (presence pin + the five-atom mirror-equality block, #1307: the D4 / D5 / tag-set /
# D12 / D14 law atoms extracted from both surfaces, whitespace-normalized, non-empty-asserted
# per surface, then compared against the canonical SKILL.md §2 bytes — tag-set by keyword
# sequence over an in-fence-bounded SKILL-side window, D14 by marker presence), the
# #1967 ‡ trio (doctrine · charter · SKILL.md presence pins plus the class-keyed OLD-absent
# twins), the both-ways lacks_i / lacks_doc_i / lacks_char_i
# positive controls — one per assembled absence pattern, each reporting under the helper it
# controls (#1308: each proven ALIVE against
# an independent re-cased fixture, and its -i proven load-bearing), and — case-insensitive —
# the ABSENCE of the retired two-template/required-Grill-Me wording. grep is fence-blind, so
# template-internal headings are checked as verbatim full lines: an arrow annotation /
# leading spaces make an annotated line unique to its fence; bare headings shared across the
# template + example fences are pinned by exact-line occurrence COUNT (check_n), and
# example-fence-only headings by exact-whole-line match (check_x — a backticked prose mention
# of the same bytes never satisfies it). Plain-bash, no mktemp — bash 3.2-safe.
# Exit 0 = all green; else non-zero.
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
SKILL="$HERE/SKILL.md"
DOCTRINE="$HERE/references/plan-interview.md"
CHARTER="$HERE/references/strategy-verifier.md"
TRIALS="$HERE/references/fork-trials.md"

fails=0
# All helpers pass the pattern via `-e` + `--` so anchors that START with `-` (the separate
# `- ` field bullets are exactly that shape) are never parsed as grep options.
check() { # regex (vs SKILL.md)
  if grep -q -e "$1" -- "$SKILL"; then
    printf 'ok - %s\n' "$1"
  else
    printf 'not ok - missing: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
check_f() { # fixed string (vs SKILL.md) — verbatim line fragments, incl. leading spaces
  if grep -qF -e "$1" -- "$SKILL"; then
    printf 'ok - %s\n' "$1"
  else
    printf 'not ok - missing: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
check_x() { # fixed string, EXACT whole line (vs SKILL.md) — matches a fence heading line but
  # never a backticked prose mention of the same bytes embedded in a longer line
  if grep -qxF -e "$1" -- "$SKILL"; then
    printf 'ok - exact line: %s\n' "$1"
  else
    printf 'not ok - missing exact line: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
check_n() { # fixed string, EXACT whole line + required occurrence count (vs SKILL.md) — for
  # bare headings shared across fences: deleting any one occurrence breaks the count
  n="$(grep -cxF -e "$1" -- "$SKILL")"
  if [ "$n" -eq "$2" ]; then
    printf 'ok - %s exact-line occurrences: %s\n' "$2" "$1"
  else
    printf 'not ok - expected %s exact-line occurrences, found %s: %s\n' "$2" "$n" "$1"
    fails=$((fails + 1))
  fi
}
doc_f() { # fixed string (vs references/plan-interview.md)
  if grep -qF -e "$1" -- "$DOCTRINE"; then
    printf 'ok - doctrine :: %s\n' "$1"
  else
    printf 'not ok - doctrine missing: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
char_f() { # fixed string (vs references/strategy-verifier.md)
  if grep -qF -e "$1" -- "$CHARTER"; then
    printf 'ok - charter :: %s\n' "$1"
  else
    printf 'not ok - charter missing: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
trial_f() { # fixed string (vs references/fork-trials.md)
  if grep -qF -e "$1" -- "$TRIALS"; then
    printf 'ok - fork-trials :: %s\n' "$1"
  else
    printf 'not ok - fork-trials missing: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
trial_x() { # fixed string, EXACT whole line (vs references/fork-trials.md) — the check_x twin:
  # a backticked prose mention of a heading (`## Provenance`, `## Bounds`) never satisfies it
  if grep -qxF -e "$1" -- "$TRIALS"; then
    printf 'ok - fork-trials exact line: %s\n' "$1"
  else
    printf 'not ok - fork-trials missing exact line: %s\n' "$1"
    fails=$((fails + 1))
  fi
}
# Case-INSENSITIVE fixed-string ABSENCE in the DOCTRINE — the doctrine-side twin of
# lacks_i() below (#1601: the SKILL-scoped helper left plan-interview.md's retired literals
# guarded by neither suite). Same conventions: patterns assembled at call sites from split
# fragments; positive controls via ctl() prove each assembled pattern alive and its -i
# load-bearing. Vacuous-pass-on-missing-file is excluded by the doctrine file-exists check
# and the doc_f presence pins on the same surface (the paired-positive rule).
lacks_doc_i() { # fixed string (vs references/plan-interview.md)
  if grep -qiF -e "$1" -- "$DOCTRINE"; then
    printf 'not ok - doctrine UNEXPECTEDLY has :: %s (case-insensitive)\n' "$1"
    fails=$((fails + 1))
  else
    printf 'ok - doctrine lacks :: %s (correct, case-insensitive)\n' "$1"
  fi
}
# Case-INSENSITIVE fixed-string ABSENCE in the CHARTER — the charter-side twin of
# lacks_doc_i() above (#1967: the ‡ rewording retired class-keyed phrases on BOTH doctrine
# surfaces, and a presence pin closes only the drop-‡ direction). Same conventions:
# patterns assembled at call sites from split fragments; positive controls via ctl() prove
# each assembled pattern alive and its -i load-bearing. Vacuous-pass-on-missing-file is
# excluded by the charter file-exists check and the char_f presence pins on the same
# surface (the paired-positive rule).
lacks_char_i() { # fixed string (vs references/strategy-verifier.md)
  if grep -qiF -e "$1" -- "$CHARTER"; then
    printf 'not ok - charter UNEXPECTEDLY has :: %s (case-insensitive)\n' "$1"
    fails=$((fails + 1))
  else
    printf 'ok - charter lacks :: %s (correct, case-insensitive)\n' "$1"
  fi
}
# Case-INSENSITIVE fixed-string ABSENCE in SKILL.md — the retired-wording guard. Insensitive
# because a benign re-case of retired prose must not slip past a case-sensitive absence arm
# (the recorded lacks()-vs-has_i() asymmetry class). Patterns are assembled at the call site
# from split fragments so this file is never itself a hit for a repo-wide sweep of the
# retired phrases ([[coupling-comment-restating-grep-pattern-bytes-self-matches-the-sweep]]).
lacks_i() { # fixed string (vs SKILL.md)
  if grep -qiF -e "$1" -- "$SKILL"; then
    printf 'not ok - SKILL.md UNEXPECTEDLY has :: %s (case-insensitive)\n' "$1"
    fails=$((fails + 1))
  else
    printf 'ok - SKILL.md lacks :: %s (correct, case-insensitive)\n' "$1"
  fi
}

# All five SKILL.md sections
check '^## 1. Recommended front door'
check '^## 2. The three templates'
check '^## 3. The code-boundary decomposition rule'
check '^## 4. Interview, handoff & convert'
check '^## 5. Closing offer'

# The three inline templates (merged plan primary; spec relabeled input shape — D17)
check '^### Merged plan template'
check '^### Spec template — the input shape'
check '^### Roadmap template'

# Self-sufficient entry doctrine (D2) — each of the three out-of-section carriers pinned
# new-present (frontmatter description · top-of-file bare-invoke bullet · pre-§1
# Self-sufficient-entry sentence) + §1 recommendation wording
check_f 'runs the WAR plan-authoring interview itself'
check_f '**Bare invoke — run the interview**'
check_f 'Self-sufficient entry:'
check_f 'a recommended front door, never a requirement'

# Merged template — Part 1 section set (fence-safe: verbatim lines; annotations make each
# unique to the merged-template fence where they carry one; the bare headings recur verbatim
# in both example fences, so each is pinned by exact-line count — template + 2 examples = 3
# — and deleting any one occurrence goes red)
check_f '## Context — the gap / problem            ← Part 1'
check_n '## Pivotal constraints' 3
check_f '## Resolved design tree                   ← table: decision → resolution → source · pin ids (PIN-<n>) · landing class'
check_f '## Assumptions ledger                     ← required; assumption · basis · blast radius · check   (or exactly: None)'
check_n '## Non-goals / deferred' 3
check_n '## New domain terms · Recommended ADRs' 3

# Template-internal Commander's Intent block (fence-safe: verbatim lines) + the D5 closed
# tag set on the End-state slot (the D18 unified validation criteria)
check_f "## Commander's Intent              ← operator-authored; intent ceiling, plan floor"
check_f '  - Purpose: <why'
check_f '  - Method: <how'
check_f '  - End state: <numbered list'
check_f 'HARD at audit_sha (observable + judge seat)'
# Latitude sub-bullets (#1431, 2026-08-17): the intent block's two optional-but-recommended
# sub-bullet slots, the closing warrants-no-issue sentence (also modeled in both Examples),
# and the ADR 0017 bound stated in the template text itself. All four literals were
# zero-at-base (Context 9's census, re-measured 2026-08-17). Three authoring surfaces,
# three pins (lock-step): these cover the SKILL-side template; the interview-beat label pin
# sits with the doctrine pins below; the war-machine drafter-duty twin lives in
# skills/war-machine/war-pipeline-structure.test.sh.
check_f '  - Mechanism latitude: <optional-but-recommended'
check_f '  - Binding guardrails: <optional-but-recommended'
check_f 'warrants no issue'
# Template-localized twin of the pin above: the template slot closes with `">` (both Examples
# close with `.`), so this pin binds the TEMPLATE's closing sentence specifically — rewording
# the slot alone can no longer stay green via the two Example hits.
check_f 'and warrants no issue">'
check_f 'never waives a check, gate, or backstop'

# Per-task field bullets — the SEPARATE `- ` bullet law (ratified template law AND an
# extraction requirement: extractFiles ingests ONLY the separate-bullet form) + the Done-when
# slot and its D5 law.
check_f 'every path backticked & comma-separated; the campaign ledger'
check_f '- Done when: <command>   ← required iff requiresTest: true'
check_f '- requiresPackaging: true|false  ← default true'
# Each of the three fences must hold its own Difficulty bullet, so the awk scopes each count to one section.
difficulty_in() { # $1=heading of the section  $2=ERE of the bullet
  awk -v h="$1" 'index($0, h) == 1 { f = 1; next } f && /^### [A-Z]/ && !/^### Task / { exit } f' "$SKILL" \
    | grep -cE -e "$2"
}
if [ "$(difficulty_in '### Merged plan template' '^- Difficulty: <1-5> — <reason>( |$)')" -eq 1 ] \
  && [ "$(difficulty_in '### Example A' '^- Difficulty: [1-5] — [a-z]')" -eq 1 ] \
  && [ "$(difficulty_in '### Example B' '^- Difficulty: [1-5] — [a-z]')" -eq 1 ]; then
  printf 'ok - difficulty field in the template and both examples\n'
else
  printf 'not ok - difficulty field in the template and both examples\n'
  fails=$((fails + 1))
fi
check_f 'Per-task fields are SEPARATE'
check_f 'ingests ONLY the separate-bullet form'
check_f 'unparseable footprint'
check_f 'silently replaces'
check_f 'is required iff `requiresTest: true`'
# Template-law item 4 (D4/D5): the End-state tag law + the Part-1 evidence-tag law
check_f 'Every End state carries one tag'
check_f 'carries an evidence tag'
# 2026-08-24 template-law additions (authoring-side verification): the oracle-duality
# bullet (#1628 · PIN-12), the design-tree pin columns (the ratified-pin ledger, D1), and
# the Evidence consumed block with its placement latitude (D8).
check_f '**Oracle duality (#1628):**'
check_f 'decisive printed token in addition to exit status'
check_f '**Design-tree pin columns (the ratified-pin ledger):**'
check_f 'landing-class column is floored; where the id sits within a row is latitude'
check_f 'letter suffixes are illegal'
# #1967 (D9): the template law's ‡ mirror sentence (Phase 1 Task 2) — third surface of the
# ‡ trio, pinned lock-step with the doctrine-side and charter-side pins. Its neighbouring
# pin-column bullet is already pinned sentence-by-sentence; an unpinned mirror sentence is
# the same one-sided gap here.
check_f '‡-marked pins are read twice at echo-back reconciliation'
check_f '**Evidence consumed block:**'
check_f 'read or unread-with-reason'
check_f 'never a new required H2'
# #1494 fence convergence: the merged-template Done-when slot annotation now carries the
# canonical D5 connective (the retired `permitted`+`elsewhere` form is OLD-absent below);
# the `(else:` suffix binds this pin to the fence line specifically, never the law bullet.
check_f 'permitted (not required) on any other task (else: None — <basis>)'

# The Part-2 tail: TWO separate H2s (adjudicated 2026-08-05, Q2) — template lines + the law
check_f '## Notes / conscious deviations   (ratify in /red-team)'
check_f '## Open decisions                 (resolved by /red-team)'
check_f 'The tail stays TWO separate H2s'

# Required-section vehicle (ADR 0017): backstops line + explicit-None law
check_f '## Deferred validations (backstops)   ← required; ratify in /red-team; surfaced at every land'
check_f 'a literal `None` is a valid, complete declaration'

# The TWO example docs (End state 7) — operator-form and AFK-form heading pairs (ADR 0014
# either/or alternatives, one per doc). The AFK pair is exact-whole-line: each heading also
# appears backticked inside prose, which a substring check_f would match — check_x binds
# only Example B's fence heading lines.
check_f '### Example A — operator-form (merged plan)'
check_f '### Example B — AFK-form (merged plan)'
check_x "## AI-Commander's Intent"
check_x '## Deferred validations (backstops — AI-declared)'

# Spec template input-shape duties: D4 tag annotation + the §10 check form
check_f '## 1. Context — the gap / problem     ← every claim of fact tagged (evidence tags, D4)'
check_f 'WHEN <trigger> THE <subject> SHALL <result>'

# "Reference the live artifact, never a stack-fragile literal" convention block (§2) —
# pin the heading plus each of the named rules + the defined-but-not-yet-emitted
# annotation by a distinctive teeth phrase, so a future edit can't silently drop one.
# Fixed-string, anchored inside the line (no quote-marks/bold crossing the anchor).
check '^### Reference the live artifact, never a stack-fragile literal'
check_f 'name the enclosing symbol or comment header'        # construct locator
check_f 'reference the self-discovery gate'                   # self-discovery gate (resolveGate)
check_f 'append to the canonical export in'                  # canonical export mirror
check_f 'use the dotted path'                                # dotted path for nested keys
check_f 'next free patch above the live base'               # release-task next-free-patch
check_f 'defined-but-not-yet-emitted; produced in Task N'    # cross-slice annotation
check_f 'requires a manual same-scope title/comment survey'  # grep-as-floor
check_f 'The advisory `plan-literal-lint.mjs` (`skills/war-strategy/assets/`)'   # §2 convention block
check_f 'run `node skills/war-strategy/assets/plan-literal-lint.mjs <plan>`'     # §4 lint-the-authored-plan step
# D12 staleness sentence (new convention bullet, same block)
check_f 'literals are dated snapshots at a stated base'
check_f "re-measure at the task's rebased base"

# Drift-guard coverage subsection (§3) — pin the block heading plus the rules whose teeth live
# here by their distinctive phrase, so a future edit can't silently drop one. Rule 7 (guard-split
# deps-edge) is pinned in skills/war-machine/war-pipeline-structure.test.sh, which also carries the
# OLD-absent assert for this subsection's retired rule-count word.
# Fixed-string, no quote-marks/bold crossing the anchor (byte-anchor-fragility trap).
check '^### Drift-guard coverage'
check_f 'unguarded mirror is a plan defect'   # rule (a): new mirror ⇒ registry row same task
check_f 'OLD value absent'                     # rule (b): default-flip enumerates surfaces, asserts old absent
# Rule 8 (touched-doc accuracy, 2026-08-19) — teeth pins, deliberately COUNT-BLIND: this suite pins the
# rule's distinctive phrases, never the subsection's rule-count word; the retired-count OLD-absent guard
# lives in skills/war-machine/war-pipeline-structure.test.sh (the existing convention for this subsection).
check_f 'owns the factual accuracy'            # rule 8: the touched-doc ownership clause
check_f 'machine-readable in-repo source'      # rule 8: the trichotomy's scope (never prose claims generally)
check_f 'never prose claims generally'         # rule 8: the scope's explicit prose-claims carve-out
check_f 'never silence'                        # rule 8: guard / de-mirror / explicitly defer — never silence
# #1602 trichotomy-token pins: the three lawful-treatment option NAMES on the canonical
# surface (rule 8's own text) — mental-delete of any one arm (e.g. de-mirror) previously
# left every rule-8 pin above green; each option name now reds on its own.
check_f '**guard** (a drift test binding'      # rule 8 trichotomy arm 1: guard
check_f '**de-mirror** (rewrite the doc'       # rule 8 trichotomy arm 2: de-mirror
check_f 'or **explicitly defer** (a'           # rule 8 trichotomy arm 3: explicitly defer

# §4 — ADR 0042 pointer (trigger + read shape), bare-invoke-runs-the-interview, widened
# HANDOFF DIRECTIVE, merged conversion target, the four merged-shape gap rows, D9 binding
check_f 'When authoring a plan from scratch, read'
check_f 'read [references/plan-interview.md](references/plan-interview.md)'
check_f '### Bare invoke — run the interview'
check_f 'terminating only on one merged plan'
check_f "only from the operator's answers"
check_f 'Author into the merged template:'
check_f 'The conversion target is always the merged shape'
check_f 'untagged factual claims (D4)'
check_f 'implicit `## Assumptions ledger`'
check_f "untagged End states (D5's closed tag set)"
check_f 'without `Done when:`'
# #1604: the gap-review row's touched-doc clause — previously the only unpinned clause in a
# row whose siblings are all pinned above/below (lock-step convention).
check_f 'touched-doc facts left silent (no guard, no de-mirror, no explicit defer)'
check_f 'bound by the same question contract'
# #1505: the HANDOFF DIRECTIVE carries the latitude beat, so the Grill-Me front door lands
# the same optional sub-bullets as the in-skill interview.
check_f 'so the optional `Mechanism latitude:` / `Binding guardrails:` sub-bullets land'

# Interview doctrine file — presence + its ratified internals (structure-test lock-step:
# every ratified sentence lands with its pin in the same task)
if [ -f "$DOCTRINE" ]; then
  printf 'ok - references/plan-interview.md exists\n'
else
  printf 'not ok - references/plan-interview.md is MISSING\n'
  fails=$((fails + 1))
fi
doc_f 'Stage 0 — silent recon'
# Batched prefetch (D16, 2026-08-24) — the single-query literal is RETIRED (OLD-absent
# guard below); the Stage-0 prefetch is one batched --queries call, /war-Lead flag
# discipline (--local always, --repo when resolved).
doc_f 'node skills/_shared/war-memory.mjs query --queries <file> --local <local root> --repo docs/learnings'
doc_f 'one batched call, one query per interview area'
# Run-history recon lane (D8, 2026-08-24) — the four corpus classes + issue-linked
# artifacts, and the artifact-borne Evidence consumed duty.
doc_f '**The run-history recon lane**'
doc_f 'run manifests (`.claude/war/runs/`) · epic phase reports · the war-followup corpus · `docs/learnings/`'
doc_f 'issue-linked evidence artifacts'
doc_f '`## Evidence artifacts` section'
doc_f '**Evidence consumed** block: one row per linked artifact, read or unread-with-reason'
doc_f 'placement latitude anywhere in Part 1, never a new required H2'
doc_f 'Stage 1 — silent rehearsal + pre-mortem'
doc_f 'delete-the-feature probe'
doc_f 'touched-doc silence'
doc_f 'Stage 1b — private full-template draft'
doc_f 'Stage 2 — the interview'
doc_f 'one question per turn'
doc_f 'Qk/14'
doc_f 'Stage 3 — mid-budget checkpoint'
doc_f 'Stage 4 — coverage sweep + two echo-backs'
doc_f 'Stage 5 — two silent gates'
doc_f 'untagged claim of fact is a bug'
doc_f 'never a `(verified:)` source'
doc_f 'zero operator questions'
doc_f '## The decisive-slots table'
doc_f 'touched-doc facts'
doc_f '1:N → roadmap rule'
doc_f 'docs/plans/YYYY-MM-DD-<slug>.md'
doc_f 'A gap review is a shorter interview, not a different discipline'
# Interview-beat label (#1431, 2026-08-17): the latitude beat is a decisive slot asked once
# the End states are drafted; zero-at-base in the doctrine (Context 9's census). Third of the
# three authoring-surface pins (template above, drafter-duty twin in the sibling suite).
# The label pin is the surface-level floor; the decisive-slots table row added by the same
# task also matches it, so the two beat-scoped pins below bind the Stage-2 beat itself —
# deleting the beat reds them even while the table row keeps the label pin green.
doc_f 'Mechanism latitude'
doc_f '**the latitude beat** (decisive slot)'
doc_f 'once the End states are drafted, ask'

# --- 2026-08-24 authoring-side-verification doctrine pins (each duty sentence lands
# lock-step with its pin — the duty-pin law this same plan floors). ---
# Stage-1 omittability probe (#1628) — the delete-the-feature dual.
doc_f '**the omittability probe**'
doc_f 'could the run omit it silently with every other check still green'
doc_f 'omittability catches an outcome with no check at all'
# Stage-2 verifier trigger pointer (ADR 0042 shape) + the arming principle sentence.
doc_f '**arm any beat whose wrong branch surfaces only at run time**'
doc_f 'dispatch-without-asking'
doc_f 'When a beat arms per the checklist, read'
doc_f '[references/strategy-verifier.md](strategy-verifier.md)'
# Stage-4 sweep duties: the omittability sweep sentence + the Evidence-consumed
# enumeration duty.
doc_f 'run the omittability probe over the drafted End-state enumeration'
doc_f 'enumerate the Evidence consumed block aloud'
# Gate-1 pair duty (D2) + the ‡-marked twice-read rule (PIN-25).
doc_f 'Echo-back 1 is **gate 1**'
doc_f 'lint stays exit-0 report-only ↔ gate 1 carries the hard **enumerate-aloud** duty'
doc_f 'fix-or-waive on the record before the confirm counts'
doc_f 'read **twice** at echo-back reconciliation'
# #1967 (D9): the gate-1 SCOPE clause — which findings the enumerate-aloud duty covers.
# The pins above bind the duty's existence and its fix-or-waive close, never its scope: the
# two gap classes and the one-shot/standing WAIVE reach could each be dropped with every
# neighbouring pin green. Anchors are mid-clause and lowercase (never sentence-initial, so a
# re-cased sentence opener cannot red them) and each sits wholly on ONE live line — doc_f is
# a line-scoped `grep -qF`, so an anchor spanning the paragraph's wrap point never matches.
doc_f 'pin-rule gap and Evidence-consumed gap the lint reports'
doc_f 'one-shot and standing alike'
# The ratified-pin ledger + WAIVE channel (D1 · D7) + the verbatim artifact-borne principle
# sentence (D8 · PIN-13).
doc_f '## The ratified-pin ledger + the WAIVE channel'
doc_f 'state that must survive to a gate lands in the artifact, not the transcript'
doc_f '`PIN-1` never matches inside `PIN-13`'
doc_f 'amendment pins mint fresh numbers, letter suffixes'
doc_f 'a single-class cell covers all row pins'
doc_f 'guardrail → `Binding guardrails:`'
doc_f "slice → the named task's"
doc_f 'end-state → the End state list · backstop →'
doc_f 'context / non-goal → the definition row'
doc_f 'anywhere-citation'
# #1967 (D9): the ‡ definition clause — the marker's grammar, defined once and normatively
# in this ledger section (Phase 1 Task 1). The anchor carries the ‡ character itself, so
# dropping the marker from the definition reds here; it is mid-clause, so a re-wrap or
# re-casing of the latitude-granted wording around it cannot.
doc_f '`‡` is appended to the pin id'
doc_f '`WAIVE-<n>` is the skip token'
doc_f 'id · beat · fired arm · scope · reason'
# #1967 (D9): the WAIVE row's right-delimited-id clause. The row-shape pin above stops at
# the field list; the id-grammar half and the inherited placement law were unpinned. The
# clause wraps after `Evidence`, so the anchor stops there — a longer literal reaching
# `consumed block's` spans the wrap point and can never match a line-scoped grep.
doc_f 'right-delimited id, inheriting the Evidence'
doc_f 'reconciliation join keys only'
doc_f 'never-a-new-required-H2 law by name'
doc_f 'the class scope in the scope field and the utterance point in beat'
# Doctrine-side presence pin (#1307, D7): the mirrored law section carried ZERO pins before
# this — it could be deleted outright with the suite green. Deletion now reds twice: this
# pin, and the mirror-equality block's per-surface non-empty asserts below.
doc_f '## Evidence + slot law (shared with the template)'

# ---------------------------------------------------------------------------------------
# Strategy-verifier charter (references/strategy-verifier.md, End state 2) — presence +
# content pins: the arming principle and its four arms, the refute output contract and
# flow bounds, the three inline degraded-mode stamps, WAIVE semantics with arm recording,
# the explicit AFK-unwaived statement, the four leak shapes + the ‡-marked twice-read
# rule, and the six-beat worked-example calibration table.
if [ -f "$CHARTER" ]; then
  printf 'ok - references/strategy-verifier.md exists\n'
else
  printf 'not ok - references/strategy-verifier.md is MISSING\n'
  fails=$((fails + 1))
fi
char_f 'Arm any beat whose wrong branch surfaces only at run time'
char_f '**Engine-semantics change**'
char_f '**Mechanism floored into guardrails**'
char_f '**Decomposition/skeleton beat**'
char_f '**Placing or explicitly declining an enforcement layer**'
char_f 'dispatch-without-asking'
char_f 'if wrong: <consequence> · caught by: <layer or NOTHING>'
char_f 'is a legal and load-bearing answer'
char_f '**re-arms once**'
char_f '**live fork in the beat**'
char_f 'dispatch → amend → re-arm → fork'
char_f '`verifier: corpus-empty — doctrine-only refutation`'
char_f '`verifier: corpus-partial — missing: <classes>`'
char_f '`verifier: unavailable (<reason>)`'
char_f 'recorded as a `WAIVE-<n>` row'
char_f '**the arming arm that fired**'
char_f 'carry a **scope** (which beat class) and a **reason**'
char_f 'is enumerated aloud before the confirm counts'
char_f 'AFK runs armed-by-rule unwaived'
char_f 'A `WAIVE-<n>` row in an AFK-authored plan is a defect'
char_f '**Half-floored pair**'
char_f '**Ratified-but-homeless deliverable**'
char_f '**Unvalidated join-executor claim**'
# #1848 (PIN-10): the fourth leak shape and the H2 count. The retired three-shape count is
# guarded absent below (r11 / r12, lacks_char_i).
char_f 'four leak shapes'
char_f '**Partial-source read**'
char_f 'in four recorded shapes'
char_f 'read **twice** at echo-back reconciliation'
# #1967 (D9): the charter-side ‡ pin, lock-step with the doctrine-side one above. The
# twice-read pin just above survives the ‡ rewording verbatim, so on its own the charter
# could drop ‡ from the rule entirely with the whole suite green. This anchor carries the
# marker itself.
char_f '‡-marked pins'
char_f 'six-beat incident table'

# ---------------------------------------------------------------------------------------
# Fork trials + the pair beat (plan 2026-10-26-interview-fork-trials-and-pair-beats, #2447;
# D2, D3, D7, D9, D12, D13). The doctrine home is references/fork-trials.md, reached by
# `when <trigger>, read` pointers (ADR 0042); reference-link-integrity never scans this
# directory, so the file-exists check below is the only guard on the pointer target.
if [ -f "$TRIALS" ]; then
  printf 'ok - references/fork-trials.md exists\n'
else
  printf 'not ok - references/fork-trials.md is MISSING\n'
  fails=$((fails + 1))
fi
# The nine ratified section headings (End state 1), plus `## Budget check` (#2436, PIN-12),
# each a verbatim heading line — exact whole-line (trial_x), since the file also names
# `## Provenance` and `## Bounds` in prose.
trial_x '## When a fork qualifies'
trial_x '## Running a fork trial'
trial_x '## The sweep row'
trial_x '## The pair beat'
trial_x '## The Trials run block'
trial_x '## Provenance'
trial_x '## Bounds'
trial_x '## AFK'
trial_x '## Grandfather and reporting'
trial_x '## Budget check'
# #2436 (PIN-12): the budget check's header line, the header count, the always-ask knob in
# the config read, and the fail-open arm. The doctrine side pins the Stage 1b pointer.
trial_f 'budget-check: <asked: run | skip> | not asked (<reason>)'
trial_f 'carries four provenance lines'
trial_f '`alwaysAskAdvancedPlanning`'
trial_f 'above 75% of any limit'
trial_f 'If the host exposes no usage surface'
# Operator ruling 2026-11-13 (phase 1 Checkpoint): under --afk the check is never asked.
trial_f 'budget-check: not asked (afk)'
doc_f 'when Stage 1b is about to start, read [references/fork-trials.md](fork-trials.md) § Budget check'
# #1848 + #2484 (PIN-9, PIN-11): the Stage 0 whole-issue read form and the tree check.
doc_f '`gh issue view <n> --json title,body,comments`'
doc_f '`gh api repos/{owner}/{repo}/issues/<n>/comments`'
doc_f 'Never pipe an evidence read through `head`'
doc_f '`read (body + N comments)`'
doc_f '`git status --porcelain`'
# #2095 (PIN-7, doc half): the release-only task's requiresTest declaration.
check_f '- **Release tasks** — state "next free patch above the live base", never a hardcoded `v<semver>`. A release-only task declares `requiresTest: false` unless its Files name a test file.'
# The doctrine phrases the two hot surfaces point at, pinned on the cold home too.
trial_f 'git clone --no-hardlinks'
trial_f '**Trials run** — one row per trial:'
trial_f '`chosen: <design> (user) — pair declined: <reason>`'
trial_f 'None — no fork qualified'
trial_f '`TRIAL-1` never matches'
trial_f 'Only a pre-registered `settled` row backs'
# Doctrine side (plan-interview.md). Stage 1b: the classify sentence (fact → fork trial,
# interface → pair beat, preference → ask) and the pointer in the sibling link form.
doc_f 'Classify every fork that passes:'
# Each category binds to its own clause: the head pin ties the category word to its
# parenthetical, the tail pin ties that parenthetical's close to the route.
doc_f 'a **fact** (observable by running'
doc_f 'something) → a fork trial, zero questions'
doc_f 'a consequential **interface** (an exported'
doc_f 'a floored mechanism) → a pair beat, one question'
doc_f '**preference** → ask it as an ordinary Stage 2 question'
doc_f 'a Stage 1b fork is an observable fact or a consequential interface, read [references/fork-trials.md](fork-trials.md)'
# Stage 2: the pair-beat bullet — the three triggers by name, the one-question cost, the
# decline-on-the-row rule (never a WAIVE row), and its pointer — plus the status line.
doc_f '- **the pair beat** — mandatory on three triggers'
doc_f '**exported contract**'
doc_f '**artifact grammar with two or more consumers**'
doc_f '**`Binding guardrails:` with two or more non-equivalent realizations**'
doc_f 'beat costs **one question**'
doc_f '`chosen: <design> (user) — pair declined: <reason>`, never as a `WAIVE-<n>` row'
doc_f 'a beat hits a pair trigger, read [references/fork-trials.md](fork-trials.md)'
doc_f '`Locked: <n> · Open forks: <m> · Qk/14 · Trials: t`'
# Stage 3: the count + wall time read aloud (D7). Stage 4: the sweep row runs here and
# after any check edit, and the Trials block is enumerated beside the Evidence block.
doc_f 'Read the trial count and the trial wall time aloud'
doc_f 'run the `TRIAL-<n> · sweep` row here and again after any check edit'
doc_f 'with the Trials run block beside it'
# Terminal state: Stage 5 keeps its two silent pre-write gates.
doc_f 'Stage 5 stays the two'
# The usage comment is opt-in (plan 2026-12-31-directory-build, PIN-6, PIN-7). Both texts that
# tell an interviewer to post are read whole, with their lines joined, and each is checked on its
# own, so one text never carries the other. The first row below fails when either text is empty.
# End state 5 greps three of the four `usage comment` row names: keep them exact.
# r13 below holds the absence of the retired unconditional sentence.
join_lines() { tr '\n' ' ' | tr -s ' '; }
uc_text="$(awk 'index($0, "**The usage comment.**") == 1 { f = 1 } f && /^## / { exit } f' "$TRIALS" | join_lines)"
ts_text="$(awk '$0 == "## Terminal state" { f = 1; next } f && /^## / { exit } f' "$DOCTRINE" | join_lines)"
if [ -n "$uc_text" ] && [ -n "$ts_text" ]; then
  printf 'ok - the usage-comment text and the Terminal-state text are both non-empty\n'
else
  printf 'not ok - the usage-comment text or the Terminal-state text is empty\n'
  fails=$((fails + 1))
fi
usage_row() { # $1=row name  $2=0 when the row holds
  if [ "$2" -eq 0 ]; then
    printf 'ok - %s\n' "$1"
  else
    printf 'not ok - %s\n' "$1"
    fails=$((fails + 1))
  fi
}
asks_first() { # $1=text — the key, then the exact text, then the question, then the yes
  case "$1" in
    *'`interview.postUsageComment` is `true`'*'how the operator the exact text'*[Aa]'sk whether to post it'*'only after a yes'*) return 0 ;;
  esac
  return 1
}
asks_first "$uc_text" && asks_first "$ts_text"
usage_row 'usage comment asks first' $?
no_plan_path() { # the template opens with the date, and neither text names the placeholder
  case "$uc_text$ts_text" in *'<plan path>'*) return 1 ;; esac
  case "$uc_text" in *'``` <date> · trials: '*) return 0 ;; esac
  return 1
}
no_plan_path
usage_row 'usage comment has no plan path' $?
never_afk() { # $1=text
  case "$1" in *'Under `--afk`, never post it'*) return 0 ;; esac
  return 1
}
never_afk "$uc_text" && never_afk "$ts_text"
usage_row 'usage comment never posts under --afk' $?
old_duty_absent() {
  case "$uc_text" in *'After the plan file is written'*|*'issue body holds the template'*) return 1 ;; esac
  case "$uc_text" in *'the only home of the template'*) return 0 ;; esac
  return 1
}
old_duty_absent
usage_row 'usage comment old duty absent' $?
# The decisive-slots table: the assumptions row names the real red-team lens + probe, and
# the two new rows route fork trials and pair beats to their consumers.
doc_f "\`/red-team\`'s \`dependency-feasibility\` lens and \`dep-resolves\` probe"
doc_f '| fork trials (fact forks, Stage 1b) |'
doc_f '| pair beats (interface forks, the three triggers) |'
# SKILL side: the §2 Trials-run-block template law, the §4 bare-invoke sentence, and the
# HANDOFF DIRECTIVE's classify clause.
check_f '- **Trials run block:**'
check_f 'carries a **Trials run** block'
check_f '`TRIAL-<n>` reuses the `PIN-<n>` token law'
check_f '`None — no fork qualified`'
check_f 'interview runs fork trials and pair beats itself, per `references/fork-trials.md`'
check_f '**Classify every fork:** a fact → a fork trial, a consequential'

# ---------------------------------------------------------------------------------------
# Mirror-equality block (#1307, D3–D6). The plan-authoring law is stated on BOTH reading
# surfaces — SKILL.md §2's law-statement bullets (canonical) and the doctrine's
# `## Evidence + slot law (shared with the template)` section (mirror). Per atom: a
# construct-anchored awk flag-range from each surface, whitespace-normalized (join wrapped
# lines, squeeze spaces), sed-trimmed to the atom's span, asserted NON-EMPTY per surface
# (default-deny — a deleted section or moved anchor reds here, never compares "" == ""),
# then asserted byte-equal (a divergence prints both normalized extracts). The tag-set atom
# is compared as its encounter-ordered keyword sequence (check: / gate: / HARD at audit_sha
# / backstop:, word-boundary-safe on the left so prose like "checkable" — no colon — never
# counts); fewer than four keywords on a surface is that surface's non-empty failure. The
# D14 atom projects both surfaces onto the per-row marker fragment — the two non-empty arms
# are the teeth, the equality arm is degenerate by design (A3/Note 5).
extract_range() { # $1=file  $2=anchor (fixed substring)  $3=bound ERE — emits the first
  # anchor line through the line BEFORE the first bound match, joined + space-squeezed.
  # Every live range below terminates at an in-file bullet/heading/fence/blank, never EOF.
  awk -v a="$2" -v b="$3" '
    !f { if (index($0, a)) { f = 1; print }; next }
    f  { if ($0 ~ b) exit; print }
  ' "$1" | tr '\n' ' ' | tr -s ' '
}
# Generic bound: next column-0 bullet opener / heading (fence-internal ## lines included —
# they bound the template End-state slot) / fence delimiter / blank line.
MEQ_BOUND='^- |^#|^```|^[[:space:]]*$'
# In-fence variant (#1967, D11): the MEQ_BOUND arms plus an INDENTED sibling-bullet arm. The
# merged-template fence indents its intent bullets, so a column-0 bound runs an in-fence
# extraction straight through any sibling bullet that follows. Used at ONE call site — the
# tag-set atom's SKILL-side extraction — and nowhere else; MEQ_BOUND stays byte-untouched
# and every other atom's window is unchanged.
MEQ_BOUND_INFENCE='^- |^#|^```|^[[:space:]]*$|^[[:space:]]+- '
mirror_eq() { # $1=atom name  $2=SKILL-side extract  $3=doctrine-side extract
  local eq_ready=1
  if [ -z "$2" ]; then
    printf 'not ok - mirror atom %s: SKILL.md extract/projection is EMPTY (anchor or span missing)\n' "$1"
    fails=$((fails + 1)); eq_ready=0
  fi
  if [ -z "$3" ]; then
    printf 'not ok - mirror atom %s: doctrine extract/projection is EMPTY (anchor or span missing)\n' "$1"
    fails=$((fails + 1)); eq_ready=0
  fi
  if [ "$eq_ready" -eq 1 ]; then
    if [ "$2" = "$3" ]; then
      printf 'ok - mirror atom %s: surfaces byte-equal after normalization\n' "$1"
    else
      printf 'not ok - mirror atom %s: surfaces DIVERGE\n' "$1"
      printf '  SKILL.md : %s\n' "$2"
      printf '  doctrine : %s\n' "$3"
      fails=$((fails + 1))
    fi
  fi
}

# D4 atom — the evidence-tag triple + the D11 issue-derived source form; span: the
# backticked (user) token through the (D11) close.
meq_skill="$(extract_range "$SKILL" '- **Every End state carries one tag**' "$MEQ_BOUND" \
  | sed -e 's/^.*`(user)`/`(user)`/' -e 's/(D11).*$/(D11)/')"
meq_doc="$(extract_range "$DOCTRINE" '- **Evidence tags (D4):**' "$MEQ_BOUND" \
  | sed -e 's/^.*`(user)`/`(user)`/' -e 's/(D11).*$/(D11)/')"
mirror_eq 'D4' "$meq_skill" "$meq_doc"

# D5 atom — the Done-when law sentence; span: the backticked Done-when slot through the
# backticked None-with-basis close.
meq_skill="$(extract_range "$SKILL" '- **Done-when law (D5):**' "$MEQ_BOUND" \
  | sed -e 's/^.*`Done when: <command>`/`Done when: <command>`/' -e 's/`None — <basis>`.*$/`None — <basis>`/')"
meq_doc="$(extract_range "$DOCTRINE" '- **Done-when law (D5):**' "$MEQ_BOUND" \
  | sed -e 's/^.*`Done when: <command>`/`Done when: <command>`/' -e 's/`None — <basis>`.*$/`None — <basis>`/')"
mirror_eq 'D5' "$meq_skill" "$meq_doc"

# D12 atom — the staleness sentence (already convergent; guarded against future drift).
meq_skill="$(extract_range "$SKILL" '- **Dated snapshots (D12 staleness rule)**' "$MEQ_BOUND" \
  | sed -e 's/^.*literals are dated snapshots/literals are dated snapshots/' -e "s/rebased base.*\$/rebased base/")"
meq_doc="$(extract_range "$DOCTRINE" '- **Staleness (D12):**' "$MEQ_BOUND" \
  | sed -e 's/^.*literals are dated snapshots/literals are dated snapshots/' -e "s/rebased base.*\$/rebased base/")"
mirror_eq 'D12' "$meq_skill" "$meq_doc"

# Tag-set atom — the closed End-state tag set, compared as its encounter-ordered keyword
# sequence (SKILL side: the merged-template fence's End-state slot; doctrine side: the
# closed-set sentence inside the D5 bullet). Formatting differs by design (fence slot with
# placeholder args vs backticked prose), so the projection, not the sentence, is the atom.
project_tags() { # stdin: one normalized line -> encounter-ordered keyword sequence
  awk '
    function boundary_at(s, p) {
      if (p == 1) return 1
      return (substr(s, p - 1, 1) !~ /[A-Za-z0-9_]/)
    }
    function firstpos(s, tok, from,   off, idx, p) {
      off = from
      while (1) {
        idx = index(substr(s, off), tok)
        if (idx == 0) return 0
        p = off + idx - 1
        if (boundary_at(s, p)) return p
        off = p + 1
      }
    }
    {
      s = $0
      n = split("check:|gate:|HARD at audit_sha|backstop:", toks, "|")
      pos = 1; out = ""
      while (1) {
        best = 0; bt = ""
        for (i = 1; i <= n; i++) {
          p = firstpos(s, toks[i], pos)
          if (p > 0 && (best == 0 || p < best)) { best = p; bt = toks[i] }
        }
        if (best == 0) break
        out = (out == "" ? bt : out " > " bt)
        pos = best + length(bt)
      }
      print out
    }
  '
}
meq_skill="$(extract_range "$SKILL" '- End state: <numbered list' "$MEQ_BOUND_INFENCE" | project_tags)"
meq_doc="$(extract_range "$DOCTRINE" '- **Done-when law (D5):**' "$MEQ_BOUND" | project_tags)"
meq_skill_n="$(printf '%s\n' "$meq_skill" | awk -F' > ' '{ print ($0 == "" ? 0 : NF) }')"
meq_doc_n="$(printf '%s\n' "$meq_doc" | awk -F' > ' '{ print ($0 == "" ? 0 : NF) }')"
tag_eq_ready=1
if [ "$meq_skill_n" -lt 4 ]; then
  printf 'not ok - mirror atom tag-set: SKILL.md yields %s of 4 keywords (%s)\n' "$meq_skill_n" "$meq_skill"
  fails=$((fails + 1)); tag_eq_ready=0
fi
if [ "$meq_doc_n" -lt 4 ]; then
  printf 'not ok - mirror atom tag-set: doctrine yields %s of 4 keywords (%s)\n' "$meq_doc_n" "$meq_doc"
  fails=$((fails + 1)); tag_eq_ready=0
fi
if [ "$tag_eq_ready" -eq 1 ]; then
  if [ "$meq_skill" = "$meq_doc" ]; then
    printf 'ok - mirror atom tag-set: keyword sequences equal (%s)\n' "$meq_skill"
  else
    printf 'not ok - mirror atom tag-set: keyword sequences DIVERGE\n'
    printf '  SKILL.md : %s\n' "$meq_skill"
    printf '  doctrine : %s\n' "$meq_doc"
    fails=$((fails + 1))
  fi
fi

# D14 atom — both surfaces projected onto the per-row AI-declared marker fragment (SKILL
# side: Example B's intro prose, bounded at its fence open; doctrine side: the D14 bullet).
meq_frag='per-row `AI-declared` marker'
meq_skill="$(extract_range "$SKILL" '### Example B — AFK-form (merged plan)' '^```')"
meq_doc="$(extract_range "$DOCTRINE" '- **AFK provenance (D14):**' "$MEQ_BOUND")"
meq_skill_p=''; meq_doc_p=''
if printf '%s\n' "$meq_skill" | grep -qF -e "$meq_frag" --; then meq_skill_p="$meq_frag"; fi
if printf '%s\n' "$meq_doc" | grep -qF -e "$meq_frag" --; then meq_doc_p="$meq_frag"; fi
mirror_eq 'D14' "$meq_skill_p" "$meq_doc_p"

# Retired wording — case-insensitive OLD-absent (the self-sufficient-entry flip retired the
# handoff/required-Grill-Me framing; a returning phrase in ANY casing is a regression).
# Fragment-split assembly per the coupling-comment lesson (see lacks_i above).
r1a='never authors'
r1b=' a spec from scratch'
lacks_i "$r1a$r1b"
r2a='hands off to the'
r2b=' installed authoring skills'
lacks_i "$r2a$r2b"
r3a='primer + '
r3b='handoff'
lacks_i "$r3a$r3b"
r4a='dependency '
r4b='check'
lacks_i "$r4a$r4b"
# 2026-08-24 retirements. r5 (#1494): the fence Done-when annotation's retired connective —
# the fence now carries the canonical D5 form (presence pin above). SKILL-scoped.
r5a='permitted '
r5b='elsewhere'
lacks_i "$r5a$r5b"
# r6 (D16): the retired Stage-0 single-query prefetch literal — doctrine-scoped (lacks_doc_i);
# the batched --queries form is pinned present above (paired positive).
r6a="query '<slug> "
r6b="plan-authoring'"
lacks_doc_i "$r6a$r6b"
# r7 (#1601): the doctrine decisive-slots table's retired drift-guard rules range — the live
# value (rules 5–8) is pinned present below; a revert while rule 8 is live now reds here.
r7a='rules 5'
r7b='–7'
lacks_doc_i "$r7a$r7b"
doc_f 'rules 5–8'
# r8 / r9 (#1967, D9): the retired class-keyed twice-read phrases. The ‡ rewording keys the
# rule on the marker, so the class-keyed selector is gone from BOTH doctrine surfaces and
# the charter's old rule label with it. Presence pins close only the drop-‡ direction —
# with every ‡ pin above installed, re-introducing these phrases stays green without these
# twins (proven at red-team 2026-09-02). Paired positives: the ‡ pins on the same surfaces.
r8a='landing class '
r8b='is a duty'
lacks_doc_i "$r8a$r8b"
lacks_char_i "$r8a$r8b"
r9a='duty-class '
r9b='twice-read'
lacks_char_i "$r9a$r9b"
# r10 (#2447): the decisive-slots table's retired assumptions-row consumer wording — the
# live value (the `dependency-feasibility` lens + `dep-resolves` probe) is pinned present
# above (paired positive), so a revert to the old consumer reds here.
r10a='[assumed]`'
r10b='-first probes'
lacks_doc_i "$r10a$r10b"
# r11 / r12 (#1848, PIN-10): the retired three-shape counts on the charter — the H2 form and
# the opener form. Paired positives: the four-shape pins on the charter above. lacks_char_i
# reads one line, so a re-wrapped stale phrase is End state 10's joined-text check's job.
r11a='three leak'
r11b=' shapes'
lacks_char_i "$r11a$r11b"
r12a='three recorded'
r12b=' shapes'
lacks_char_i "$r12a$r12b"
# r13 (#2997): the retired unconditional duty to post. Paired positive: the `usage comment asks
# first` row above reads the live conditional text in the same section.
r13a='after the file is written, '
r13b='post the usage comment on #2436'
lacks_doc_i "$r13a$r13b"

# Positive controls for each assembled absence pattern (#1308, D8/D11). The assembled
# literals are unfindable by any grep, so a one-character fragment typo would leave a
# pattern matching nothing and its pin silently green forever. Both ways per pattern: the
# re-cased fixture must FIRE the case-insensitive composition (pattern alive), and the same
# fixture must MISS the plain case-sensitive composition (the -i is load-bearing, not
# decorative — the recorded lacks()-vs-has_i() asymmetry class). Fixtures are INDEPENDENT
# re-cased restatements assembled from their OWN split fragments, never from the rN
# variables — deriving a fixture from rN makes the control tautological; a fragment typo
# must be able to desynchronize pattern and fixture. Fixture fragments stay split for the
# same repo-sweep reason as the rN fragments above.
# $4 (optional, default `lacks_i`) names the absence helper the pattern controls, or a
# display label for a pattern two helpers guard (ctl 8 uses r8_doc_or_char), so a
# doctrine- or charter-scoped control never reports under the SKILL-scoped helper's name
# (#1967, D10). Bash-3.2-safe default via ${4:-…}; both TAP lines carry the same name.
ctl() { # $1=pattern number  $2=fixture (re-cased restatement)  $3=assembled rN pattern
        # $4=helper name or display label (optional)
  h="${4:-lacks_i}"
  if printf '%s\n' "$2" | grep -qiF -e "$3" --; then
    printf 'ok - %s pattern %s is alive (re-cased fixture fires under -i)\n' "$h" "$1"
  else
    printf 'not ok - pattern %s is dead\n' "$1"
    fails=$((fails + 1))
  fi
  if printf '%s\n' "$2" | grep -qF -e "$3" --; then
    printf 'not ok - pattern %s: -i is decorative (case-sensitive composition also fires)\n' "$1"
    fails=$((fails + 1))
  else
    printf 'ok - %s pattern %s: -i load-bearing (case-sensitive composition misses)\n' "$h" "$1"
  fi
}
f1a='Never Authors'
f1b=' A Spec From Scratch'
ctl 1 "$f1a$f1b" "$r1a$r1b"
f2a='Hands Off To The'
f2b=' Installed Authoring Skills'
ctl 2 "$f2a$f2b" "$r2a$r2b"
f3a='Primer + '
f3b='Handoff'
ctl 3 "$f3a$f3b" "$r3a$r3b"
f4a='Dependency '
f4b='Check'
ctl 4 "$f4a$f4b" "$r4a$r4b"
f5a='Permitted '
f5b='Elsewhere'
ctl 5 "$f5a$f5b" "$r5a$r5b"
f6a="Query '<Slug> "
f6b="Plan-Authoring'"
ctl 6 "$f6a$f6b" "$r6a$r6b" lacks_doc_i
f7a='Rules 5'
f7b='–7'
ctl 7 "$f7a$f7b" "$r7a$r7b" lacks_doc_i
f8a='Landing Class '
f8b='Is A Duty'
ctl 8 "$f8a$f8b" "$r8a$r8b" r8_doc_or_char
f9a='Duty-Class '
f9b='Twice-Read'
# Superset trap (#2092): a compound label that joins `lacks_doc_i` and `lacks_char_i` with a
# slash contains `lacks_char_i`, so a count grep for `lacks_char_i pattern` over-counts its rows.
# A pattern that both helpers guard gets a label with no sibling label inside it (ctl 8 above).
ctl 9 "$f9a$f9b" "$r9a$r9b" lacks_char_i
f10a='[Assumed]`'
f10b='-First Probes'
ctl 10 "$f10a$f10b" "$r10a$r10b" lacks_doc_i
f11a='Three Leak'
f11b=' Shapes'
ctl 11 "$f11a$f11b" "$r11a$r11b" lacks_char_i
f12a='Three Recorded'
f12b=' Shapes'
ctl 12 "$f12a$f12b" "$r12a$r12b" lacks_char_i
f13a='After The File Is Written, '
f13b='Post The Usage Comment On #2436'
ctl 13 "$f13a$f13b" "$r13a$r13b" lacks_doc_i

# Commander's Intent sits BEFORE ## Build order inside the merged plan template.
# Locators anchor to the verbatim arrow-bearing template lines (unique to the merged-template
# fence) so a stray earlier bare heading of the same text can't misbind them.
ci="$(grep -nF "## Commander's Intent              ← operator-authored; intent ceiling, plan floor" "$SKILL" | head -n 1 | cut -d: -f1)"
bo="$(grep -nF '## Build order (for /war)          ← the phase list, in DAG order' "$SKILL" | head -n 1 | cut -d: -f1)"
if [ -n "$ci" ] && [ -n "$bo" ] && [ "$ci" -lt "$bo" ]; then
  printf "ok - Commander's Intent precedes ## Build order\n"
else
  printf "not ok - Commander's Intent must precede ## Build order (ci=%s bo=%s)\n" "$ci" "$bo"
  fails=$((fails + 1))
fi

exit $fails
