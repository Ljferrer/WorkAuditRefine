import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dedupe, classify, verdict, summarize, allFindings } from './red-team-gate.mjs'

const F = (severity, extra = {}) => ({ severity, claim: 'c', planRef: 'Task 1', ...extra })

test('verdict CLEARED on no findings', () => {
  assert.equal(verdict([]), 'CLEARED')
})

test('verdict CLEARED-WITH-NOTES on minors only', () => {
  assert.equal(verdict([F('Minor')]), 'CLEARED-WITH-NOTES')
})

test('verdict BLOCKED on a Major', () => {
  assert.equal(verdict([F('Major')]), 'BLOCKED')
})

test('verdict BLOCKED on a Critical', () => {
  assert.equal(verdict([F('Critical')]), 'BLOCKED')
})

test('verdict BLOCKED on a needsDecision even at Minor severity', () => {
  assert.equal(verdict([F('Minor', { needsDecision: true })]), 'BLOCKED')
})

test('classify buckets by severity and needsDecision', () => {
  const c = classify([
    F('Critical'), F('Major'), F('Minor'),
    F('Minor', { needsDecision: true, planRef: 'Task 2' }),
  ])
  assert.equal(c.blockers.length, 2)
  assert.equal(c.needsDecision.length, 1)
  assert.equal(c.minors.length, 1)
})

test('dedupe drops identical findings', () => {
  assert.equal(dedupe([F('Major'), F('Major')]).length, 1)
})

test('dedupe keeps distinct planRefs', () => {
  assert.equal(dedupe([F('Major'), F('Major', { planRef: 'Task 9' })]).length, 2)
})

test('allFindings flattens probe results and tags the probe', () => {
  const results = [
    { probe: 'x', findings: [F('Major')] },
    { probe: 'y', findings: [F('Minor')] },
    { probe: 'z', findings: [] },
  ]
  assert.equal(allFindings(results).length, 2)
  assert.equal(allFindings(results)[0].probe, 'x')
})

test('summarize counts techniques and statuses', () => {
  const s = summarize([
    { technique: 'executed', status: 'pass' },
    { technique: 'analyzed', status: 'fail' },
    { technique: 'analyzed', status: 'warn' },
  ])
  assert.equal(s.probes, 3)
  assert.equal(s.executed, 1)
  assert.equal(s.analyzed, 2)
  assert.equal(s.pass, 1)
  assert.equal(s.fail, 1)
  assert.equal(s.warn, 1)
})

import { normalizeTitle, isOnTarget } from './red-team-gate.mjs'

const FP = { absPath: '/repo/docs/plans/p.md', titleLine: '# My Plan', tokens: ['## A', '## B'] }
const anchor = (over = {}) => ({ resolved_path: '/repo/docs/plans/p.md', plan_title: '# My Plan', ...over })

test('normalizeTitle strips leading #, collapses whitespace, lowercases', () => {
  assert.equal(normalizeTitle('#  My   Plan '), normalizeTitle('my plan'))
  assert.equal(normalizeTitle('## My Plan'), 'my plan')
})

test('isOnTarget true when title matches and path is absolute under repo', () => {
  assert.equal(isOnTarget({ read_anchor: anchor() }, FP, '/repo'), true)
})

test('isOnTarget false when the attested title is a different plan (the drift signal)', () => {
  assert.equal(isOnTarget({ read_anchor: anchor({ plan_title: '# OmniEMR Section B' }) }, FP, '/repo'), false)
})

test('isOnTarget false when resolved_path is outside repo', () => {
  assert.equal(isOnTarget({ read_anchor: anchor({ resolved_path: '/other/docs/plans/p.md' }) }, FP, '/repo'), false)
})

test('isOnTarget false when resolved_path is not absolute', () => {
  assert.equal(isOnTarget({ read_anchor: anchor({ resolved_path: 'docs/plans/p.md' }) }, FP, '/repo'), false)
})

test('isOnTarget false when read_anchor is missing (required attestation absent)', () => {
  assert.equal(isOnTarget({ findings: [] }, FP, '/repo'), false)
})

test('isOnTarget true (back-compat) when no fingerprint is supplied', () => {
  assert.equal(isOnTarget({ findings: [] }, null, null), true)
})

import { classifyCoverage, isIncomplete } from './red-team-gate.mjs'

const onResult = (probe, findings = []) =>
  ({ probe, technique: 'analyzed', status: 'pass', read_anchor: anchor(), findings })
const offResult = (probe) =>
  ({ probe, technique: 'analyzed', status: 'pass', read_anchor: anchor({ plan_title: '# Wrong Plan' }), findings: [F('Major')] })
const droppedMarker = (probe) => ({ probe, dropped: true })

test('classifyCoverage splits on-target / off-target / dropped', () => {
  const c = classifyCoverage(
    [onResult('a'), offResult('b'), droppedMarker('c')], 3, FP, '/repo')
  assert.deepEqual(c.onTarget.map(r => r.probe), ['a'])
  assert.deepEqual(c.offTarget, ['b'])
  assert.deepEqual(c.dropped, ['c'])
  assert.equal(c.ran, 2)
  assert.equal(c.expected, 3)
})

test('isIncomplete true when a probe is off-target', () => {
  assert.equal(isIncomplete(classifyCoverage([onResult('a'), offResult('b')], 2, FP, '/repo')), true)
})

test('isIncomplete true when a probe was dropped', () => {
  assert.equal(isIncomplete(classifyCoverage([onResult('a'), droppedMarker('b')], 2, FP, '/repo')), true)
})

test('isIncomplete true when fewer probes ran than expected', () => {
  assert.equal(isIncomplete(classifyCoverage([onResult('a')], 3, FP, '/repo')), true)
})

test('isIncomplete false on full on-target coverage', () => {
  assert.equal(isIncomplete(classifyCoverage([onResult('a'), onResult('b')], 2, FP, '/repo')), false)
})

// --- verdict with coverage (the F1/F2/F3 regressions) ---
test('verdict INCOMPLETE when an off-target probe is present, never CLEARED (F1/F3)', () => {
  const cov = classifyCoverage([onResult('a'), offResult('b')], 2, FP, '/repo')
  assert.equal(verdict(allFindings(cov.onTarget), cov), 'INCOMPLETE')
})

test('verdict INCOMPLETE when a probe was dropped, never CLEARED (F2)', () => {
  const cov = classifyCoverage([onResult('a'), droppedMarker('b')], 2, FP, '/repo')
  assert.equal(verdict(allFindings(cov.onTarget), cov), 'INCOMPLETE')
})

test('off-target findings are discarded — they never reach classify/verdict', () => {
  const cov = classifyCoverage([onResult('a'), offResult('b')], 2, FP, '/repo')
  // offResult carried a Major; because it is off-target it must not appear in on-target findings.
  assert.equal(allFindings(cov.onTarget).length, 0)
})

test('verdict CLEARED on full on-target coverage with no findings (preserves today)', () => {
  const cov = classifyCoverage([onResult('a'), onResult('b')], 2, FP, '/repo')
  assert.equal(verdict(allFindings(cov.onTarget), cov), 'CLEARED')
})

test('verdict BLOCKED on full coverage with an on-target Major (non-pass probe)', () => {
  // onResult hardcodes status:'pass' — a pass-probe Major is now CLEARED (the new filter).
  // Use a raw fail-status probe to carry the Major so the test asserts BLOCKED for a genuine defect.
  const failProbe = { probe: 'a', technique: 'analyzed', status: 'fail', read_anchor: anchor(), findings: [F('Major')] }
  const cov = classifyCoverage([failProbe, onResult('b')], 2, FP, '/repo')
  assert.equal(verdict(allFindings(cov.onTarget), cov), 'BLOCKED')
})

test('verdict back-compat: no coverage arg behaves as today', () => {
  assert.equal(verdict([F('Major')]), 'BLOCKED')
  assert.equal(verdict([]), 'CLEARED')
})

test('summarize with coverage reports expected / onTarget / offTarget / dropped', () => {
  const cov = classifyCoverage([onResult('a'), offResult('b'), droppedMarker('c')], 3, FP, '/repo')
  const s = summarize(cov.onTarget, cov)
  assert.equal(s.expected, 3)
  assert.equal(s.onTarget, 1)
  assert.deepEqual(s.offTarget, ['b'])
  assert.deepEqual(s.dropped, ['c'])
})

