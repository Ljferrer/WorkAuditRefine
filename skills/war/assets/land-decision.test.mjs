import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { decideLand, HARD_ESCALATION_REASONS, KNOWN_LAND_DECISIONS, SOFT_ENV_REASONS, BARRIER_TOKENS, RELEASE_SLOT_FILES, DEMOTE_REASONS, FINDING_CLASSES } from './land-decision.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const readAsset = (rel) => readFileSync(join(HERE, rel), 'utf8')

test('lands when something merged and no hard escalation', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [] }), 'landed')
})
test('holds on escalate', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'escalate' }] }), 'held:escalation')
})
test('holds on audit-blocked even with a merged task', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'audit-blocked' }] }), 'held:escalation')
})
test('holds on conflict', () => {
  assert.equal(decideLand({ landed: [], escalated: [{ reason: 'conflict' }] }), 'held:escalation')
})
test('nothing-merged when nothing landed and no hard escalation (formerly the silent skip)', () => {
  assert.equal(decideLand({ landed: [], escalated: [{ reason: 'gate_failed' }] }), 'held:nothing-merged')
})
test('nothing-merged on a totally empty phase', () => {
  assert.equal(decideLand({ landed: [], escalated: [] }), 'held:nothing-merged')
})
test('gate_failed/error are NOT hard escalations (preserve existing land semantics)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'gate_failed' }] }), 'landed')
  assert.ok(!HARD_ESCALATION_REASONS.includes('gate_failed'))
  assert.ok(!HARD_ESCALATION_REASONS.includes('error'))
})
test('tolerates null/garbage escalation entries', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [null, {}] }), 'landed')
})
test('defaults to nothing-merged with no args', () => {
  assert.equal(decideLand(), 'held:nothing-merged')
})
test('holds on land_stale (CAS-exhaustion is a hard escalation, distinct from content conflict)', () => {
  assert.equal(decideLand({ escalated: [{ reason: 'land_stale' }] }), 'held:escalation')
})
test('dep-failed is a hard escalation reason (F02 foundation)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'dep-failed' }] }), 'held:escalation')
  assert.ok(HARD_ESCALATION_REASONS.includes('dep-failed'))
})
test('gate-evidence is a hard escalation reason (F04 R3: provably-unrun mapped test holds the land)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'gate-evidence' }] }), 'held:escalation')
  assert.ok(HARD_ESCALATION_REASONS.includes('gate-evidence'))
})
test('unrunnable-deps is a hard escalation reason (L1: mirrors unified — a ghost-dep task holds the land)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'unrunnable-deps' }] }), 'held:escalation')
  assert.ok(HARD_ESCALATION_REASONS.includes('unrunnable-deps'))
})
test('done-unmet is a hard escalation reason (precision-chain D1: a red Done when at merge, budget exhausted, holds the land)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'done-unmet' }] }), 'held:escalation')
  assert.ok(HARD_ESCALATION_REASONS.includes('done-unmet'))
})
test('budget-uncited is a hard escalation reason (D6, ADR 0005: an uncited ceiling raise at any merge-task site holds the land under its own name)', () => {
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ reason: 'budget-uncited' }] }), 'held:escalation')
  assert.ok(HARD_ESCALATION_REASONS.includes('budget-uncited'))
})

// ---- late-defect (late-defects-fixed-in-run D20, PIN-20): the late-fix pass cap hold on the final phase ----
test('late-defect: hold — late-defect is a hard escalation reason, so a spent late fix holds a phase that merged work', () => {
  assert.ok(HARD_ESCALATION_REASONS.includes('late-defect'), 'late-defect is a HARD_ESCALATION_REASONS member')
  assert.equal(decideLand({ landed: ['t1'], escalated: [{ task: 't1', reason: 'late-defect', fixRounds: 6, detail: 'spent' }] }), 'held:escalation')
  assert.equal(decideLand({ landed: ['t1'], escalated: [] }), 'landed', 'the carry arm (no escalation, a carriedTasks row) lands')
  assert.ok(!KNOWN_LAND_DECISIONS.some(d => d.includes('late-defect')), 'no new land decision: the hold reads held:escalation')
  assert.ok(!SOFT_ENV_REASONS.includes('late-defect') && !DEMOTE_REASONS.some(d => d.includes('late-defect')), 'never a soft or demote member')
})

// ---- BARRIER_TOKENS (in-band-absorb-default D1, PIN-1/PIN-2) — the seat's structured `barrier` enum ----
// Exactly four members, in order: three follow-up barriers plus `barrier:trade-off` (an ask route).
// Finding-level tokens only — disjoint from every land-path enum; the inline hand-mirror lives in
// workflow-template.js and the D2 mirror registry there (`barrier-list` rows) deepEquals it.
test('barrier-list — BARRIER_TOKENS is exactly the four canonical members, barrier:-prefixed, disjoint from every land-path enum', () => {
  assert.deepEqual(BARRIER_TOKENS, ['barrier:release-slot', 'barrier:underspecified', 'barrier:rationale-comment', 'barrier:trade-off'],
    'the canonical four, in order (PIN-1)')
  assert.equal(new Set(BARRIER_TOKENS).size, 4, 'no dupes')
  for (const t of BARRIER_TOKENS) {
    assert.ok(t.startsWith('barrier:'), `${t} carries the barrier: prefix`)
    assert.ok(!HARD_ESCALATION_REASONS.includes(t), `${t} is never a HARD_ESCALATION_REASONS member`)
    assert.ok(!SOFT_ENV_REASONS.includes(t), `${t} is never a SOFT_ENV_REASONS member`)
    assert.ok(!KNOWN_LAND_DECISIONS.includes(t), `${t} is never a landDecision value`)
  }
  assert.ok(!BARRIER_TOKENS.some(t => /scope/i.test(t)), 'a scope argument is never a barrier (PIN-2)')
})