// --- T2.1: probeStatus threading + status-aware classify ---

test('allFindings threads probeStatus from parent probe', () => {
  const results = [{ probe: 'x', status: 'pass', findings: [F('Critical')] }]
  assert.equal(allFindings(results)[0].probeStatus, 'pass')
})

test('Critical from a pass probe → NOT a blocker (CLEARED)', () => {
  const findings = allFindings([{ probe: 'x', status: 'pass', findings: [F('Critical')] }])
  assert.equal(classify(findings).blockers.length, 0)
  assert.equal(verdict(findings), 'CLEARED')
})

test('Critical from a fail probe → IS a blocker (BLOCKED)', () => {
  const findings = allFindings([{ probe: 'x', status: 'fail', findings: [F('Critical')] }])
  assert.equal(classify(findings).blockers.length, 1)
  assert.equal(verdict(findings), 'BLOCKED')
})

test('needsDecision from a pass probe → still BLOCKED', () => {
  const findings = allFindings([{ probe: 'x', status: 'pass', findings: [F('Minor', { needsDecision: true })] }])
  assert.equal(classify(findings).needsDecision.length, 1)
  assert.equal(verdict(findings), 'BLOCKED')
})

test('bare Major (no probeStatus) → back-compat still BLOCKED', () => {
  // F() creates a finding with no probeStatus; undefined !== 'pass' so it must block.
  assert.equal(verdict([F('Major')]), 'BLOCKED')
})

// --- T2 (#311, gate-side): severity-less findings routed to needsDecision, not dropped ---

test('severity-less finding on a fail probe → needsDecision + BLOCKED (not silently dropped)', () => {
  const findings = allFindings([
    { probe: 'x', status: 'fail', findings: [{ file: 'a.js', line: 1, summary: 'no severity here' }] },
  ])
  assert.equal(classify(findings).needsDecision.length, 1)
  assert.equal(verdict(findings), 'BLOCKED')
})

test('severity-less finding on a pass probe → NOT a blocker, does not force BLOCKED (preserves #50)', () => {
  const findings = allFindings([
    { probe: 'x', status: 'pass', findings: [{ file: 'a.js', line: 1, summary: 'no severity here' }] },
  ])
  assert.equal(classify(findings).blockers.length, 0)
  assert.equal(classify(findings).needsDecision.length, 0)
  assert.notEqual(verdict(findings), 'BLOCKED')
})

test('two DISTINCT severity-less findings on a fail probe → TWO needsDecision entries (not deduped to one)', () => {
  const findings = allFindings([
    { probe: 'x', status: 'fail', findings: [
      { file: 'a.js', line: 1, summary: 'first malformed' },
      { file: 'b.js', line: 2, summary: 'second malformed' },
    ] },
  ])
  assert.equal(classify(findings).needsDecision.length, 2)
})

// --- T2 (#587): unwrapEnvelope unit + main() CLI refusal + step-4 doc lock ---

import { unwrapEnvelope } from './red-team-gate.mjs'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const GATE = path.join(__dirname, 'red-team-gate.mjs')
const repoRoot = path.resolve(__dirname, '../../..')

function runGate(args, input) {
  return spawnSync(process.execPath, [GATE, ...args], { input, encoding: 'utf8' })
}

// --- unwrapEnvelope (End-state 5: five cases) ---

test('unwrapEnvelope returns .result for the harness task-output envelope shape', () => {
  const payload = { probeResults: [{ probe: 'a' }], expected: 1 }
  assert.deepEqual(unwrapEnvelope({ result: payload }), payload)
})

test('unwrapEnvelope returns a direct object (its own probeResults) unchanged', () => {
  const direct = { probeResults: [{ probe: 'a' }] }
  assert.equal(unwrapEnvelope(direct), direct)
})

test('unwrapEnvelope returns an array unchanged', () => {
  const arr = [{ probe: 'a' }]
  assert.equal(unwrapEnvelope(arr), arr)
})

test('unwrapEnvelope: a top-level probeResults wins over a nested .result', () => {
  const both = { probeResults: [{ probe: 'top' }], result: { probeResults: [{ probe: 'nested' }] } }
  assert.equal(unwrapEnvelope(both), both)
})

test('unwrapEnvelope does NOT unwrap when .result is not an object-with-probeResults (falls to floor)', () => {
  const noProbes = { result: { fingerprint: {} } }
  assert.equal(unwrapEnvelope(noProbes), noProbes)
  const resultIsArray = { result: [{ probe: 'a' }] }
  assert.equal(unwrapEnvelope(resultIsArray), resultIsArray)
})

// --- CLI: main() refusal + unwrap (the only layer where main()'s exit/stderr is observable) ---

// One status:'fail' Critical probe whose read_anchor matches the fingerprint. Fidelity is
// load-bearing: an invalid anchor or ran < expected would yield INCOMPLETE, not BLOCKED.
const FP587 = { absPath: '/repo/docs/plans/p.md', titleLine: '# My Plan', tokens: ['## A'] }
const failCritical = {
  probe: 'x', kind: 'bespoke', technique: 'analyzed', status: 'fail',
  read_anchor: { resolved_path: '/repo/docs/plans/p.md', plan_title: '# My Plan' },
  findings: [{ severity: 'Critical', claim: 'boom', planRef: 'Task 1' }],
}

test('CLI: envelope wrapping the full scaffold return with a fail Critical → exit 0, BLOCKED, probe counted (#587 repro inverted)', () => {
  const envelope = { result: {
    plan: '/repo/docs/plans/p.md', repo: '/repo', fingerprint: FP587,
    provision: [], expected: 1, probeResults: [failCritical],
  } }
  const r = runGate(['--stdin'], JSON.stringify(envelope))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.verdict, 'BLOCKED')
  assert.ok(out.summary.probes >= 1, `expected probes >= 1, got ${out.summary.probes}`)
})

test('CLI: coverage-null envelope (no fingerprint/expected) with the same fail Critical → still BLOCKED', () => {
  const r = runGate(['--stdin'], JSON.stringify({ result: { probeResults: [failCritical] } }))
  assert.equal(r.status, 0, r.stderr)
  assert.equal(JSON.parse(r.stdout).verdict, 'BLOCKED')
})

for (const [label, input] of [
  ['empty object', {}],
  ['empty-result envelope', { result: {} }],
  ['empty array', []],
]) {
  test(`CLI: zero-probe input via --stdin (${label}) → non-zero exit, zero-probe stderr, no verdict on stdout`, () => {
    const r = runGate(['--stdin'], JSON.stringify(input))
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /zero[- ]probe|0 probes?/i)
    assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
  })
}

test('CLI: zero-probe input via the file argument (not --stdin) → same refusal (mode-independent)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'red-team-gate-'))
  const file = path.join(dir, 'empty.json')
  fs.writeFileSync(file, JSON.stringify({ result: {} }))
  const r = runGate([file])
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /zero[- ]probe|0 probes?/i)
  assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
})

// --- Step-4 doc lock (read the SKILL.md from repoRoot, per campaign-ledger.test.mjs idiom) ---

test('SKILL.md step 4 names both accepted input shapes, the .result unwrap, and the zero-probe refusal', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'skills/red-team/SKILL.md'), 'utf8')
  assert.match(md, /task-output/i)
  assert.match(md, /\.result/)
  assert.match(md, /zero[- ]probe|0 probes?/i)
})

// --- T1.2 (D3): deliverable-absence findings are never blockers (gate stays pure) ---

// A finding whose "absent" referent is the plan's own expected deliverable, tagged by the probe.
const DA = (over = {}) => ({ severity: 'Critical', claim: 'adds absent symbol', planRef: 'Task 1', deliverableAbsence: true, ...over })

test('D3: a Critical deliverableAbsence finding is absent from blockers (end state 3)', () => {
  const findings = allFindings([{ probe: 'claims-vs-reality', status: 'fail', findings: [DA()] }])
  const c = classify(findings)
  assert.equal(c.blockers.length, 0, 'deliverable-absence must not be a blocker')
  assert.notEqual(verdict(findings), 'BLOCKED', 'verdict must not be BLOCKED on a deliverable-absence alone')
})

test('D3: deliverableAbsence excludes from blockers regardless of probe status', () => {
  for (const status of ['fail', 'warn', undefined]) {
    const findings = allFindings([{ probe: 'p', status, findings: [DA()] }])
    assert.equal(classify(findings).blockers.length, 0, `status=${status} deliverable-absence must not block`)
  }
})

test('D3: a deliverableAbsence finding surfaces as a Minor note (not silently dropped)', () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [DA()] }])
  assert.equal(classify(findings).minors.length, 1)
  assert.equal(verdict(findings), 'CLEARED-WITH-NOTES')
})

test('D3: keys on the TYPED flag only — the SAME finding WITHOUT the flag still blocks (delete-and-trace)', () => {
  const withFlag = allFindings([{ probe: 'p', status: 'fail', findings: [DA()] }])
  const noFlag = allFindings([{ probe: 'p', status: 'fail', findings: [DA({ deliverableAbsence: undefined })] }])
  assert.equal(classify(withFlag).blockers.length, 0)
  assert.equal(classify(noFlag).blockers.length, 1, 'without the flag the identical Critical is a genuine blocker')
})

test('D3: deliverableAbsence:false is honored as untagged (only ===true demotes)', () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [DA({ deliverableAbsence: false })] }])
  assert.equal(classify(findings).blockers.length, 1)
})

// End state 4: the synthetic 16-false-findings regression. An impl-plan claims-vs-reality run
// grades every not-yet-built deliverable Critical; each carries deliverableAbsence:true → the
// verdict is NOT BLOCKED purely on those absence counts.
test('end state 4: 16 deliverable-absence Criticals from an impl-plan run → verdict NOT BLOCKED', () => {
  const absences = Array.from({ length: 16 }, (_, i) =>
    DA({ planRef: `Task ${i + 1}`, claim: `adds absent symbol #${i + 1}` }))
  const findings = allFindings([{ probe: 'claims-vs-reality', status: 'fail', findings: absences }])
  assert.equal(classify(findings).blockers.length, 0)
  assert.notEqual(verdict(findings), 'BLOCKED')
})

// --- Task 1.1 (#807): envGap findings are never blockers (gate demotes; gate stays pure) -------
// Mirrors the D3 deliverableAbsence suite shape. An env-gap finding records a PROVISION-STEP failure
// (the sandbox setup broke), not a defect in the artifact under test — the gate demotes it to a Minor.
const EG = (over = {}) => ({ severity: 'Critical', claim: 'provision failed', planRef: 'Task 1', envGap: true, ...over })

test('1a: a Critical envGap finding is absent from blockers (end state 1a)', () => {
  const findings = allFindings([{ probe: 'executable-proof', status: 'fail', findings: [EG()] }])
  const c = classify(findings)
  assert.equal(c.blockers.length, 0, 'env-gap must not be a blocker')
  assert.notEqual(verdict(findings), 'BLOCKED', 'verdict must not be BLOCKED on an env-gap alone')
})

test('1a: envGap excludes from blockers regardless of probe status', () => {
  for (const status of ['fail', 'warn', undefined]) {
    const findings = allFindings([{ probe: 'p', status, findings: [EG()] }])
    assert.equal(classify(findings).blockers.length, 0, `status=${status} env-gap must not block`)
  }
})

test('1b: an envGap finding surfaces as a Minor note (never silently dropped)', () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG()] }])
  assert.equal(classify(findings).minors.length, 1)
  assert.equal(verdict(findings), 'CLEARED-WITH-NOTES')
})

test('1c: a severity-less envGap note on a non-pass probe lands in minors, NOT needsDecision (deleting the envGap demotion branch reds it)', () => {
  // The edit that reds this case is DELETING the envGap demotion branch in classify(), NOT moving it:
  // a severity-less finding is not in KNOWN_SEVERITIES (includes() is false for undefined), so it
  // never early-returns at that membership check — the envGap demotion holds at any executable
  // position ahead of classify()'s final force-promotion return, and relocating it past
  // KNOWN_SEVERITIES leaves this case green. Delete the branch and the note falls through to
  // force-promotion (needsDecision:1, minors:0).
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ severity: undefined, claim: undefined })] }])
  const c = classify(findings)
  assert.equal(c.needsDecision.length, 0, 'a severity-less env-gap note must NOT be force-promoted to needsDecision')
  assert.equal(c.minors.length, 1, 'it lands in minors — the envGap branch runs ahead of the force-promotion')
  assert.notEqual(verdict(findings), 'BLOCKED')
})

test('1d: keys on the TYPED flag only — the SAME Critical WITHOUT the flag still blocks (delete-and-trace)', () => {
  const withFlag = allFindings([{ probe: 'p', status: 'fail', findings: [EG()] }])
  const noFlag = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ envGap: undefined })] }])
  assert.equal(classify(withFlag).blockers.length, 0)
  assert.equal(classify(noFlag).blockers.length, 1, 'without the flag the identical Critical is a genuine blocker')
})

test('1d: envGap:false is honored as untagged (only ===true demotes)', () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ envGap: false })] }])
  assert.equal(classify(findings).blockers.length, 1)
})

test("1d: a truthy non-boolean (envGap:'true' string) is untagged — only strict ===true demotes", () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ envGap: 'true' })] }])
  assert.equal(classify(findings).blockers.length, 1, "envGap:'true' (string) must NOT demote — the check is === true")
})

test('1e: a finding carrying BOTH deliverableAbsence:true AND envGap:true demotes to exactly one Minor', () => {
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ deliverableAbsence: true })] }])
  const c = classify(findings)
  assert.equal(c.blockers.length, 0)
  assert.equal(c.minors.length, 1, 'one Minor — both flags demote to the identical Minor, so the branch order is outcome-unobservable')
  assert.equal(verdict(findings), 'CLEARED-WITH-NOTES')
})

test('1f: envGap:true + agent-set needsDecision:true STILL blocks via the needsDecision bucket — BY DESIGN, do not "fix"', () => {
  // The demotion deliberately never clears needsDecision (parity with deliverableAbsence): an env-gap
  // note that self-declares an ambiguity stays user-owned and MUST still block. A future pass that
  // "fixes" this to CLEARED is a regression, not an improvement — leave it.
  const findings = allFindings([{ probe: 'p', status: 'fail', findings: [EG({ needsDecision: true })] }])
  const c = classify(findings)
  assert.equal(c.needsDecision.length, 1, 'the env-gap note still lands in needsDecision')
  assert.equal(c.blockers.length, 0, 'not via blockers — severity is demoted to Minor; it blocks via the needsDecision bucket')
  assert.equal(verdict(findings), 'BLOCKED', 'a self-declared ambiguity blocks even on an env-gap note')
})

test('1g: two severity-less env-gap notes from TWO probes both survive dedupe → two minors; from ONE probe collapse to one (fallback-key probe component)', () => {
  const note = { envGap: true, file: 'setup.sh', line: 3, summary: 'pnpm install failed' } // severity-less, claim-less
  // Two DIFFERENT probes filing the identical env-gap note — must NOT collapse (a silent cross-probe drop).
  const twoProbes = allFindings([
    { probe: 'executable-proof', status: 'warn', findings: [note] },
    { probe: 'ff-topology', status: 'warn', findings: [{ ...note }] },
  ])
  assert.equal(dedupe(twoProbes).length, 2, 'two probes → the leading `probe` key component keeps both')
  assert.equal(classify(twoProbes).minors.length, 2, 'both surface as minors')
  // The SAME two notes from ONE probe are a genuine dupe — still collapse to one (#311 intent preserved).
  const oneProbe = allFindings([
    { probe: 'executable-proof', status: 'warn', findings: [note, { ...note }] },
  ])
  assert.equal(dedupe(oneProbe).length, 1, 'one probe, identical notes → collapse to one (genuine dupe)')
  assert.equal(classify(oneProbe).minors.length, 1)
})

// --- T1.2 (D7): drift-guard pin — pass is the ONLY demoting status + two-contract sentence ---

test('D7(a): the ONLY probe status that demotes a Critical/Major is "pass" (demoting set is exactly {pass})', () => {
  // Delete-and-trace over the status space: only literal "pass" may demote a Critical out of blockers.
  for (const status of ['fail', 'warn', 'error', undefined, null, '']) {
    const findings = allFindings([{ probe: 'p', status, findings: [F('Critical')] }])
    assert.equal(classify(findings).blockers.length, 1, `status=${JSON.stringify(status)} must still block`)
  }
  const passFindings = allFindings([{ probe: 'p', status: 'pass', findings: [F('Critical')] }])
  assert.equal(classify(passFindings).blockers.length, 0, 'a pass-status Critical is demoted out of blockers')
})