// ---- RELEASE_SLOT_FILES (in-band-absorb-default D2, PIN-3/PIN-11) — the two pure version-slot JSONs ----
// Exactly two members, nothing else (README's `## Status` blurb is version-slots.test.mjs's, never
// this list's); the inline hand-mirror in workflow-template.js derives the basename refusal from it.
test('sweep-exclude — RELEASE_SLOT_FILES is exactly the two pure version-slot JSONs, repo-relative, disjoint from every land-path enum', () => {
  assert.deepEqual(RELEASE_SLOT_FILES, ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'], 'the canonical two, in order (D2)')
  assert.equal(new Set(RELEASE_SLOT_FILES).size, 2, 'no dupes')
  for (const p of RELEASE_SLOT_FILES) {
    assert.ok(!p.startsWith('/') && !p.startsWith('./'), `${p} is a bare repo-relative path`)
    assert.ok(/\.json$/.test(p), `${p} is a JSON slot`)
    assert.ok(!HARD_ESCALATION_REASONS.includes(p) && !SOFT_ENV_REASONS.includes(p) && !KNOWN_LAND_DECISIONS.includes(p) && !BARRIER_TOKENS.includes(p), `${p} is never a member of a land-path or barrier enum`)
  }
  assert.ok(!RELEASE_SLOT_FILES.some(p => /README/i.test(p)), 'README.md is never a release-slot file (its Status blurb has its own guard)')
})

// ---- DEMOTE_REASONS (in-band-absorb-default D13, PIN-15) — the closed follow-up demotion prefix enum ----
// The members, every one `demote:`-prefixed, `demote:unclassified` among them (the runtime miss
// arm's own member); disjoint from every land-path enum and from BARRIER_TOKENS.
test('demote-census — DEMOTE_REASONS is exactly the canonical prefixes, demote:-prefixed, with demote:unclassified a member, disjoint from every land-path and barrier enum', () => {
  assert.deepEqual(DEMOTE_REASONS, ['demote:absorb-regressed', 'demote:absorb-blocked', 'demote:fileless', 'demote:task-unapproved', 'demote:sweep-skipped', 'demote:sweep-discarded', 'demote:terminal-pass', 'demote:exclusion-set', 'demote:release-slot', 'demote:floor-skipped', 'demote:ask-unruled-afk', 'demote:unclassified', 'demote:land-gate', 'demote:hotspot-limit'],
    'the canonical members, in order (D13, #2630, steering D19)')
  assert.equal(new Set(DEMOTE_REASONS).size, 14, 'no dupes')
  assert.ok(DEMOTE_REASONS.includes('demote:unclassified'), 'the miss arm prepends a MEMBER, so the prefix line is never blank')
  for (const t of DEMOTE_REASONS) {
    assert.ok(/^demote:[a-z-]+$/.test(t), `${t} carries the demote: prefix and a kebab-case member name`)
    assert.ok(!HARD_ESCALATION_REASONS.includes(t), `${t} is never a HARD_ESCALATION_REASONS member`)
    assert.ok(!SOFT_ENV_REASONS.includes(t), `${t} is never a SOFT_ENV_REASONS member`)
    assert.ok(!KNOWN_LAND_DECISIONS.includes(t), `${t} is never a landDecision value`)
    assert.ok(!BARRIER_TOKENS.includes(t), `${t} is never a barrier token (a seat cites barriers; the engine cites demote prefixes)`)
  }
})

// ---- FINDING_CLASSES (late-defects-fixed-in-run D7/D24, PIN-7/PIN-24) — the seat's finding class ----
// Two members, the behavior/cosmetic pair; a finding-level tag, disjoint from every land-path,
// barrier and demotion enum. The inline mirror lives in workflow-template.js.
test('late-defect: class census — FINDING_CLASSES is exactly behavior then cosmetic, disjoint from every land-path, barrier and demote enum', () => {
  assert.deepEqual(FINDING_CLASSES, ['behavior', 'cosmetic'], 'the canonical pair, in order (D7)')
  for (const c of FINDING_CLASSES) {
    for (const [name, en] of [['HARD_ESCALATION_REASONS', HARD_ESCALATION_REASONS], ['SOFT_ENV_REASONS', SOFT_ENV_REASONS],
      ['KNOWN_LAND_DECISIONS', KNOWN_LAND_DECISIONS], ['BARRIER_TOKENS', BARRIER_TOKENS], ['DEMOTE_REASONS', DEMOTE_REASONS]]) {
      assert.ok(!en.includes(c), `${c} is never a ${name} member`)
    }
  }
})

// ---- SOFT_ENV_REASONS (#1411, Task 2.1(c)(ii)) — the #236/#639 census discipline, extended ----
// The soft environment pair is a new canonical export beside the two existing enums: task-level
// reasons, never landDecision values, never HARD members (ADR 0005's infra-stays-soft line). The
// inline hand-mirror lives in workflow-template.js; the D2 mirror registry there deepEquals the pair.
test('#1411 SOFT_ENV_REASONS: env-blocked + env-died are the soft pair — disjoint from HARD_ESCALATION_REASONS and from the landDecision known set', () => {
  assert.deepEqual(SOFT_ENV_REASONS, ['env-blocked', 'env-died'], 'the canonical pair, in order')
  for (const r of SOFT_ENV_REASONS) {
    assert.ok(!HARD_ESCALATION_REASONS.includes(r), `${r} must never be a HARD_ESCALATION_REASONS member (ADR 0005 infra-stays-soft)`)
    assert.ok(!KNOWN_LAND_DECISIONS.includes(r), `${r} is a task-level reason, never a landDecision value`)
  }
})
test('#1411 decideLand: an env-died escalation is SOFT — the phase LANDS minus the dead task; nothing merged reads held:nothing-merged', () => {
  assert.equal(decideLand({ landed: ['t2'], escalated: [{ task: 't1', reason: 'env-died' }] }), 'landed')
  assert.equal(decideLand({ landed: [], escalated: [{ task: 't1', reason: 'env-died' }] }), 'held:nothing-merged')
})

// ---- KNOWN_LAND_DECISIONS drift-guard (#271) ----
// Binds the 7-member landDecision known-set to one canonical export and freezes agreement
// BEHAVIORALLY (the Workflow's emitted literals + decideLand's outputs ⊆ the export) AND across
// all 4 doc surfaces (SKILL.md ×2, schemas.md ×2 == the export). See docs/plans/2026-07-01-landdecision-drift-guard.md.

test('KNOWN_LAND_DECISIONS is exactly the 7-member canonical set with no dupes', () => {
  assert.equal(KNOWN_LAND_DECISIONS.length, 7)
  assert.equal(new Set(KNOWN_LAND_DECISIONS).size, 7)
})

const uniqSort = (a) => [...new Set(a)].sort()
const known = new Set(KNOWN_LAND_DECISIONS)

// Step 3a — the Workflow's emitted landDecision literals, sliced to the landDecision block so comment
// tokens ('held:submodule-pr'/'held:workflow-error' in prose) and prompt-string tokens ('status: landed')
// OUTSIDE the block cannot pollute. Two-part extraction, both anchored to `landDecision`:
//   (1) same-line `landDecision <op> 'lit'` (= or :) — catches the 4 direct assignments + catch,
//   (2) the ternary assignment statement `let landDecision = …` up to the stable following `const refineryLandPath`
//       (bounded lookahead, NOT an open capture) — catches the 3 ternary branches.
function workflowEmitted() {
  const wf = readAsset('workflow-template.js')
  const blkStart = wf.indexOf('// landDecision mirrors land-decision.mjs')
  const blkEnd = wf.indexOf("landDecision: 'held:workflow-error'")
  assert.ok(blkStart >= 0 && blkEnd > blkStart, 'landDecision block anchors must resolve in workflow-template.js')
  const block = wf.slice(blkStart, blkEnd + 200)
  const direct = [...block.matchAll(/landDecision\s*(?:=(?![=])|:)\s*(['"])(landed|held:[a-z-]+)\1/g)].map((m) => m[2])
  const tern = block.match(/let landDecision =[\s\S]*?(?=\n\s*const )/)
  assert.ok(tern, 'the `let landDecision = …` ternary statement must be locatable')
  const ternLits = [...tern[0].matchAll(/(['"])(landed|held:[a-z-]+)\1/g)].map((m) => m[2])
  return uniqSort([...direct, ...ternLits])
}

test('behavioral ⊆: the Workflow emits exactly the 6 landDecision values, all ∈ KNOWN_LAND_DECISIONS', () => {
  const emitted = workflowEmitted()
  assert.deepEqual(emitted, uniqSort([
    'landed', 'held:escalation', 'held:nothing-merged', 'held:submodule-pr', 'held:land-failed', 'held:workflow-error',
  ]), 'the Workflow-emitted set drifted from the expected 6')
  for (const v of emitted) assert.ok(known.has(v), `Workflow emits ${v} but it is not in KNOWN_LAND_DECISIONS`)
})

test("behavioral ⊆: decideLand's 3 outputs are all ∈ KNOWN_LAND_DECISIONS", () => {
  const ld = readAsset('land-decision.mjs')
  const fn = ld.slice(ld.indexOf('export function decideLand'))
  const outs = uniqSort([...fn.matchAll(/return\s+(['"])(landed|held:[a-z-]+)\1/g)].map((m) => m[2]))
  assert.deepEqual(outs, uniqSort(['landed', 'held:escalation', 'held:nothing-merged']))
  for (const v of outs) assert.ok(known.has(v), `decideLand returns ${v} but it is not in KNOWN_LAND_DECISIONS`)
})

// Step 4 — doc-parity across all 4 surfaces: extract by a STABLE PHRASE, tokenize the backtick/quoted
// `landed`/`held:*` values in that region, assert non-empty, then order-insensitive deepEqual to the export.
const wantSorted = uniqSort(KNOWN_LAND_DECISIONS)

test('doc-parity (a): SKILL.md return-contract line == KNOWN_LAND_DECISIONS', () => {
  const line = readAsset('../SKILL.md').split('\n').find((l) => l.includes('`landDecision` ∈'))
  assert.ok(line, 'SKILL.md return-contract line (anchor: `landDecision` ∈) not found')
  const toks = uniqSort([...line.matchAll(/`(landed|held:[a-z-]+)`/g)].map((m) => m[1]))
  assert.ok(toks.length > 0, 'no landDecision tokens extracted from the SKILL.md return-contract line')
  assert.deepEqual(toks, wantSorted)
})

test("doc-parity (b): SKILL.md §4.2 classifier known-set == KNOWN_LAND_DECISIONS", () => {
  const line = readAsset('../SKILL.md').split('\n').find((l) => l.includes('not in the known set'))
  assert.ok(line, 'SKILL.md §4.2 classifier line (anchor: not in the known set) not found')
  const toks = uniqSort([...line.matchAll(/`(landed|held:[a-z-]+)`/g)].map((m) => m[1]))
  assert.ok(toks.length > 0, 'no landDecision tokens extracted from the SKILL.md §4.2 classifier line')
  assert.deepEqual(toks, wantSorted)
})

test('doc-parity (c): schemas.md enum union line == KNOWN_LAND_DECISIONS', () => {
  const line = readAsset('../references/schemas.md').split('\n').find((l) => l.includes('landDecision:') && l.includes('|'))
  assert.ok(line, 'schemas.md enum union line (anchor: landDecision: "…" | …) not found')
  const toks = uniqSort([...line.matchAll(/"(landed|held:[a-z-]+)"/g)].map((m) => m[1]))
  assert.ok(toks.length > 0, 'no landDecision tokens extracted from the schemas.md enum union line')
  assert.deepEqual(toks, wantSorted)
})

test('doc-parity (d): schemas.md per-value bullet headers == KNOWN_LAND_DECISIONS', () => {
  const schemas = readAsset('../references/schemas.md')
  const dStart = schemas.indexOf('The full `landDecision` enum:')
  assert.ok(dStart >= 0, 'schemas.md per-value bullets anchor (The full `landDecision` enum:) not found')
  const bullets = []
  for (const l of schemas.slice(dStart).split('\n').slice(1)) {
    const m = l.match(/^- \*\*`(landed|held:[a-z-]+)`\*\*/)
    if (m) bullets.push(m[1])
    else if (l.trim() === '') continue
    else break
  }
  assert.ok(bullets.length > 0, 'no per-value bullet headers extracted from schemas.md')
  assert.deepEqual(uniqSort(bullets), wantSorted)
})

// ---- Task 1.2 drift-guard: the §4.3 `held:land-failed` bullet steers resumeFromRunId AWAY from a land
// failure (spec decision 11). Region-scoped + case-tolerant + line-scoped (lessons
// prompt-only-clause-grep-guard-must-tolerate-sentence-case and #929 — NO block-comment strip). Extract
// the bullet by its REAL 2-space-indented `- **`held:land-failed`` header (a TOKEN-ONLY prefix, trailing
// bullet text variable — NOT the compact `**`held:land-failed`**` wrap, which is *schemas.md*'s header
// form and does not occur in the bullet's home file), terminating at the next SAME-INDENT 2-space `- **` sibling
// (`- **Segmented land`) — NOT "the next `- **`", which would truncate at the nested
// `    - **(a)` sub-bullet and leave the pin vacuously red forever. The region spans the nested
// (a)/(b)/(c)/green-gate/every-other-cause sub-bullets where root cause (c) and the anti-hint clause live.
// Provably red pre-fix: the bullet carried NO resumeFromRunId token before this task (the file's six
// other never-resume sites all live outside it).
// Relocated read (prompt-surface simplification): the §4.3 held:land-failed bullet moved verbatim
// from SKILL.md into references/resume-and-recovery.md; the pin follows the text (ADR 0025).
test('Task 1.2: §4.3 held:land-failed bullet pairs resumeFromRunId with a negation (never/not/forbidden)', () => {
  const lines = readAsset('../references/resume-and-recovery.md').split('\n')
  const headerIdx = lines.findIndex((l) => /^ {2}- \*\*`held:land-failed`/.test(l))
  assert.ok(headerIdx >= 0, 'references/resume-and-recovery.md §4.3 held:land-failed 2-space bullet header not found — anchor rotted (non-vacuous guard)')
  let endIdx = lines.length
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (/^ {2}- \*\*/.test(lines[i])) { endIdx = i; break }  // next SAME-INDENT sibling, not a nested `    - **`
  }
  const region = lines.slice(headerIdx, endIdx)
  // Non-vacuous: the region must actually reach root cause (c) — proves the extraction did not truncate
  // early at a nested sub-bullet (the exact failure the same-indent terminator avoids).
  assert.ok(region.some((l) => /dead land agent/i.test(l)), 'region must span through root cause (c) "dead land agent" — extraction truncated too early')
  // Line-scoped pairing (#929 — no block-comment strip, no cross-line [\s\S] scan): SOME line in the
  // region carries resumeFromRunId AND a negation, mid-sentence-anchored + case-insensitive.
  const paired = region.find((l) => /resumeFromRunId/.test(l) && /\b(never|not|forbidden)\b/i.test(l))
  assert.ok(paired, 'the §4.3 held:land-failed bullet must pair resumeFromRunId with a negation (never/not/forbidden) on one line — steer the printed hint away from land failures')
})

// Step 5 — the intentional gap: held:phase-incomplete is canonical (Lead-classified when a phase
// notification is non-'completed') but NOT emitted by the Workflow.
test('held:phase-incomplete is ∈ KNOWN_LAND_DECISIONS but ∉ the Workflow-emitted set (Lead-classified)', () => {
  assert.ok(known.has('held:phase-incomplete'))
  assert.ok(!workflowEmitted().includes('held:phase-incomplete'))
})

// ---- ADR 0005 negative drift-guard: defectClass is NEVER a reason/landDecision enum member (#761) ----
// The PLAN-DEFECT: sentinel (Task 2) tags a worker-authored block with ORTHOGONAL escalation-record
// metadata `defectClass: 'plan'` — never a `reason` and never a landDecision. This guard pins that
// permanently against someone later "completing" the feature into an enum: neither 'plan-defect' nor
// 'held:plan-defect' may appear in HARD_ESCALATION_REASONS or the landDecision known-set, asserted on BOTH
// the canonical land-decision.mjs exports AND the workflow-template.js surfaces — the inline
// HARD_ESCALATION_REASONS mirror (extracted the way war-config.test.mjs's inline-mirror drift-guard does)
// and, for the landDecision side (which has NO inline array in the template), the BEHAVIORALLY-extracted
// emitted-landDecision set via workflowEmitted().
const DEFECT_CLASS_TOKENS = ['plan-defect', 'held:plan-defect']

test('ADR 0005: defectClass tokens are absent from the canonical HARD_ESCALATION_REASONS / KNOWN_LAND_DECISIONS exports', () => {
  for (const t of DEFECT_CLASS_TOKENS) {
    assert.ok(!HARD_ESCALATION_REASONS.includes(t), `${t} must never be a HARD_ESCALATION_REASONS member — defectClass is metadata, not a reason (ADR 0005)`)
    assert.ok(!KNOWN_LAND_DECISIONS.includes(t), `${t} must never be a KNOWN_LAND_DECISIONS member — defectClass is metadata, not a landDecision (ADR 0005)`)
  }
})

test('ADR 0005: defectClass tokens are absent from the inline HARD_ESCALATION_REASONS mirror in workflow-template.js', () => {
  // Same extraction idiom as war-config.test.mjs's inline-mirror drift-guard: pin the literal, fail loud if the anchor rotted.
  const wf = readAsset('workflow-template.js')
  const match = wf.match(/const\s+HARD_ESCALATION_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(match, 'inline HARD_ESCALATION_REASONS not found in workflow-template.js (anchor rotted — non-vacuous guard)')
  const inlineMembers = JSON.parse(match[1].replace(/'/g, '"'))
  for (const t of DEFECT_CLASS_TOKENS) {
    assert.ok(!inlineMembers.includes(t), `${t} leaked into the inline HARD_ESCALATION_REASONS mirror — the sentinel feature was "completed" into the enum (ADR 0005)`)
  }
})

test('ADR 0005: defectClass tokens are absent from the Workflow-emitted landDecision set (no inline KNOWN_LAND_DECISIONS array exists to mirror)', () => {
  // KNOWN_LAND_DECISIONS has NO inline copy in workflow-template.js — its behavioral surface is the
  // scattered `landDecision: 'held:…'` literals workflowEmitted() extracts. A landDecision is always
  // 'landed' | 'held:*', so 'held:plan-defect' is the structurally-reachable regression here; the bare
  // 'plan-defect' can never match the emitted-literal shape and rides along as a belt-and-braces check.
  const emitted = workflowEmitted()
  for (const t of DEFECT_CLASS_TOKENS) {
    assert.ok(!emitted.includes(t), `${t} is emitted as a landDecision in workflow-template.js — held:plan-defect must never become a landDecision (ADR 0005)`)
  }
})

// ---- ask-disposition land-path fence (#1550; ADR 0013 amendment 2026-08-25) ----
// The ask disposition is an AUDIT-side Minor/Nit channel: parked on the Workflow return/handoff
// (asks[]), ruled by the operator at the Checkpoint strike-list gate. It must NEVER surface as a
// land-path enum member, an escalation reason, or a land-dispatch status — the negative rows below
// are modeled on the ADR 0005 defectClass fence above (the literal-class fence precedent): neither
// 'ask' nor 'held:ask' may appear in any canonical export, the inline mirror, the Workflow-emitted
// landDecision set, or the land-dispatch status literals. This file is the fence's collateral
// guard owner only — it reads/parses workflow-template.js, never edits it.
const ASK_TOKENS = ['ask', 'held:ask']

test('ask fence: ask tokens are absent from every canonical land-path export (HARD_ESCALATION_REASONS / KNOWN_LAND_DECISIONS / SOFT_ENV_REASONS)', () => {
  for (const t of ASK_TOKENS) {
    assert.ok(!HARD_ESCALATION_REASONS.includes(t), `${t} must never be a HARD_ESCALATION_REASONS member — an ask is parked and ruled, never an escalation reason (#1550)`)
    assert.ok(!KNOWN_LAND_DECISIONS.includes(t), `${t} must never be a KNOWN_LAND_DECISIONS member — an ask never holds or shapes a land (#1550)`)
    assert.ok(!SOFT_ENV_REASONS.includes(t), `${t} must never be a SOFT_ENV_REASONS member — an ask is not an environment event (#1550)`)
  }
})

test('ask fence: ask tokens are absent from the inline HARD_ESCALATION_REASONS mirror and the Workflow-emitted landDecision set', () => {
  const wf = readAsset('workflow-template.js')
  const match = wf.match(/const\s+HARD_ESCALATION_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(match, 'inline HARD_ESCALATION_REASONS not found in workflow-template.js (anchor rotted — non-vacuous guard)')
  const inlineMembers = JSON.parse(match[1].replace(/'/g, '"'))
  for (const t of ASK_TOKENS) {
    assert.ok(!inlineMembers.includes(t), `${t} leaked into the inline HARD_ESCALATION_REASONS mirror — the ask channel was "completed" into the escalation enum (#1550)`)
    assert.ok(!workflowEmitted().includes(t), `${t} is emitted as a landDecision in workflow-template.js — an ask must never become a landDecision (#1550)`)
  }
})

// The two whole-file sweep patterns, hoisted so each positive control below and its sweep
// provably share ONE pattern (the sweeps read workflow-template.js, never this .mjs, so the
// in-test control literals can never self-trip the fence).
const STATUS_ASK_RE = /status:\s*['"](?:held:)?ask['"]/
const LANDDECISION_ASK_RE = /landDecision\s*(?:===?|:|=(?!=))\s*['"](?:held:)?ask['"]/

test("ask fence (literal-class): no land-phase prompt emits a status:'ask' literal, and no landDecision-shaped ask literal exists anywhere in workflow-template.js", () => {
  // Non-vacuity: the extraction still yields the known land statuses (the anchor has not rotted).
  const emitted = landPhaseEmittedStatuses()
  assert.ok(emitted.includes('landed'), 'land-dispatch status extraction is live (non-vacuous guard)')
  assert.ok(!emitted.includes('ask'), "a land-phase prompt emits status:'ask' — the land-dispatch literal-class fence is breached (#1550)")
  // Positive controls (non-vacuity): each sweep pattern must fire on a synthetic in-test literal —
  // a typo or escape slip in either regex would otherwise leave its absence assert permanently,
  // silently green while the fence is wide open.
  assert.match("status: 'ask'", STATUS_ASK_RE, 'STATUS_ASK_RE positive control — the sweep pattern no longer matches its own literal class (pattern rotted)')
  assert.match("landDecision = 'held:ask'", LANDDECISION_ASK_RE, 'LANDDECISION_ASK_RE positive control — the sweep pattern no longer matches its own literal class (pattern rotted)')
  // Whole-file literal-class sweep: the ask channel adds NO status:'ask' literal to any merge/land
  // dispatch and NO landDecision ask assignment — the scrape slices above would otherwise pick a
  // new member up silently on their next re-derivation.
  const wf = readAsset('workflow-template.js')
  assert.ok(!STATUS_ASK_RE.test(wf), "workflow-template.js carries a status:'ask'/'held:ask' literal — the literal-class fence is breached (#1550)")
  assert.ok(!LANDDECISION_ASK_RE.test(wf), 'workflow-template.js carries a landDecision ask literal — the literal-class fence is breached (#1550)')
})

// ---- D8: per-mode HARD_ESCALATION_REASONS reachability drift-guard (#639) ----
// HARD_ESCALATION_REASONS is ONE array shared by the merge-task AND land-phase modes — canonical in
// land-decision.mjs, hand-mirrored in workflow-template.js (ADR 0005; never split/narrow — the
// inline-mirror↔export drift-guard lives in war-config.test.mjs, NOT here). 'no-test'/'unpackaged'/'done-unmet'/'budget-uncited' are
// emitted only by merge-task floor prompts (budget-uncited as routedMr's normalized status) and are inert in the land-phase
// `HARD_ESCALATION_REASONS.includes(landResult.status)` check — historically guarded by a hand-written
// unreachability COMMENT one prompt-drift away from a silent hard escalation (spec risk #6). These tests
// pin that per-mode split mechanically; the hand-written comment at the `.includes(landResult.status)`
// site STAYS as narration (grill Q7, ratified — this task reads/parses workflow-template.js, never edits it).

// The reasons a land-phase prompt must NEVER emit (only merge-task floor prompts do); any one
// emitted by a land prompt would become a hard escalation reachable via landResult.status.
// done-unmet joined via precision-chain Task 2.3 (the done-when floor is merge-task-only, like its siblings);
// budget-uncited joined via D6 (the Budget-Raise floor is merge-task-only — its `status: 'budget-uncited'`
// literal outside the land block is routedMr's normalization, the only place the routed name is written).
const MERGE_TASK_FLOOR_ONLY = ['no-test', 'unpackaged', 'done-unmet', 'budget-uncited']
// The land-phase-reachable subset (Task 2.1 / spec §4 D8): every hard reason that can drive
// held:escalation at land-decision time — carried in `escalated[]` from the work/audit/merge phases
// (escalate/audit-blocked/conflict/dep-failed/gate-evidence/unrunnable-deps) or emitted by the land
// prompt itself (land_stale). It is exactly HARD_ESCALATION_REASONS minus the merge-task-floor reasons.
// late-defect (late-defects Task 3.1) joins it: the late-fix pass pushes it into `escalated[]` before the land decision.
const LAND_PHASE_REACHABLE = ['escalate', 'audit-blocked', 'conflict', 'land_stale', 'dep-failed', 'gate-evidence', 'unrunnable-deps', 'late-defect']

// The land-dispatch block: from the relandDiscrimination helper (which emits land_stale) through the end
// of the `if (landDecision === 'landed')` land-prompt branches. `block` = land-phase prompts; `outside`
// = the rest of the Workflow (merge-task prompts live here).
function landDispatchSlice() {
  const wf = readAsset('workflow-template.js')
  const start = wf.indexOf('const relandDiscrimination =')
  const end = wf.indexOf("} else if (landDecision === 'held:escalation')")
  assert.ok(start >= 0 && end > start, 'land-dispatch block anchors must resolve in workflow-template.js')
  return { block: wf.slice(start, end), outside: wf.slice(0, start) + wf.slice(end) }
}
// The status: literals the land prompts instruct the refiner to return (landResult.status / reLand.status
// — the exact values the `.includes(landResult.status)` check sees).
function landPhaseEmittedStatuses() {
  return uniqSort([...landDispatchSlice().block.matchAll(/status:\s*(['"])([a-z0-9:_-]+)\1/g)].map((m) => m[2]))
}

test('D8: the land phase emits exactly {landed, land_stale, gate_failed, error, submodule-pr} as status literals', () => {
  const emitted = landPhaseEmittedStatuses()
  assert.ok(emitted.length > 0, 'no status literals extracted from the land-dispatch block — the anchor rotted (non-vacuous guard)')
  assert.deepEqual(emitted, uniqSort(['landed', 'land_stale', 'gate_failed', 'error', 'submodule-pr']),
    'the land-phase-emitted status set drifted — a new land status must be classified for per-mode reachability before this pin is updated')
})

test('D8: no-test/unpackaged/done-unmet/budget-uncited are reachable from merge-task prompts but NOT from any land-phase prompt', () => {
  const { block, outside } = landDispatchSlice()
  for (const r of MERGE_TASK_FLOOR_ONLY) {
    const lit = new RegExp(`status:\\s*(['"])${r}\\1`)
    assert.ok(!lit.test(block),
      `a land-phase prompt emits status:'${r}' — it would become a hard escalation via HARD_ESCALATION_REASONS.includes(landResult.status); the shared array is REUSED intact (ADR 0005), never narrowed, so the guard must be here, not a comment`)
    assert.ok(lit.test(outside),
      `status:'${r}' is no longer emitted by any merge-task prompt — its HARD_ESCALATION_REASONS membership is now dead; re-check ADR 0005 before touching the shared array`)
  }
})

test('D8: the land-phase-reachable subset is HARD_ESCALATION_REASONS minus the merge-task-floor reasons', () => {
  // Partition pin: the shared array is exactly the land-phase-reachable subset ∪ the merge-task-floor set,
  // with no third class — a new HARD_ESCALATION_REASONS member fails this until its per-mode reachability
  // is classified into one bucket (this is what "pins the land-phase-reachable subset" means, spec §4 D8).
  assert.deepEqual(uniqSort(HARD_ESCALATION_REASONS), uniqSort([...LAND_PHASE_REACHABLE, ...MERGE_TASK_FLOOR_ONLY]))
  assert.deepEqual(uniqSort(HARD_ESCALATION_REASONS.filter((r) => !MERGE_TASK_FLOOR_ONLY.includes(r))), uniqSort(LAND_PHASE_REACHABLE))
  // Tie the parse to the `.includes(landResult.status)` mechanism: the ONLY hard reason a land prompt
  // directly emits is land_stale, and it is in the pinned subset.
  const landEmittedHard = landPhaseEmittedStatuses().filter((s) => HARD_ESCALATION_REASONS.includes(s))
  assert.deepEqual(landEmittedHard, ['land_stale'],
    'a land prompt now emits a hard-escalation status other than land_stale — confirm it is intended and add it to LAND_PHASE_REACHABLE')
  for (const r of landEmittedHard) assert.ok(LAND_PHASE_REACHABLE.includes(r), `land prompt emits hard reason '${r}' absent from LAND_PHASE_REACHABLE`)
})

// ---- D9: phase/task status-enum level-separation doc-contract (#639) ----
// The task-status enum (todo|working|audited|merged|escalated|blocked) and the landDecision enum are
// disjoint level-namespaces: 'merged' is the TASK terminal; 'landed'/'held:*' are PHASE-level only
// (phase-vs-task-status-enum-leakage). Both are sourced FRESH from schemas.md so the guard tracks enum
// growth (a new held:* member, etc.) with no hardcoded literal. It fails when a phase-level landDecision
// token appears in a task-level `status` equality/label context (or, vice-versa, a task token in a
// `landDecision` equality/assignment) across agents/*.md + schemas.md. Anchored on status/landDecision
// EQUALITY or the issue-label form — NOT a bare word — so it does not false-trip on war-worker.md's
// "dep task's landed SHA" narration, nor on the refiner's legitimate MergeResult `status: "landed"`
// returns (colon-space-quote object literals, which are neither equality nor label form).
// ponytail: known ceiling — pattern 1 drops equality hits whose captured receiver is in NARRATION_RECEIVERS
// (`mr` / `mergeResult`), so a legit MergeResult narration equality like `mr.status === 'landed'` no longer
// false-trips. Residuals: an UNLISTED narration receiver (`result.status === …`) and CHAINED narration
// (`result.mr.status === …`, whose inner receiver the lookbehind refuses) still false-trip until listed or
// reworded. Knob: extend NARRATION_RECEIVERS — never loosen the equality match itself.
const AGENTS_DIR = join(HERE, '../../../agents')
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function taskStatusEnumFromSchemas() {
  const line = readAsset('../references/schemas.md').split('\n').find((l) => /status:\s*"todo"\s*\|\s*"working"\s*\|\s*"audited"/.test(l))
  assert.ok(line, 'schemas.md task-status enum line (anchor: status: "todo"|"working"|"audited"…) not found')
  return uniqSort([...line.matchAll(/"([a-z][a-z-]*)"/g)].map((m) => m[1]))
}
function landDecisionEnumFromSchemas() {
  const line = readAsset('../references/schemas.md').split('\n').find((l) => l.includes('landDecision:') && l.includes('|'))
  assert.ok(line, 'schemas.md landDecision enum line (anchor: landDecision: "…" | …) not found')
  return uniqSort([...line.matchAll(/"(landed|held:[a-z-]+)"/g)].map((m) => m[1]))
}

// Narration receivers whose equality-form `<recv>.status === …` is legit MergeResult narration, not a leak
// (`mr` / `mergeResult`); pattern 1 drops equality hits captured on these. Narrow by design — an unlisted
// or chained receiver still flags (fail-toward-flagging). Extend this list, never loosen the equality match.
const NARRATION_RECEIVERS = ['mr', 'mergeResult']

// Enum-level leak detector over one text blob. phaseOnly = landDecision tokens ∉ task-status enum;
// taskOnly = task-status tokens ∉ landDecision enum. Both derived fresh, so the guard follows enum growth.
function detectEnumLeaks(text, phaseOnly, taskOnly) {
  const hits = []
  const patterns = [
    // a phase-level landDecision token used as a task-level `status` value (equality)… optional dotted
    // receiver at m[1] (token at m[2]); the (?<![\w$.]) boundary refuses a receiver preceded by a dot, so a
    // chained path (result.mr.status) can't capture `mr` — the group fails and the hit surfaces flagging.
    [new RegExp(`(?:(?<![\\w$.])([A-Za-z_$][\\w$]*)\\.)?\\bstatus\\s*===?\\s*['"\\\`]?(${phaseOnly.map(reEsc).join('|')})\\b`, 'g'), 'phase-token-in-status-equality'],
    // …or as a task-level `status:` issue-label
    [new RegExp(`\\bstatus:(${phaseOnly.map(reEsc).join('|')})\\b`, 'g'), 'phase-token-as-status-label'],
    // vice-versa: a task-level status token used in a landDecision equality/assignment
    [new RegExp(`\\blandDecision\\s*(?:===?|:)\\s*['"\\\`]?(${taskOnly.map(reEsc).join('|')})\\b`, 'g'), 'task-token-in-landDecision'],
  ]
  for (const [re, kind] of patterns) for (const m of text.matchAll(re)) {
    if (kind === 'phase-token-in-status-equality') {
      if (m[1] && NARRATION_RECEIVERS.includes(m[1])) continue  // allowlisted MergeResult narration receiver
      hits.push({ kind, token: m[2], match: m[0].trim() })
    } else {
      hits.push({ kind, token: m[1], match: m[0].trim() })
    }
  }
  return hits
}

test('D9: schemas.md sources disjoint task-status and landDecision enums (the leak-guard premise)', () => {
  const task = taskStatusEnumFromSchemas()
  const land = landDecisionEnumFromSchemas()
  assert.ok(task.length >= 6 && task.includes('working') && task.includes('audited'), 'task-status enum extraction grabbed the wrong line')
  assert.ok(land.length >= 7 && land.includes('landed'), 'landDecision enum extraction grabbed the wrong line')
  assert.deepEqual(task.filter((t) => land.includes(t)), [], 'task-status and landDecision enums must be level-disjoint (the premise of "phase-only" vs "task-only")')
})

test('D9: no phase/task status-enum leak across agents/*.md + schemas.md (current tree)', () => {
  const task = taskStatusEnumFromSchemas()
  const land = landDecisionEnumFromSchemas()
  const phaseOnly = land.filter((t) => !task.includes(t))
  const taskOnly = task.filter((t) => !land.includes(t))
  assert.ok(phaseOnly.length > 0 && taskOnly.length > 0, 'level-exclusive token sets must be non-empty for the guard to bite (non-vacuous)')
  const surfaces = readdirSync(AGENTS_DIR).filter((f) => f.endsWith('.md')).map((f) => ['agents/' + f, readFileSync(join(AGENTS_DIR, f), 'utf8')])
  surfaces.push(['schemas.md', readAsset('../references/schemas.md')])
  const leaks = []
  for (const [name, text] of surfaces) for (const h of detectEnumLeaks(text, phaseOnly, taskOnly)) leaks.push({ file: name, ...h })
  assert.deepEqual(leaks, [], `phase/task status-enum leak(s) found:\n${leaks.map((l) => `  ${l.file}: [${l.kind}] ${l.match}`).join('\n')}`)
})

test('D9: the leak-guard catches injected leaks and does not false-trip on narration', () => {
  const task = taskStatusEnumFromSchemas()
  const land = landDecisionEnumFromSchemas()
  const phaseOnly = land.filter((t) => !task.includes(t))
  const taskOnly = task.filter((t) => !land.includes(t))
  const bite = (s) => detectEnumLeaks(s, phaseOnly, taskOnly).length > 0
  // injected leaks — each MUST be caught (delete the detector ⇒ these fail: the guard's teeth)
  assert.ok(bite("a task whose `status === 'landed'` is treated as done"), 'phase token in a task-status equality must flag')
  assert.ok(bite('the issue label `status:held:escalation` on a task'), 'phase token as a task-status label must flag')
  assert.ok(bite("the phase `landDecision === 'merged'` was recorded"), 'task token in a landDecision equality must flag (vice-versa)')
  // must NOT false-trip — the spec §8 open-risk cases
  assert.ok(!bite("Resolve the dep submodule task's landed SHA from the ledger"), 'bare "landed SHA" narration (war-worker.md §deps) must not flag')
  assert.ok(!bite('On push success → return `status: "landed"` with the new working SHA'), 'a legitimate MergeResult `status: "landed"` return must not flag')
  assert.ok(!bite('status: "todo"|"running"|"landed"|"blocked"'), 'a phase-status enum union containing "landed" must not flag')
  // #813 — pattern 1's narration-receiver allowlist (NARRATION_RECEIVERS = mr/mergeResult): drop an equality
  // captured on a listed receiver, but stay narrow — unlisted and chained receivers still flag.
  assert.ok(!bite("the refiner branches on `mr.status === 'landed'` before advancing the tip"), '#813: an allowlisted MergeResult receiver (mr) equality must NOT flag')
  assert.ok(bite("a bare `status === 'landed'` check"), 'a receiver-less status equality must still flag')
  assert.ok(bite("`task.status === 'landed'` on the task object"), 'an unlisted receiver (task) must flag — the allowlist is narrow, not a dotted-receiver hole')
  assert.ok(bite("`result.mr.status === 'landed'` deep in a chain"), 'a chained receiver (result.mr) must flag — a real leak behind a chained path cannot ride the allowlist')
})