test('D7(b): the two-contract sentence is pinned in BOTH workflow-scaffold.js and lenses.md', () => {
  const scaffold = fs.readFileSync(path.join(__dirname, 'workflow-scaffold.js'), 'utf8')
  const lenses = fs.readFileSync(path.join(__dirname, '../references/lenses.md'), 'utf8')
  // Anchor on quote-free phrases (the recorded anchor-fragility lesson: never pin a byte literal
  // containing a quote mark — a quote-style normalization on either surface would false-trip it).
  for (const [name, text] of [['workflow-scaffold.js', scaffold], ['references/lenses.md', lenses]]) {
    assert.match(text, /clean probe returns/, `${name} lost the probe-side contract (a clean probe returns pass/empty)`)
    assert.match(text, /warn\/fail\/absent/, `${name} lost the gate-side contract (warn/fail/absent still blocks)`)
    assert.match(text, /demotes/, `${name} lost the gate-side demotion contract (only pass demotes)`)
  }
})

// --- Task 1 (#1257): the adjudicated arm — a typed flag read by verdict() ONLY ----------------
// A blocker the Lead patched and rowed in the report's adjudication table but did NOT re-verify
// with a re-run probe. It is STAMPED, never removed: it stays in `blockers` so the report still
// shows it, and only verdict() reads the flag. Mirrors the DA/EG typed-flag suite shape.
const ADJ = (over = {}) => ({ severity: 'Critical', claim: 'patched at grill time', planRef: 'Task 1', adjudicated: true, ...over })
// One non-pass probe carrying the given findings — the shape the fixture cases below share (the
// back-compat table and the paired-coverage pin build their own inputs).
const openFindings = (...findings) => allFindings([{ probe: 'p', status: 'fail', findings }])

test('adj: every blocker carries the flag → the adjudicated verdict, and classify() still lists them', () => {
  const findings = openFindings(ADJ(), ADJ({ severity: 'Major', planRef: 'Task 2' }))
  assert.equal(classify(findings).blockers.length, 2, 'bucketing is unchanged — the report must still show adjudicated blockers')
  assert.equal(verdict(findings), 'ADJUDICATED')
})

test('adj: one unadjudicated blocker beside adjudicated ones → BLOCKED', () => {
  const findings = openFindings(ADJ(), ADJ({ adjudicated: undefined, planRef: 'Task 2' }))
  assert.equal(verdict(findings), 'BLOCKED')
})

test('adj: an adjudicated needsDecision settles the gate via the needsDecision bucket', () => {
  const findings = openFindings(ADJ({ severity: 'Minor', needsDecision: true }))
  const c = classify(findings)
  assert.equal(c.blockers.length, 0, 'severity Minor — it is in the union via needsDecision, not blockers')
  assert.equal(c.needsDecision.length, 1)
  assert.equal(verdict(findings), 'ADJUDICATED')
})

test('adj: an UNadjudicated needsDecision holds the gate at BLOCKED even beside adjudicated blockers', () => {
  const findings = openFindings(ADJ(), { severity: 'Minor', claim: 'open question', planRef: 'Task 3', needsDecision: true })
  assert.equal(verdict(findings), 'BLOCKED')
})

test('adj: zero blockers + an ADJUDICATED Minor note → CLEARED-WITH-NOTES, never the adjudicated verdict', () => {
  // The Minor carries the flag deliberately (red-team adjudication 6): worded WITHOUT it this pin
  // is vacuous — an implementation that reads the flag over ALL findings instead of the
  // blockers+needsDecision union passes it, and then a zero-blocker run reports the adjudicated
  // verdict. With the flag on the Minor, that implementation is red here.
  const findings = openFindings(ADJ({ severity: 'Minor' }))
  assert.equal(classify(findings).blockers.length, 0)
  assert.equal(classify(findings).minors.length, 1)
  assert.equal(verdict(findings), 'CLEARED-WITH-NOTES')
})

test('adj: adjudicated blockers + an UNSTAMPED Minor note → still adjudicated (minors are never scanned)', () => {
  // Red-team adjudication 10: the sibling fixture above is not enough on its own. An
  // implementation gated on the union but running the unadjudicated scan over the union PLUS the
  // minors passes every other pin here and the standing suite, while making the arm unreachable in
  // practice — real reports routinely carry Minor notes and the Lead stamps only
  // blockers/needsDecision, so one unstamped note would pin the run at BLOCKED forever.
  const findings = openFindings(ADJ(), { severity: 'Minor', claim: 'unstamped note', planRef: 'Task 9' })
  assert.equal(classify(findings).minors.length, 1, 'the unstamped note is a live Minor, not swallowed')
  assert.equal(verdict(findings), 'ADJUDICATED')
})

test("adj: strict === true — the string 'true' and false are both untagged (delete-and-trace)", () => {
  assert.equal(verdict(openFindings(ADJ())), 'ADJUDICATED')
  assert.equal(verdict(openFindings(ADJ({ adjudicated: 'true' }))), 'BLOCKED', "a truthy non-boolean must not settle the gate — the check is === true")
  assert.equal(verdict(openFindings(ADJ({ adjudicated: false }))), 'BLOCKED')
  assert.equal(verdict(openFindings(ADJ({ adjudicated: undefined }))), 'BLOCKED', 'the identical Critical without the flag is a genuine open blocker')
})

test('adj: no flag anywhere → the pre-change verdict table, unchanged', () => {
  // Deliberately the OLD table: a finding set carrying no flag must land exactly where it lands
  // today, so the new arm is reachable only by an explicit stamp.
  assert.equal(verdict([]), 'CLEARED')
  assert.equal(verdict([F('Minor')]), 'CLEARED-WITH-NOTES')
  assert.equal(verdict([F('Major')]), 'BLOCKED')
  assert.equal(verdict([F('Critical')]), 'BLOCKED')
  assert.equal(verdict([F('Minor', { needsDecision: true })]), 'BLOCKED')
  const cov = classifyCoverage([onResult('a'), droppedMarker('b')], 2, FP, '/repo')
  assert.equal(verdict(allFindings(cov.onTarget), cov), 'INCOMPLETE')
})

test('adj: a coverage gap outranks the adjudicated arm — the SAME finding set settles both ways', () => {
  const adjudicatedProbe = {
    probe: 'a', technique: 'analyzed', status: 'fail', read_anchor: anchor(), findings: [ADJ()],
  }
  const complete = classifyCoverage([adjudicatedProbe], 1, FP, '/repo')
  const incomplete = classifyCoverage([adjudicatedProbe, droppedMarker('b')], 2, FP, '/repo')
  // ONE finding set, piped through verdict() twice. The adjudicated blocker rides an ON-TARGET
  // probe under both coverage objects — the gap is a second, DROPPED probe — so neither read can
  // pass vacuously by discarding the blocker as off-target, and the pair reds under any wrong
  // precedence order (the incomplete read would settle on the adjudicated arm instead).
  const findings = allFindings(complete.onTarget)
  assert.equal(classify(findings).blockers.length, 1, 'the adjudicated blocker survives into both reads')
  assert.deepEqual(allFindings(incomplete.onTarget), findings)
  assert.equal(verdict(findings, incomplete), 'INCOMPLETE')
  assert.equal(verdict(findings, complete), 'ADJUDICATED')
})

import { routeUpstream } from './red-team-gate.mjs'

// --- Task 4.1 (loop-breaker): rounds/roundLimit echo + routeUpstream arithmetic ---------------
// Pure arithmetic over the existing typed buckets. Both arms key on the UNSTAMPED subset
// (adjudicated !== true, F3), so routeUpstream: true only ever accompanies a BLOCKED verdict.

test('routeUpstream arm 1: rounds >= roundLimit with an unstamped blocker open → true (verdict BLOCKED)', () => {
  const findings = openFindings(F('Critical'))
  assert.equal(verdict(findings), 'BLOCKED')
  assert.equal(routeUpstream(findings, 3, 3), true)
  // D6 (#1347 F4): discriminate the union at rounds 1 / roundLimit 1, where arm 2 (rounds >= 2)
  // cannot mask a blockers-only mutation of `open`.
  assert.equal(routeUpstream(openFindings(F('Minor', { needsDecision: true })), 1, 1), true,
    'arm 1 keys on the blockers+needsDecision UNION — a needsDecision-only open set must route at rounds 1 / roundLimit 1')
})

test('routeUpstream arm 2: an unstamped needsDecision at rounds >= 2 routes even BELOW the limit', () => {
  const findings = openFindings(F('Minor', { needsDecision: true }))
  assert.equal(routeUpstream(findings, 2, 5), true)
})

test('routeUpstream arm 2 precision: an unstamped BLOCKER below the limit does NOT route at rounds >= 2', () => {
  // Arm 2 keys on the needsDecision bucket only — a plain blocker waits for the general limit.
  assert.equal(routeUpstream(openFindings(F('Critical')), 2, 5), false)
})

test('routeUpstream false below both thresholds', () => {
  assert.equal(routeUpstream(openFindings(F('Minor', { needsDecision: true })), 1, 3), false)
  assert.equal(routeUpstream(openFindings(F('Critical')), 2, 3), false)
})

test('routeUpstream keys on the UNSTAMPED subset (F3): a stamped-out set never routes at any rounds', () => {
  const findings = openFindings(ADJ(), ADJ({ severity: 'Minor', needsDecision: true, planRef: 'Task 2' }))
  assert.equal(verdict(findings), 'ADJUDICATED')
  assert.equal(routeUpstream(findings, 9, 3), false, 'a stamped-out ADJUDICATED run never routes upstream')
})

test('routeUpstream: one unstamped needsDecision beside stamped blockers still routes (the subset is per-finding)', () => {
  const findings = openFindings(ADJ(), { severity: 'Minor', claim: 'open question', planRef: 'Task 3', needsDecision: true })
  assert.equal(verdict(findings), 'BLOCKED')
  assert.equal(routeUpstream(findings, 2, 9), true)
})

test('routeUpstream: absent rounds/roundLimit disable their arms (undefined comparisons are false)', () => {
  const blocked = openFindings(F('Critical'))
  assert.equal(routeUpstream(blocked, undefined, undefined), false)
  assert.equal(routeUpstream(blocked, 9, undefined), false, 'no limit → the limit arm cannot fire')
  assert.equal(routeUpstream(openFindings(F('Minor', { needsDecision: true })), 2, undefined), true,
    'the needsDecision arm needs only rounds')
})

test('routeUpstream: INCOMPLETE outranks — a coverage gap never routes upstream (the invariant holds under every verdict)', () => {
  // An unstamped Critical rides an ON-TARGET probe; the gap is a second, DROPPED probe. The bare
  // formula alone would fire here (rounds >= limit, unstamped blocker open) — only the
  // isIncomplete guard holds routing back, keeping routeUpstream: true ⇒ BLOCKED unconditional.
  const failProbe = { probe: 'a', technique: 'analyzed', status: 'fail', read_anchor: anchor(), findings: [F('Critical')] }
  const cov = classifyCoverage([failProbe, droppedMarker('b')], 2, FP, '/repo')
  const findings = allFindings(cov.onTarget)
  assert.equal(verdict(findings, cov), 'INCOMPLETE')
  assert.equal(classify(findings).blockers.length, 1, 'an unstamped blocker IS open — only the coverage gap holds routing back')
  assert.equal(routeUpstream(findings, 9, 3, cov), false)
})

test('routeUpstream ⇒ BLOCKED invariant: sweep every verdict arm at rounds far past the limit', () => {
  const failProbe = { probe: 'a', technique: 'analyzed', status: 'fail', read_anchor: anchor(), findings: [F('Critical')] }
  const incompleteCov = classifyCoverage([failProbe, droppedMarker('b')], 2, FP, '/repo')
  const cases = [
    [[], null],                                                          // CLEARED
    [openFindings(F('Minor')), null],                                    // CLEARED-WITH-NOTES
    [openFindings(ADJ()), null],                                         // ADJUDICATED
    [openFindings(F('Critical')), null],                                 // BLOCKED
    [openFindings(F('Minor', { needsDecision: true })), null],           // BLOCKED (needsDecision)
    [allFindings(incompleteCov.onTarget), incompleteCov],                // INCOMPLETE
  ]
  let fired = 0
  for (const [findings, cov] of cases) {
    if (routeUpstream(findings, 9, 3, cov)) {
      fired++
      assert.equal(verdict(findings, cov), 'BLOCKED', 'routeUpstream: true beside a non-BLOCKED verdict')
    }
  }
  // Non-vacuity pin: at rounds 9 of limit 3 exactly the two BLOCKED rows route, so the guarded
  // assertion above is proven to have executed. A routeUpstream regressed to always-false, or a
  // table edit that stopped any row from firing, reds HERE instead of passing with a never-run body.
  assert.equal(fired, 2, 'exactly the two BLOCKED rows route')
})

// --- CLI: echo, emission, flag parsing, absent-input identity ---

const roundsProbe = (...findings) => ({ probe: 'x', technique: 'analyzed', status: 'fail', findings })

test('CLI: rounds/roundLimit input keys are echoed and routeUpstream emitted (arm 1 fires)', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))], rounds: 3, roundLimit: 3 }
  const r = runGate(['--stdin'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.verdict, 'BLOCKED')
  assert.equal(out.rounds, 3)
  assert.equal(out.roundLimit, 3)
  assert.equal(out.routeUpstream, true)
})

test('CLI: arm 2 fires below the limit — an unstamped needsDecision at rounds 2 of 5', () => {
  const input = { probeResults: [roundsProbe(F('Minor', { needsDecision: true }))], rounds: 2, roundLimit: 5 }
  const out = JSON.parse(runGate(['--stdin'], JSON.stringify(input)).stdout)
  assert.equal(out.verdict, 'BLOCKED')
  assert.equal(out.routeUpstream, true)
})

test('CLI: a stamped-out ADJUDICATED run at rounds >= limit emits routeUpstream: false', () => {
  const input = { probeResults: [roundsProbe(ADJ())], rounds: 5, roundLimit: 3 }
  const out = JSON.parse(runGate(['--stdin'], JSON.stringify(input)).stdout)
  assert.equal(out.verdict, 'ADJUDICATED')
  assert.equal(out.rounds, 5)
  assert.equal(out.roundLimit, 3)
  assert.equal(out.routeUpstream, false)
})

test('CLI: =-attached flags parse in file mode — the positional scan still finds the results file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'red-team-gate-rounds-'))
  const file = path.join(dir, 'results.json')
  fs.writeFileSync(file, JSON.stringify({ probeResults: [roundsProbe(F('Critical'))] }))
  const r = runGate(['--rounds=3', '--round-limit=3', file])
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.verdict, 'BLOCKED')
  assert.equal(out.rounds, 3)
  assert.equal(out.roundLimit, 3)
  assert.equal(out.routeUpstream, true)
})

test('CLI: a space-separated flag value in file mode is refused by the explicit default-deny check (D10)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'red-team-gate-rounds-'))
  const file = path.join(dir, 'results.json')
  fs.writeFileSync(file, JSON.stringify({ probeResults: [roundsProbe(F('Critical'))] }))
  const r = runGate(['--rounds', '3', file])
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /unknown argument/, 'the explicit check must name the refusal (the NAME channel, distinct from the VALUE channel)')
  assert.ok(r.stderr.includes('--rounds'), `stderr must name the offending token, got: ${r.stderr}`)
  assert.match(r.stderr, /--rounds=<n>/, 'stderr must name the accepted =-attached forms')
  assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
})

test('CLI: an =-attached flag overrides the same input key (the re-pipe carries the fresher count)', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))], rounds: 1, roundLimit: 9 }
  const out = JSON.parse(runGate(['--stdin', '--rounds=4', '--round-limit=3'], JSON.stringify(input)).stdout)
  assert.equal(out.rounds, 4)
  assert.equal(out.roundLimit, 3)
  assert.equal(out.routeUpstream, true)
})

test('CLI: coverage is threaded into routeUpstream at the emission site — an INCOMPLETE run emits routeUpstream: false', () => {
  // Every other CLI fixture is coverage-null, so dropping the coverage argument from main()'s
  // routeUpstream(...) call would leave them all green while the emitted JSON carried
  // routeUpstream: true beside verdict: INCOMPLETE — exactly the invariant pinned on the gate's
  // OUTPUT. This drives the INCOMPLETE-outranks unit fixture through the CLI: the unstamped
  // Critical rides an on-target probe; the coverage gap is a second, dropped probe.
  const failProbeWithAnchor = { probe: 'a', technique: 'analyzed', status: 'fail', read_anchor: anchor(), findings: [F('Critical')] }
  const input = {
    probeResults: [failProbeWithAnchor, { probe: 'b', dropped: true }],
    expected: 2, fingerprint: FP, repo: '/repo', rounds: 9, roundLimit: 3,
  }
  const r = runGate(['--stdin'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.verdict, 'INCOMPLETE')
  assert.equal(out.routeUpstream, false)
})

test('CLI: rounds/roundLimit input keys ride the .result envelope (the working copy carries the whole gate input)', () => {
  const envelope = { result: { probeResults: [roundsProbe(F('Critical'))], rounds: 3, roundLimit: 3 } }
  const out = JSON.parse(runGate(['--stdin'], JSON.stringify(envelope)).stdout)
  assert.equal(out.rounds, 3)
  assert.equal(out.routeUpstream, true)
})

test('CLI: absent-input identity — no rounds inputs ⇒ none of the three keys appear (byte-compat)', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  for (const key of ['rounds', 'roundLimit', 'routeUpstream']) {
    assert.ok(!(key in out), `absent inputs must yield absent outputs — found "${key}" in ${Object.keys(out)}`)
  }
  assert.ok(!r.stdout.includes('routeUpstream'))
})

test('CLI: a non-integer rounds value refuses loudly — never a silent routeUpstream: false', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  for (const args of [['--stdin', '--rounds=abc'], ['--stdin', '--round-limit=1.5']]) {
    const r = runGate(args, JSON.stringify(input))
    assert.notEqual(r.status, 0, `${args[1]} must refuse`)
    assert.match(r.stderr, /not a non-negative integer/)
    assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
  }
  // Input-KEY rejects across all three conjuncts of the key arm: the typeof check alone
  // (rounds: 'three') cannot catch a numeric non-integer (roundLimit: 1.5) or a negative
  // integer (rounds: -1) — deleting the Number.isInteger / < 0 conjuncts reds here.
  for (const bad of [{ ...input, rounds: 'three' }, { ...input, rounds: -1 }, { ...input, roundLimit: 1.5 }]) {
    const badKey = runGate(['--stdin'], JSON.stringify(bad))
    assert.notEqual(badKey.status, 0, `${JSON.stringify(bad.rounds ?? bad.roundLimit)} must refuse`)
    assert.match(badKey.stderr, /not a non-negative integer/)
  }
})

test('CLI: rounds: null is the documented not-supplied pass-through — exit 0, no rounds key emitted', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))], rounds: null }
  const r = runGate(['--stdin'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.ok(!('rounds' in out), `rounds: null means not-supplied — found "rounds" in ${Object.keys(out)}`)
})

test('CLI: a --round-limit-only invocation emits roundLimit + routeUpstream while rounds stays absent (the emission disjunct)', () => {
  // Every other emitting CLI fixture supplies rounds, so the second disjunct of main()'s
  // emission condition (roundLimit !== undefined) is otherwise unexercised — a roundLimit-only
  // invocation losing its echo + routeUpstream would go undetected without this pin.
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin', '--round-limit=3'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.roundLimit, 3)
  assert.equal(out.routeUpstream, false, 'absent rounds disables both arms — routeUpstream is emitted and false')
  assert.ok(!('rounds' in out), `rounds was never supplied — found "rounds" in ${Object.keys(out)}`)
})

// --- Task 1.2 (#1378/#1347): the default-deny argument check — loud refusal on every argv path ---

test('CLI: --stdin --rounds 3 (space-separated value) refuses loudly — the #1378/F1 production-path repro (End state 1a)', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin', '--rounds', '3'], JSON.stringify(input))
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /unknown argument/, 'the stdin-mode silent drop is closed — the refusal is loud')
  assert.ok(r.stderr.includes('--rounds'), `stderr must name the offending token, got: ${r.stderr}`)
  assert.match(r.stderr, /--rounds=<n>/, 'stderr must name the accepted =-attached forms')
  assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
})

test('CLI: the discriminating bare-token row — --stdin plus a bare token and NO unknown -- token refuses (End state 1b)', () => {
  // This row, not the --rounds 3 one, proves the stdin bare-token arm exists: in 1a the --token
  // arm refuses --rounds first and shadows the bare arm entirely (/red-team round 1, R1).
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin', 'results.json'], JSON.stringify(input))
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /unknown argument/, 'stdin mode consumes no positionals — a bare token must refuse')
  assert.ok(r.stderr.includes('results.json'), `stderr must name the offending token, got: ${r.stderr}`)
  assert.match(r.stderr, /--rounds=<n>/, 'stderr must name the accepted =-attached forms')
  assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
})

test('CLI: a typo\'d flag NAME refuses in every mode — default-deny over every -- token outside the known set (End state 2)', () => {
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin', '--round=3'], JSON.stringify(input))
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /unknown argument/, 'a typo\'d NAME refuses via the default-deny check, not the VALUE channel')
  assert.ok(r.stderr.includes('--round=3'), `stderr must name the offending token, got: ${r.stderr}`)
  assert.ok(!r.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r.stdout}`)
  // File mode, same typo'd name ahead of a real results file — refused before the file is read.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'red-team-gate-rounds-'))
  const file = path.join(dir, 'results.json')
  fs.writeFileSync(file, JSON.stringify(input))
  const r2 = runGate(['--round=3', file])
  assert.equal(r2.status, 1, r2.stderr)
  assert.match(r2.stderr, /unknown argument/, 'the same check covers file mode')
  assert.ok(!r2.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r2.stdout}`)
  // Same typo'd name at a NONEXISTENT path — this arm is what pins D3's before-the-read placement:
  // with the check relocated below readFileSync, the read throws ENOENT and the stderr match reds.
  const r3 = runGate(['--round=3', path.join(dir, 'nope.json')])
  assert.equal(r3.status, 1, r3.stderr)
  assert.match(r3.stderr, /unknown argument/, 'the check must precede the file read — an ENOENT stack here means it moved below readFileSync')
  assert.ok(!r3.stdout.includes('verdict'), `stdout must carry no verdict, got: ${r3.stdout}`)
})

test('CLI: the FLAG zero form — --stdin --rounds=0 rounds-only exits 0, echoes rounds: 0, emits routeUpstream: false (End state 3a)', () => {
  // D5: 0 is a supplied value, not not-supplied. Rounds-only, so this also exercises the FIRST
  // emission disjunct (rounds !== undefined) with a falsy-but-supplied value.
  const input = { probeResults: [roundsProbe(F('Critical'))] }
  const r = runGate(['--stdin', '--rounds=0'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.rounds, 0, `rounds: 0 must be echoed — 0 is a supplied value, got ${JSON.stringify(out.rounds)} (keys: ${Object.keys(out)})`)
  assert.equal(out.routeUpstream, false)
  assert.ok(!('roundLimit' in out), `roundLimit was never supplied — found "roundLimit" in ${Object.keys(out)}`)
})

test('CLI: the input-KEY zero form — a --stdin payload with top-level rounds: 0 and no flag exits 0, echoes rounds: 0 (End state 3b)', () => {
  // The only shape that reaches resolveRoundInput's KEY arm with 0: the flag form returns from the
  // flag arm first, so only this row reds under an if (!key) mutation of the key arm (D5/R2).
  const input = { probeResults: [roundsProbe(F('Critical'))], rounds: 0 }
  const r = runGate(['--stdin'], JSON.stringify(input))
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.rounds, 0, `rounds: 0 via the input key must resolve as supplied, never as not-supplied, got ${JSON.stringify(out.rounds)} (keys: ${Object.keys(out)})`)
  assert.equal(out.routeUpstream, false)
})

// --- Task 5.5 (#1354): loop-doctrine doc-guard rows — the D7(b) lenses.md-pinning precedent ---
// Phase 4 authored the loop-breaker prose these rows pin (Task 4.2); the rows land a phase later
// so the guarded prose is already on the frozen base (drift-guard rule 7). All matches are
// case-insensitive; anchors are quote-free phrases (the recorded anchor-fragility lesson).

const LENSES = fs.readFileSync(path.join(__dirname, '../references/lenses.md'), 'utf8')
const SKILL = fs.readFileSync(path.join(__dirname, '../SKILL.md'), 'utf8')
const LOOP_BUDGET = fs.readFileSync(path.join(__dirname, '../references/loop-budget.md'), 'utf8')
const MODULE_SRC = fs.readFileSync(GATE, 'utf8')
const SUITE_SRC = fs.readFileSync(path.join(__dirname, 'red-team-gate.test.mjs'), 'utf8')

test('doc-guard 5.5(a): lenses.md report template — the **Rounds:** <integer> line sits DIRECTLY under the Verdict line', () => {
  // Paired first-following match, never two presence-anywhere probes: the Verdict and Rounds
  // lines are correlated tokens — presence-anywhere would stay green with the pair separated or
  // reordered, and Step 1's seeding re-reads exactly this adjacency (the strict-form rule).
  assert.match(LENSES, /^\*\*verdict:\*\*[^\n]*\n\*\*rounds:\*\*\s*<integer>\s*$/im,
    'the dedicated **Rounds:** <integer> line must sit directly under the Verdict line in the report template')
})

test('doc-guard 5.5(b): lenses.md carries the ## Route upstream section', () => {
  assert.match(LENSES, /^## route upstream\s*$/im,
    'the report template lost its ## Route upstream section (loop-budget route-upstream terminal)')
})

test('doc-guard 5.5(c): SKILL.md carries the ADR 0042 trigger pointer onto references/loop-budget.md', () => {
  // The pointer shape is fixed (ADR 0042): trigger THEN read — one paired regex, so a pointer
  // whose trigger clause was dropped (a bare link) or whose target drifted goes red here.
  assert.match(SKILL, /when the first gate computation returns\s+`?blocked`?,\s*read\s+\[?references\/loop-budget\.md/i,
    'SKILL.md lost the ADR 0042 trigger pointer (when the first gate computation returns BLOCKED, read references/loop-budget.md)')
})

test('doc-guard 5.5(d): the retired per-blocker-only ROUNDS accounting wording is absent from SKILL.md Step 5', () => {
  // Fail-closed extraction: the step-5 list item, from its "5. " line to the "6. " line.
  const step5 = SKILL.match(/^5\. [\s\S]*?(?=^6\. )/m)?.[0]
  assert.ok(step5, 'Step 5 must be extractable (a line-anchored "5. " item followed by a "6. " item)')
  assert.match(step5, /re-verify\s+attempts/i, 'the replacement unit (re-verify attempts) must be present — proves the extraction grabbed the real Step 5')
  // The retired accounting spent "rounds" as the per-blocker unit ("≤ 2 rounds per blocker",
  // "same bounded ≤ 2 rounds", "survives 2 re-verify rounds"); Phase 4 renamed that unit to
  // "re-verify attempts" so the per-blocker unit never reuses "round" (a round is a full grill
  // sweep, plus the routed-run exception stated in Step 5 and ADR 0045 Decision item 1).
  for (const [name, re] of [
    ['rounds per blocker', /rounds\s+per\s+blocker/i],
    ['re-verify rounds', /re-verify\s+rounds/i],
    ['<= 2 rounds', /(?:≤|<=)\s*\**2\**\s+rounds\b/i],
  ]) {
    assert.ok(!re.test(step5), `retired per-blocker rounds accounting resurfaced in Step 5 (${name})`)
  }
})

// --- Phase 3 Task 3 (D15, #1971): the End-state-rewrite sweep rule and its Step-5 trigger pointer.
// Same 5.5(c) shape — anchors are quote-free mid-clause tokens, matched case-insensitively.

test('doc-guard D15: loop-budget.md carries the four-surface End-state-rewrite sweep rule', () => {
  // Paired, never two presence-anywhere probes: the four named surfaces and the red-at-base
  // re-execution are one rule. A tree that kept the heading but dropped either half goes red.
  assert.match(LOOP_BUDGET, /rewrites an end state[\s\S]{0,400}?design-tree row[\s\S]{0,200}?owning task's plan slice[\s\S]{0,200}?end-state condition text[\s\S]{0,200}?`check:` literal/i,
    'loop-budget.md lost the four-surface sweep (design-tree row, owning task plan slice, End-state condition, check: literal)')
  assert.match(LOOP_BUDGET, /re-execute the new `check:` at base and confirm it red/i,
    'loop-budget.md lost the red-at-base re-execution half of the End-state-rewrite rule')
  assert.match(LOOP_BUDGET, /the grep is a floor, never the whole duty/i,
    'loop-budget.md lost the grep-is-a-floor hand-scan duty inside the End-state-rewrite rule')
})

test('doc-guard D15(pointer): SKILL.md Step 5 carries the ADR 0042 trigger pointer for the rewrite rule', () => {
  // Pointer shape is fixed (ADR 0042): trigger THEN read, one paired regex — a bare link with no
  // trigger clause, or a drifted target, reds here.
  const step5 = SKILL.match(/^5\. [\s\S]*?(?=^6\. )/m)?.[0]
  assert.ok(step5, 'Step 5 must be extractable (a line-anchored "5. " item followed by a "6. " item)')
  assert.match(step5, /when patching an end state,\s*read\s+\[?references\/loop-budget\.md/i,
    'SKILL.md Step 5 lost the ADR 0042 trigger pointer (when patching an End state, read references/loop-budget.md)')
})

// --- Task 1.2 (#1366, D8): blank-line guard rows — the Route-upstream **Re-entry:** line must not
// lazy-continue into the agenda bullet. Quote-free regex anchors keyed on the Re-entry token and a
// preceding empty line, tolerant of the line's tail text (doctrine may reword it).

test('doc-guard D8: lenses.md — the **Re-entry:** line is preceded by a blank line (#1366)', () => {
  assert.match(LENSES, /\n[ \t]*\n\*\*re-entry:\*\*/i,
    'lenses.md lost the blank line before its Re-entry line — CommonMark lazy continuation nests it into the agenda bullet')
})

test('doc-guard D8: loop-budget.md — the **Re-entry:** line is preceded by a blank line (#1366, fenced block template)', () => {
  assert.match(LOOP_BUDGET, /\n[ \t]*\n\*\*re-entry:\*\*/i,
    'loop-budget.md lost the blank line before its Re-entry line — CommonMark lazy continuation nests it into the agenda bullet')
})

// --- Task 1.2 (D8b): retired-wording guard — the OLD-absent half of End state 6, mechanically
// pinned after land (mirrors 5.5(d)'s fail-closed extract-then-assert-absent shape).

test('doc-guard D8b: the retired refusal-mechanism wording stays absent from the module AND this suite (fail-closed)', () => {
  // NEW-present anchor FIRST: if the module read failed or the D4 rewrite never landed, this reds
  // instead of the absence checks below vacuously passing.
  assert.match(MODULE_SRC, /default-deny argument check/i,
    'red-team-gate.mjs lost the every-mode default-deny prose (the D4 doc-block rewrite)')
  // Each retired needle is built at runtime from split fragments so this row never self-matches —
  // the contiguous literal appears nowhere in this file, and End state 6's own two-token grep
  // returns zero hits over it (/red-team round 1, R4+R5). Matching is case-insensitive (R14).
  const needles = [
    ['refused by', 'construction'].join(' '),
    ['positional scan picks it', 'as the results path'].join(' '),
  ]
  for (const [name, text] of [['red-team-gate.mjs', MODULE_SRC], ['red-team-gate.test.mjs', SUITE_SRC]]) {
    const lower = text.toLowerCase()
    for (const needle of needles) {
      assert.ok(!lower.includes(needle), `${name} re-introduced retired mechanism wording: ${needle}`)
    }
  }
})

// --- escape-guard-exit-contract Task 1.2 (D11, #1268): retired exit-contract wording guard — the
// mechanical half of that plan's End state 9, beside the 5.5 family and the D8b row above (same
// fail-closed NEW-present-then-OLD-absent shape).

test('doc-guard D11: the retired escape-guard exit-contract wording stays absent from SKILL.md and lenses.md (fail-closed)', () => {
  // NEW-present anchors FIRST: if either read failed or the Task-1.2 widening/rescope never
  // landed, this reds instead of the absence checks below vacuously passing.
  assert.match(SKILL, /unreadable or zero-byte baseline/i,
    'SKILL.md Step 4 lost the widened exit-2 contract enumeration (unreadable or zero-byte baseline)')
  assert.match(SKILL, /on exit 1, diagnose/i,
    'SKILL.md Step 4 lost the exit-1-scoped triage opener (On exit 1, diagnose)')
  assert.match(LENSES, /unreadable or zero-byte baseline/i,
    'lenses.md escape-guard bullet lost the widened exit-2 contract enumeration (unreadable or zero-byte baseline)')
  assert.match(LENSES, /an exit 1 routes the verdict/i,
    'lenses.md escape-guard bullet lost the exit-1-scoped routing clause')
  // Phase 3 Task 3 (D17): the exit-1 enumeration on BOTH doc surfaces mirrors the gitignored-file
  // arm the escape guard landed (arbiter: assets/assert-no-repo-escape.test.sh). A doc surface that
  // reverts to the pre-widening enumeration reds here.
  for (const [name, text] of [['SKILL.md', SKILL], ['references/lenses.md', LENSES]]) {
    assert.match(text, /new non-allowlisted gitignored file/i,
      `${name} exit-1 enumeration lost the new-gitignored-file escape arm`)
    assert.match(text, /snapshot's recorded ignored file set/i,
      `${name} exit-1 enumeration lost the baseline-diff basis for the gitignored arm (the snapshot's recorded ignored file set)`)
    // Re-entry r2 (Nit): the adjacent without-baseline caveat is pinned on both surfaces too.
    assert.match(text, /gitignored half does not run at all/i,
      `${name} lost the without-baseline caveat (the gitignored half does not run at all)`)
  }
  // Each retired needle is built at runtime from split fragments — this row sits inside End
  // state 9's own `grep -rin` scope over skills/red-team/, so a contiguous literal here would
  // self-match and permanently false-red that check. Matching is case-insensitive (R1).
  const needles = [
    ['unreadable', 'baseline'].join(' '),
    ['On a nonzero exit,', 'diagnose'].join(' '),
    ['A nonzero result routes', 'the verdict'].join(' '),
  ].map((n) => n.toLowerCase())
  for (const [name, text] of [['SKILL.md', SKILL], ['references/lenses.md', LENSES]]) {
    const lower = text.toLowerCase()
    for (const needle of needles) {
      assert.ok(!lower.includes(needle), `${name} re-introduced retired exit-contract wording: ${needle}`)
    }
  }
})

// --- pipeline-skills-and-memory-tooling Task 1.1 (#2893; PIN-1 to PIN-5, PIN-33): doc guards for
// the routed-run round, the budget-spent terminal, the main-checkout exclude before the scaffold
// copy, the trial-replay probe and the per-run fan-out override. Each step is extracted
// fail-closed (a missing extraction reds instead of passing vacuously).

const skillStep = (n) => {
  const next = n === 6 ? '^## ' : `^${n + 1}\\. `
  const step = SKILL.match(new RegExp(`^${n}\\. [\\s\\S]*?(?=${next})`, 'm'))?.[0]
  assert.ok(step, `SKILL.md Step ${n} must be extractable`)
  return step
}

test('pst T1.1: a run that routes upstream with zero sweeps writes seed + 1 (Step 6) and Step 5 states the exception', () => {
  const step5 = skillStep(5)
  const step6 = skillStep(6)
  assert.match(step6, /zero (grill )?sweeps[\s\S]{0,300}?`?\*\*Rounds:\*\* <seed \+ 1>`?/i,
    'Step 6 must say a routed run with zero sweeps writes **Rounds:** <seed + 1>')
  assert.match(step5, /only unit "round" carries[^.]{0,80}?one exception[^.]{0,200}?routes upstream before any (grill )?sweep/i,
    'Step 5 "only unit" clause must carry the routed-run exception')
  assert.match(step5, /`<n>` = the Step-1 seed \+ the full grill sweeps completed this run[^.]{0,300}?`seed \+ 1`/i,
    'Step 5 <n> definition must carry the routed-run seed + 1 exception')
})

test('pst T1.1: both Route upstream templates carry the Budget spent line after a blank line and keep Re-entry and the glossary entry names it', () => {
  const line = '**Budget spent:** operator decides — backstop, Note, or waiver'
  for (const [name, text] of [['references/lenses.md', LENSES], ['references/loop-budget.md', LOOP_BUDGET]]) {
    const reentry = text.search(/^\*\*Re-entry:\*\*/m)
    assert.ok(reentry >= 0, `${name} lost its **Re-entry:** line`)
    const spent = text.indexOf(`\n\n${line}`, reentry)
    assert.ok(spent > reentry, `${name} must carry "${line}" after a blank line, after the Re-entry line`)
  }
  assert.match(skillStep(5), /seed already meets the round limit[\s\S]{0,300}?\*\*Budget spent:\*\*/i,
    'Step 5 terminal rule must name the budget-spent terminal')
  const glossary = fs.readFileSync(path.join(repoRoot, 'skills/war/references/glossary-cold.md'), 'utf8')
  const entry = (glossary.split(/^## Route-upstream$/m)[1] || '').split(/^## /m)[0].replace(/\s+/g, ' ')
  assert.match(entry, /plus the exact re-entry command, or the `\*\*Budget spent:\*\*` line in its place when the seed already met the round limit/,
    'glossary-cold.md Route-upstream entry must carry the budget-spent clause beside the re-entry command')
})

test('pst T1.1: Step 3 runs ensure-exclude "$MAIN" on the main checkout before the scaffold copy', () => {
  const step3 = skillStep(3)
  const main = step3.indexOf('MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")')
  const exclude = step3.indexOf('provision-worktrees.sh" ensure-exclude "$MAIN"')
  const copy = step3.search(/copy `assets\/workflow-scaffold\.js`/i)
  assert.ok(main >= 0, 'Step 3 must resolve MAIN from --git-common-dir')
  assert.ok(exclude > main, 'Step 3 must run ensure-exclude "$MAIN" after resolving MAIN')
  assert.ok(copy > exclude, 'Step 3 must run ensure-exclude before the scaffold copy')
  assert.match(step3, /its own Bash call/i, 'the MAIN line must be its own Bash call')
  assert.match(step3, /common `info\/exclude`/i, 'Step 3 must say why: the exclude lands in the common info/exclude')
})

test('pst T1.1: the trial-replay probe is in the lenses.md catalog and Step 2 makes it mandatory', () => {
  assert.match(LENSES, /^\| [^|\n]*\*\*Trials run\*\*[^|\n]*\| `trial-replay` \| executed \|[^\n]*fresh clone[^\n]*`base:`[^\n]*`command:`[^\n]*`observed:`[^\n]*Major[^\n]*inconclusive[^\n]*Check/m,
    'lenses.md catalog must carry the trial-replay executed row with the PIN-4 mechanics')
  assert.match(skillStep(2), /`trial-replay`[^.]{0,200}?mandatory[^.]{0,200}?\*\*Trials run\*\*[^.]{0,200}?settled[^.]{0,200}?inconclusive/i,
    'Step 2 must make trial-replay mandatory for a settled or ledger-backing inconclusive Trials run row')
})

test('pst T1.1: --max-parallel is in the ## Run block and the Step 3 fan-out text', () => {
  const run = SKILL.match(/^## Run\n[\s\S]*?(?=^## )/m)?.[0]
  assert.ok(run, 'the ## Run block must be extractable')
  assert.match(run, /^\/red-team [^\n]*\[--max-parallel <n\|off>\]/m, 'the Run invocation line must list --max-parallel <n|off>')
  assert.match(run, /^- `--max-parallel <n\|off>`/m, 'the Run bullet list must carry the --max-parallel entry')
  assert.match(skillStep(3), /`--max-parallel`[^.]{0,200}?replaces[^.]{0,80}?`run\.maxParallel`[^.]{0,200}?`off` lifts the cap/i,
    'Step 3 fan-out text must say --max-parallel replaces run.maxParallel and off lifts the cap')
})
