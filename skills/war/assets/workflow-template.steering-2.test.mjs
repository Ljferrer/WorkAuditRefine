// Operator notes in a running phase: a stop, a changed End state, and the fence around the seats
// Part of the workflow-template test split: shared definitions live in workflow-template.test-harness.mjs.
// Read that file's header before adding a test here.
// Plan 2026-12-30-steer-a-running-phase, Task 3.1 (D4/D10/D16, PIN-4, PIN-6). The End-state checks grep
// the name prefixes `steering-stop: `, `steering-endstate: ` and `steering-fence: `. Keep each test
// flat, and put no number sign in a name.
import { test } from 'node:test'
import * as steer from './steer.mjs'
import {
  assert, src, schemasMd, runPhase, KNOWN_LAND_DECISIONS, GA_MAJOR, LATE_TASK, CITED_ADJ, isLateFixWorker, isEndstateCheck, STEER_ASK, STEER_ARGS, steerImpl,
  noteRow, rulingNote, noteReads, receiptOf, labelsOf, withReply, esItem, ES_INTENT, ES_STEER, stopNote, endStateNote,
} from './workflow-template.test-harness.mjs'

const promptOf = (calls, label) => (calls.find(c => c.opts.label === label) || {}).prompt || ''
const ran = (calls, id) => labelsOf(calls).some(l => l.startsWith('work:' + id))
const rowOf = (out, condition) => out.handoff.endState.find(r => r.condition === condition)
// A gate-audit seat that returns `findings` and attests `status` on each condition.
const gateSeat = (impl, findings, attested = []) => withReply(impl, /^gate-audit:/, { verdict: findings.length ? 'request_changes' : 'approve', findings,
  endStateAttestations: attested.map(([condition, status]) => ({ condition, status, evidence: 'e' })) })
const claims = (impl, byTask) => (p, o) => {
  const m = /^work:(.+)$/.exec(o.label || '')
  return m && byTask[m[1]] ? { ...impl(p, o), acceptance_criteria_covered: byTask[m[1]] } : impl(p, o)
}

// ---- steering-stop ----
test('steering-stop: a stopped task never starts, its dependents end dep-failed and the other tasks merge', async () => {
  const { out, calls } = await runPhase(ES_STEER(), steerImpl(), noteReads([stopNote(1, 't2', [])]))
  assert.deepEqual([ran(calls, 't2'), ran(calls, 't3'), ran(calls, 't4')], [false, false, true])
  assert.deepEqual(out.landed, ['t1', 't4'])
  assert.deepEqual(out.escalated, [{ task: 't2', reason: 'escalate', operatorStop: 'n00000001' }, { task: 't3', reason: 'dep-failed', failedDeps: ['t2'] }], 'no row has an escalate_reason')
  assert.equal(out.landDecision, 'held:escalation')
  assert.ok(KNOWN_LAND_DECISIONS.includes(out.landDecision))
  assert.deepEqual([receiptOf(out, 1).ending, /task t2 does not start/.test(receiptOf(out, 1).reason)], ['applied', true])
  // A dependent that stands before its dep in the list ends the same way, not as an unrunnable task.
  const [t1, t2, t3] = ES_STEER().tasks, after = (n, dep) => LATE_TASK({ id: 't' + n, issue: 100 + n, title: 'T' + n, planSlice: 'slice ' + n, files: ['src/' + n + '.js'], deps: [dep] })
  const reversed = await runPhase(ES_STEER({ tasks: [t1, after(6, 't5'), after(5, 't3'), t3, t2] }), steerImpl(), noteReads([stopNote(1, 't2', [])]))
  assert.deepEqual(reversed.out.escalated.map(e => [e.task, e.reason]), [['t2', 'escalate'], ['t3', 'dep-failed'], ['t5', 'dep-failed'], ['t6', 'dep-failed']])
})

test('steering-stop: a stop of a task with no dependents leaves one escalated row, and each later prompt says it', async () => {
  const { out, calls } = await runPhase(ES_STEER(), steerImpl(), noteReads([stopNote(1, 't4', [])]))
  assert.deepEqual([out.landed, out.escalated, out.landDecision], [['t1', 't2', 't3'], [{ task: 't4', reason: 'escalate', operatorStop: 'n00000001' }], 'held:escalation'])
  const line = 'The operator stopped task t4 before it started. Its work is not part of this phase, and no agent builds it.'
  for (const l of ['work:t2', 'audit:t2:correctness', 'audit:t3:correctness', 'gate-audit:t1:execution-evidence']) assert.ok(promptOf(calls, l).includes(line), l)
  assert.ok(!promptOf(calls, 'audit:t1:correctness').includes('The operator stopped'), 'control: a prompt before the note does not')
})

test('steering-stop: a stop that cannot take effect is refused, and the phase lands', async () => {
  const rows = [stopNote(1, 't1', []), stopNote(2, 't9', []), stopNote(3, 't4', ['x']), stopNote(4, 't4', null), stopNote(5, 't4', [0])]
  const { out } = await runPhase(ES_STEER(), steerImpl(), noteReads(rows, [stopNote(6, 't2', [])]))
  assert.deepEqual([out.landDecision, out.escalated, out.landed.length], ['landed', [], 4])
  assert.deepEqual(rows.map((r, i) => receiptOf(out, i + 1).ending), Array(5).fill('refused'))
  assert.match(receiptOf(out, 1).reason, /t1 already started/)
  assert.match(receiptOf(out, 2).reason, /no task t9/)
  for (const i of [3, 4, 5]) assert.match(receiptOf(out, i).reason, /does not name its End states by number/)
  assert.match(receiptOf(out, 6).reason, /t2 already started/, 'a stop after the last merge')
  const twice = await runPhase(ES_STEER(), steerImpl(), noteReads([stopNote(1, 't4', []), stopNote(2, 't4', [])]))
  assert.deepEqual([twice.out.escalated.length, receiptOf(twice.out, 2).ending], [1, 'refused'])
})

test('steering-stop: an End state of a stopped task runs no check, takes no finding and reads as not judged', async () => {
  // The check of beta is red, and each seat raises a blocker and a Nit on it and attests it unmet. Its Nit on delta stays in the queue.
  const red = [GA_MAJOR({ title: 'beta is absent', file: 'src/b.js', plan_ref: 'beta holds' }), { severity: 'Nit', title: 'beta has no file', file: 'src/b.js', rationale: 'r', disposition: 'absorb', suggested_fix: 'add it', plan_ref: 'beta holds [not judged: the operator stopped its task]' },
    { severity: 'Nit', title: 'delta is thin', file: 'src/a.js', rationale: 'r', disposition: 'absorb', suggested_fix: 'f', plan_ref: 'delta holds' }]
  const impl = withReply(gateSeat(steerImpl(), red, [['beta holds', 'unmet'], ['gamma holds across two lines', 'met']]), /^endstate-check:/, { artifacts: [{ n: 1, path: 'p', tip_sha: '2'.repeat(40), exit_code: 1 }] })
  const { out, calls, logs } = await runPhase(ES_STEER(), impl, noteReads([stopNote(1, 't2', [2, 9])]))
  assert.ok(!calls.some(isEndstateCheck), 'the one check of the phase belongs to the stopped task')
  assert.ok(!calls.some(isLateFixWorker), 'no agent builds the stopped work')
  assert.deepEqual(out.escalated.map(e => e.reason), ['escalate', 'dep-failed'], 'no gate-evidence and no late-defect row')
  assert.deepEqual([out.carriedTasks, out.minorsFiled, out.asks], [[], [], []])
  assert.deepEqual([...new Set(out.carriedPhaseClose.map(f => f.title))], ['delta is thin'], 'a finding on another End state keeps its route')
  assert.deepEqual(rowOf(out, 'beta holds'), { condition: 'beta holds', status: 'unverified', note: 'not judged: the operator stopped task t2 (note n00000001)', attestedAt: null })
  assert.equal(rowOf(out, 'gamma holds across two lines').status, 'met', 'another End state keeps its judge')
  assert.match(receiptOf(out, 1).reason, /not judged in this phase: End state 2; this phase does not claim End state 9/)
  const gate = promptOf(calls, 'gate-audit:t1:execution-evidence')
  assert.ok(gate.includes('  1. beta holds [check:] [not judged: the operator stopped its task]\n') && gate.includes('This phase does not judge End state 2.'), 'the seat reads it, with no artifact path')
  // The log keeps what the seat said.
  assert.deepEqual(out.auditLog.find(e => e.gateEvidence).findings.map(f => [f.title, f.severity]), [['beta is absent', 'Major'], ['beta has no file', 'Nit'], ['delta is thin', 'Nit']])
  assert.ok(logs.some(l => /2 finding\(s\) of t1 name an End state of a stopped task/.test(l)))
  // Control: with no stop the same seats send the blocker to the late-fix pass.
  const plain = await runPhase(ES_STEER(), impl)
  assert.ok(plain.calls.some(isEndstateCheck) && plain.calls.some(isLateFixWorker))
})

test('steering-stop: a blocker with no fix on a stopped End state does not hold at any gate-audit seat', async () => {
  const nit = { severity: 'Nit', title: 'beta has no file', file: 'src/b.js', rationale: 'r', disposition: 'absorb', suggested_fix: 'add it', plan_ref: 'beta holds' }
  const impl = gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/b.js', plan_ref: 'beta holds', suggested_fix: '' }), nit])
  const queued = out => [...out.carriedPhaseClose, ...out.minorsFiled].some(f => f.title === nit.title)
  const noTests = { tasks: ES_STEER().tasks.map(t => ({ ...t, requiresTest: false })) }
  for (const [over, seats] of [[{}, ['gate-audit:t1:execution-evidence', 'gate-audit:phase-3:integrated-tip']], [noTests, ['gate-audit:phase-3:end-state']]]) {
    const { out, calls } = await runPhase(ES_STEER(over), impl, noteReads([stopNote(1, 't2', [2])]))
    for (const s of seats) assert.ok(labelsOf(calls).includes(s), 'presence guard: ' + s)
    assert.deepEqual(out.escalated.map(e => e.reason), ['escalate', 'dep-failed'], seats[0])
    assert.ok(!queued(out), seats[0] + ': no queue takes the Nit')
    const plain = await runPhase(ES_STEER(over), impl)
    assert.ok(plain.out.escalated.some(e => e.reason === 'gate-evidence'), 'control: with no stop the blocker holds')
    assert.ok(queued(plain.out), 'control: with no stop the Nit is queued')
  }
})

test('steering-stop: a stop leaves a blocker on another End state, or on none, on its usual route', async () => {
  const stop = noteReads([stopNote(1, 't2', [2])])
  for (const ref of [{ plan_ref: 'delta holds' }, {}]) {
    const go = over => runPhase(ES_STEER(), gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/a.js', ...ref, ...over })]), stop)
    const at = ref.plan_ref || 'no plan_ref', fixed = await go({}), fixless = await go({ suggested_fix: '' })
    assert.match(receiptOf(fixed.out, 1).reason, /not judged in this phase: End state 2$/, 'presence guard: the stop covers a row')
    assert.deepEqual([fixed.calls.some(isLateFixWorker), fixed.out.escalated.map(e => e.reason)], [true, ['escalate', 'dep-failed']], at + ': a late fix runs')
    assert.deepEqual([fixless.calls.some(isLateFixWorker), fixless.out.escalated.some(e => e.reason === 'gate-evidence')], [false, true], at + ': the phase holds')
  }
})

test('steering-stop: a stopped End state with no check is not phase-wide', async () => {
  const gate = async (...notes) => promptOf((await runPhase(ES_STEER(), steerImpl(), noteReads(notes))).calls, 'gate-audit:t1:execution-evidence')
  assert.ok((await gate()).includes('  2. gamma holds across two lines [gate:] [phase-wide'), 'control')
  assert.ok((await gate(stopNote(1, 't2', [3]))).includes('  2. gamma holds across two lines [gate:] [not judged: the operator stopped its task]\n'))
})

test('steering-stop: a stop that covers every claimed End state spawns no End-state seat', async () => {
  const args = ES_STEER({ phase: { ...ES_STEER().phase, endState: [{ condition: 'beta holds', tag: null, check: null }] } })
  args.tasks = args.tasks.map(t => ({ ...t, requiresTest: false }))
  const seat = calls => labelsOf(calls).includes('gate-audit:phase-3:end-state')
  assert.ok(seat((await runPhase(args, steerImpl())).calls), 'control: a phase with no test task has an End-state seat')
  const { out, calls } = await runPhase(args, steerImpl(), noteReads([stopNote(1, 't2', [2])]))
  assert.deepEqual([seat(calls), rowOf(out, 'beta holds').status], [false, 'unverified'])
})

test('steering-stop: the rows of a stop do not hold the late-fix pass, the behavior sort or the seed cap', async () => {
  const note = noteReads([stopNote(1, 't2', [])])
  // lateFixPass: a gate-audit blocker on merged work is fixed, as in a phase that lands.
  const late = await runPhase(ES_STEER(), gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/a.js' })]), note)
  assert.deepEqual([late.calls.some(isLateFixWorker), late.out.escalated.map(e => e.reason)], [true, ['escalate', 'dep-failed']])
  // A late fix that does not merge carries its row to the next phase, as in a phase that lands.
  const unmerged = await runPhase(ES_STEER({ finalPhase: false }), gateSeat(steerImpl({ mergeStatus: 'conflict' }), [GA_MAJOR({ file: 'src/a.js' })]), note)
  assert.deepEqual([unmerged.out.carriedTasks.map(f => f.title), unmerged.out.escalated.map(e => e.reason)], [[GA_MAJOR().title], ['escalate', 'dep-failed']])
  // A dependent of a dependent: each of its failed deps ends at the stop.
  const chain = ES_STEER()
  chain.tasks.push(LATE_TASK({ id: 't5', issue: 105, title: 'T5', planSlice: 'slice 5', files: ['src/e.js'], deps: ['t3'] }))
  const deep = await runPhase(chain, gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/a.js' })]), note)
  assert.deepEqual([deep.calls.some(isLateFixWorker), deep.out.escalated.map(e => e.reason)], [true, ['escalate', 'dep-failed', 'dep-failed']])
  // The behavior-row sort: a behavior row on a file that no task owns goes to the late-fix pass.
  const behavior = { severity: 'Minor', title: 'wrong at run time', file: 'src/free.js', line: 2, disposition: 'absorb', phaseClose: true, findingClass: 'behavior', rationale: 'r', suggested_fix: 'guard it' }
  const sort = await runPhase(ES_STEER(), steerImpl({ asks: [behavior] }), note)
  assert.deepEqual([sort.calls.some(isLateFixWorker), sort.out.carriedPhaseClose], [true, []])
  // The cap rule: a seeded task with no fix round left carries again on a phase that is not the last.
  const seed = { ...GA_MAJOR(), file: 'src/seed.js', task: 't1', findingClass: 'behavior', fixRounds: 0, planSlug: 'wtprov-a', roster: [{ lens: 'correctness' }] }
  // Each fix has a new sha and each audit a new blocker, or the loop holds the task before its cap.
  const base = steerImpl()
  let n = 0
  const block = (p, o) => /^fix:seed-1:/.test(o.label) ? { ...base(p, o), head_sha: 'f1ced00' + (++n % 10) }
    : /^audit:seed-1:/.test(o.label) ? { ...base(p, o), verdict: 'request_changes', findings: [{ severity: 'Major', title: 'still wrong ' + (++n), file: 'src/seed.js', rationale: 'r', suggested_fix: 'x' }] } : base(p, o)
  const capped = (read, impl = block) => runPhase(ES_STEER({ seededTasks: [seed], run: { roundLimit: 1 }, finalPhase: false }), impl, read)
  const cap = await capped(note)
  assert.deepEqual([cap.out.carriedTasks.length, cap.out.escalated.map(e => e.reason)], [1, ['escalate', 'dep-failed']])
  // Control: with another hold in the same phase the seed cap holds the seeded task, also when a stop is there.
  const blocked = (p, o) => o.label === 'work:t4' ? { task_id: 't4', status: 'blocked', blocked_reason: 'no' } : block(p, o)
  const both = await capped(note, blocked)
  assert.ok(both.out.escalated.some(e => e.reason === 'late-defect') && !both.out.carriedTasks.length)
  // A dependent of a stopped task and of a task whose agent died holds, because one of its deps failed for
  // another reason. The row of the dead agent alone does not hold.
  const mixed = ES_STEER(), gate = gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/a.js' })])
  const died = (p, o) => { if (/^work:t4/.test(o.label)) throw new Error('session limit'); return gate(p, o) }
  assert.ok((await runPhase(mixed, died, note)).calls.some(isLateFixWorker), 'control')
  mixed.tasks.push(LATE_TASK({ id: 't5', issue: 105, title: 'T5', planSlice: 'slice 5', files: ['src/e.js'], deps: ['t2', 't4'] }))
  const m = await runPhase(mixed, died, note)
  assert.deepEqual([m.out.escalated.map(e => [e.task, e.reason]), m.calls.some(isLateFixWorker)],
    [[['t2', 'escalate'], ['t3', 'dep-failed'], ['t4', 'env-died'], ['t5', 'dep-failed'], ['t1', 'late-defect']], false])
})

test('steering-stop: a stop also ends a task that waits for the third wave, and a note that joined its text expires', async () => {
  const { out, calls } = await runPhase(ES_STEER(), steerImpl(), noteReads([noteRow(1, { task: 't3' })], [stopNote(2, 't3', [])]))
  assert.deepEqual([ran(calls, 't2'), ran(calls, 't3'), out.landed], [true, false, ['t1', 't2', 't4']])
  assert.deepEqual([receiptOf(out, 1).ending, receiptOf(out, 2).ending], ['expired', 'applied'])
})

// The rows of ES_STEER, staged with their list number in the `2. ` form and in the `3) ` form.
const NUMBERED_ROWS = [{ condition: '2. beta holds', tag: 'check:', check: 'test -f beta' }, { condition: '3) gamma holds across two lines', tag: 'gate:', check: null }, { condition: 'delta holds', tag: 'HARD at audit_sha', check: null }]
const numbered = (rows = NUMBERED_ROWS) => ES_STEER({ phase: { ...ES_STEER().phase, endState: rows } })
const UNRESOLVED = /match no single numbered End-state item/
// The number of this row is the ordinal of another End state, so only its text names End state 2.
const MISNUMBERED_ROWS = [{ condition: '1. beta holds', tag: 'check:', check: 'test -f beta' }]

test('steering-stop: the text of a phase row decides its End state, not its list number', async () => {
  const { out, calls } = await runPhase(numbered(MISNUMBERED_ROWS), steerImpl(), noteReads([stopNote(1, 't2', [2])]))
  assert.match(receiptOf(out, 1).reason, /not judged in this phase: End state 2$/)
  assert.ok(!calls.some(isEndstateCheck), 'the check of the stopped work does not run')
  const other = await runPhase(numbered(MISNUMBERED_ROWS), steerImpl(), noteReads([stopNote(1, 't2', [1])]))
  assert.match(receiptOf(other.out, 1).reason, /this phase does not claim End state 1$/)
  assert.ok(other.calls.some(isEndstateCheck), 'control: a stop of End state 1 leaves the check')
})

test('steering-stop: a stop binds a phase row that starts with its list number', async () => {
  const stop = noteReads([stopNote(1, 't2', [2, 3])])
  const { out, calls, logs } = await runPhase(numbered(), steerImpl(), stop)
  assert.ok(!calls.some(isEndstateCheck), 'the check of the stopped work does not run')
  assert.match(receiptOf(out, 1).reason, /not judged in this phase: End state 2, 3$/)
  const note = 'not judged: the operator stopped task t2 (note n00000001)'
  assert.deepEqual(rowOf(out, '2. beta holds'), { condition: '2. beta holds', status: 'unverified', note, attestedAt: null })
  assert.deepEqual(rowOf(out, '3) gamma holds across two lines'), { condition: '3) gamma holds across two lines', status: 'unverified', note, attestedAt: null })
  const gate = promptOf(calls, 'gate-audit:t1:execution-evidence')
  assert.ok(gate.includes('  1. 2. beta holds [check:] [not judged: the operator stopped its task]\n') && gate.includes('  2. 3) gamma holds across two lines [gate:] [not judged: the operator stopped its task]\n'))
  assert.ok(!logs.some(l => UNRESOLVED.test(l)), 'no log line says that a seat judges a stopped row')
  // The rows of the same stop on the phase with no list number: each status and note is the same.
  const bare = await runPhase(ES_STEER(), steerImpl(), stop)
  const judged = o => o.handoff.endState.map(({ condition, ...rest }) => rest)
  assert.deepEqual(judged(out), judged(bare.out))
  assert.equal(receiptOf(out, 1).reason, receiptOf(bare.out, 1).reason)
  // Control: with no note the check runs, and the numbered row keeps its prompt line with no phase-wide mark.
  const plain = await runPhase(numbered(), steerImpl())
  assert.ok(plain.calls.some(isEndstateCheck))
  assert.ok(promptOf(plain.calls, 'gate-audit:t1:execution-evidence').includes('  2. 3) gamma holds across two lines [gate:]\n'))
  assert.ok(plain.logs.some(l => UNRESOLVED.test(l) && l.includes('row(s) [2]')))
  // A seat can name the row with no number, with its list number, or with the number of the prompt line before it.
  for (const plan_ref of ['beta holds', '2. beta holds', '1. 2. beta holds [check:] [not judged: the operator stopped its task]', 'gamma holds across two lines']) {
    for (const fix of [{}, { suggested_fix: '' }]) {
      const impl = gateSeat(steerImpl(), [GA_MAJOR({ file: 'src/b.js', plan_ref, ...fix })])
      const cut = await runPhase(numbered(), impl, stop)
      assert.ok(!cut.calls.some(isLateFixWorker), plan_ref + ': no agent builds the stopped work')
      assert.deepEqual(cut.out.escalated.map(e => e.reason), ['escalate', 'dep-failed'], plan_ref + ': no gate-evidence and no late-defect row')
      // Control: with no stop the same finding starts a late fix, or holds when it has no fix.
      const open = await runPhase(numbered(), impl)
      assert.ok(fix.suggested_fix === '' ? open.out.escalated.some(e => e.reason === 'gate-evidence') : open.calls.some(isLateFixWorker), plan_ref + ': control')
    }
  }
})

// ---- steering-endstate ----
const NEW_BETA = 'beta holds for two files · check: `test -f beta2 && echo "$\'"`'
test('steering-endstate: each later prompt, the check and the handoff use the new text', async () => {
  const impl = gateSeat(steerImpl(), [], [['beta holds for two files', 'met']])
  const { out, calls } = await runPhase(ES_STEER(), impl, noteReads([endStateNote(1, 2, NEW_BETA)]))
  assert.equal(out.landDecision, 'landed')
  const line = 'End state 2 changed. The operator gave it a new text: ' + NEW_BETA + '\nThis text wins over the plan in the checked-out tree. The difference between the two is no finding.'
  const later = ['work:t2', 'audit:t2:correctness', 'audit:t3:correctness', 'gate-audit:t1:execution-evidence']
  for (const l of later) {
    const p = promptOf(calls, l)
    assert.ok(p.includes(line) && p.includes('  2. ' + NEW_BETA + '\n') && !p.includes(esItem(2)), l)
    assert.ok(p.includes('  3. gamma holds across\n     two lines'), l + ': the other items keep their lines')
  }
  // Every prompt after the note that shows the intent shows the new one.
  const first = labelsOf(calls).indexOf('notes-read:p3-1')
  const shown = calls.slice(first).filter(c => c.prompt.includes("COMMANDER'S INTENT ("))
  assert.ok(shown.length > later.length && shown.every(c => c.prompt.includes(line)))
  assert.ok(calls.slice(0, first).every(c => !c.prompt.includes('End state 2 changed')), 'control: an earlier prompt keeps the old text')
  const check = calls.find(isEndstateCheck).prompt
  assert.ok(check.includes('\ntest -f beta2 && echo "$\'"\n') && !check.includes('test -f beta\n'))
  assert.deepEqual(out.handoff.endState.map(r => [r.condition, r.status])[0], ['beta holds for two files', 'met'])
  const { ending, reason } = receiptOf(out, 1)
  assert.equal(ending, 'applied')
  for (const part of ['Old text: ' + esItem(2), 'New text: ' + NEW_BETA, 'Old check: test -f beta ', 'New check: test -f beta2 && echo "$\'"']) assert.ok(reason.includes(part), part)
})

test('steering-endstate: a change of an End state that wraps in the intent replaces each of its lines and no other', async () => {
  const wrapped = '  3. gamma holds across\n     two lines · gate: the suite\n', text = 'gamma holds across three lines · gate: the suite'
  assert.ok(ES_INTENT.includes(wrapped), 'presence guard: the item wraps')
  const { out, calls } = await runPhase(ES_STEER(), steerImpl(), noteReads([endStateNote(1, 3, text)]))
  assert.equal(receiptOf(out, 1).ending, 'applied')
  const p = promptOf(calls, 'work:t2')
  assert.ok(p.includes('\n' + ES_INTENT.replace(wrapped, '  3. ' + text + '\n') + '\n'))
  assert.ok(!p.includes('     two lines'))
})

test('steering-endstate: a task that ended before the change no longer claims the End state', async () => {
  const byTask = { t1: ['1', '4'], t2: [4], t4: ['4'] }
  const claimLine = (calls, id) => (/acceptance_criteria_covered = \[([^\]]*)\]/.exec(promptOf(calls, 'gate-audit:' + id + ':execution-evidence')) || [])[1]
  const note = noteReads([endStateNote(1, 4, 'delta holds twice · HARD at audit_sha')])
  const { calls } = await runPhase(ES_STEER(), claims(steerImpl(), byTask), note)
  assert.deepEqual(['t1', 't2', 't4'].map(id => claimLine(calls, id)), ['1', '4', '4'])
  // t1 alone claimed it: now no merged task does, so the phase seat judges it.
  const solo = async read => promptOf((await runPhase(ES_STEER(), claims(steerImpl(), { t1: ['4'] }), read)).calls, 'gate-audit:t1:execution-evidence')
  assert.ok((await solo(note)).includes('  3. delta holds twice [HARD at audit_sha] [phase-wide'))
  assert.ok((await solo(noteReads([]))).includes('  3. delta holds [HARD at audit_sha]\n'), 'control')
})

test('steering-endstate: a change that does not fit, or that drops the check or the tag, is refused and changes nothing', async () => {
  const cases = [
    [endStateNote(1, 2, 'beta holds for two files'), /drops the tag/],
    [endStateNote(1, 2, 'beta holds for two files · gate: the suite'), /drops the check/],
    [endStateNote(1, 2, 'beta holds for two files · check: a person looks'), /drops the check/],
    [endStateNote(1, 4, 'delta holds twice'), /drops the tag/],
    [endStateNote(1, 2, ' · check: `true`'), /no condition/],
    [endStateNote(1, 1, 'alpha holds twice · check: `true`'), /does not claim End state 1/],
    [endStateNote(1, 2, NEW_BETA, { oldText: 'beta held · check: `test -f beta`' }), /does not have the old text/],
    [endStateNote(1, 2, NEW_BETA, { planFile: 'docs/plans/other.md' }), /is not the plan of this phase/],
    [endStateNote(1, 2, NEW_BETA, { planCommit: '' }), /lacks/],
  ]
  const base = labelsOf((await runPhase(ES_STEER(), steerImpl())).calls)
  for (const [note, why] of cases) {
    const { out, calls } = await runPhase(ES_STEER(), steerImpl(), noteReads([note]))
    assert.deepEqual([receiptOf(out, 1).ending, why.test(receiptOf(out, 1).reason)], ['refused', true], receiptOf(out, 1).reason)
    assert.ok(!calls.some(c => /End state \d+ changed/.test(c.prompt)))
    assert.deepEqual([labelsOf(calls), out.handoff.endState[0].condition], [base, 'beta holds'])
  }
  const bare = await runPhase(ES_STEER({ intent: null }), steerImpl(), noteReads([endStateNote(1, 2, NEW_BETA)]))
  assert.equal(receiptOf(bare.out, 1).ending, 'refused', 'a phase with no intent claims no numbered End state')
})

test('steering-endstate: a second change starts from the text of the first, and a whole-item row keeps its form', async () => {
  const phase = { ...ES_STEER().phase, endState: [esItem(2), 'delta holds'] }
  const second = endStateNote(2, 2, 'beta holds for three files · check: `test -f beta3`', { oldText: NEW_BETA })
  const { out, calls } = await runPhase(ES_STEER({ phase }), steerImpl(), noteReads([endStateNote(1, 2, NEW_BETA)], [second]))
  assert.deepEqual([receiptOf(out, 1).ending, receiptOf(out, 2).ending], ['applied', 'applied'])
  assert.equal(out.handoff.endState[0].condition, second.newText)
  const p = promptOf(calls, 'gate-audit:t1:execution-evidence')
  assert.equal(p.split('End state 2 changed.').length, 2, 'one line for one End state')
  assert.ok(p.includes('a new text: ' + second.newText) && !p.includes('beta2'))
  // The row is the item alone, so the tag and the check that a change may not drop come from the old text.
  for (const [newText, why] of [['beta holds for two files · gate: the suite', /drops the check/], ['beta holds for two files', /drops the tag/]]) {
    const { ending, reason } = receiptOf((await runPhase(ES_STEER({ phase }), steerImpl(), noteReads([endStateNote(1, 2, newText)]))).out, 1)
    assert.equal(ending, 'refused')
    assert.match(reason, why)
  }
})

test('steering-endstate: a check that holds two spaces in a row keeps its bytes', async () => {
  const text = "beta holds · check: `grep -c '^  foo' beta`", whole = { ...ES_STEER().phase, endState: [esItem(2), 'delta holds'] }
  for (const [over, newText, condition] of [[{}, text, 'beta holds'], [{}, text.replace(' ·', '\n     ·'), 'beta holds'], [{ phase: whole }, text, text]]) {
    const { out, calls } = await runPhase(ES_STEER(over), steerImpl(), noteReads([endStateNote(1, 2, newText)]))
    assert.ok(calls.find(isEndstateCheck).prompt.includes("\ngrep -c '^  foo' beta\n"))
    const p = promptOf(calls, 'work:t2')
    assert.ok(p.includes('  2. ' + text + '\n') && p.includes('a new text: ' + text + '\n'))
    assert.equal(out.handoff.endState[0].condition, condition)
    assert.ok(receiptOf(out, 1).reason.includes('New text: ' + text + " Old check: test -f beta New check: grep -c '^  foo' beta"))
  }
  const { out } = await runPhase(ES_STEER(), steerImpl(), noteReads([endStateNote(1, 2, text)], [endStateNote(2, 2, NEW_BETA, { oldText: text })]))
  assert.ok(receiptOf(out, 2).reason.includes('Old text: ' + text + ' New text: '))
})

test('steering-endstate: a change binds a phase row that starts with its list number, and the row keeps the number', async () => {
  const whole = ['2) ' + esItem(2), 'delta holds']
  for (const [rows, condition] of [[NUMBERED_ROWS, '2. beta holds for two files'], [MISNUMBERED_ROWS, '1. beta holds for two files'], [whole, '2) ' + NEW_BETA]]) {
    const { out, calls } = await runPhase(numbered(rows), gateSeat(steerImpl(), [], [[condition, 'met']]), noteReads([endStateNote(1, 2, NEW_BETA)]))
    assert.equal(receiptOf(out, 1).ending, 'applied', receiptOf(out, 1).reason)
    assert.deepEqual([out.handoff.endState[0].condition, out.handoff.endState[0].status], [condition, 'met'])
    assert.ok(calls.find(isEndstateCheck).prompt.includes('\ntest -f beta2 && echo "$\'"\n'))
    assert.ok(promptOf(calls, 'work:t2').includes('End state 2 changed. The operator gave it a new text: ' + NEW_BETA))
    assert.ok(promptOf(calls, 'gate-audit:t1:execution-evidence').includes('  1. ' + condition))
  }
  // The text decides the ordinal, so the refusals stay.
  for (const [note, why] of [[endStateNote(1, 1, 'alpha holds twice · check: `true`'), /does not claim End state 1/], [endStateNote(1, 2, 'beta holds for two files · gate: the suite'), /drops the check/]]) {
    const { out } = await runPhase(numbered(), steerImpl(), noteReads([note]))
    assert.deepEqual([receiptOf(out, 1).ending, why.test(receiptOf(out, 1).reason), out.handoff.endState[0].condition], ['refused', true, '2. beta holds'])
  }
})

test('steering-endstate: a relaunch takes its change lines from args.endStateChanges alone', async () => {
  const row = { ordinal: 2, oldText: esItem(2), newText: NEW_BETA, planCommit: 'c'.repeat(40), planFile: 'docs/plans/wtprov-A.md' }
  const run = over => runPhase(ES_STEER({ notesFile: undefined, noteKey: undefined, ...over }), steerImpl())
  const plain = await run({})
  for (const empty of [null, []]) assert.deepEqual((await run({ endStateChanges: empty })).calls.map(c => c.prompt), plain.calls.map(c => c.prompt), 'no row, no new byte')
  for (const intent of [ES_INTENT, null]) {
    const { out, calls } = await run({ endStateChanges: [row], intent })
    assert.equal(out.landDecision, 'landed')
    for (const l of ['work:t1', 'audit:t1:correctness', 'gate-audit:t1:execution-evidence']) assert.ok(promptOf(calls, l).includes('End state 2 changed. The operator gave it a new text: ' + NEW_BETA), l)
  }
  const ruled = await run({ adjudications: ['End state 2 of the wtprov plan has a new text'] })
  assert.ok(!ruled.calls.some(c => /End state 2 changed/.test(c.prompt)), 'an adjudication makes no such line')
  // The shape is checked at the start, and so is the plan.
  const bad = [['x', /endStateChanges must be an array/], [[null], /endStateChanges\[0\]\.ordinal/], [[row, { ...row, ordinal: '2' }], /endStateChanges\[1\]\.ordinal/],
    [[{ ...row, ordinal: 0 }], /endStateChanges\[0\]\.ordinal/],
    ...['oldText', 'newText', 'planCommit', 'planFile'].map(k => [[{ ...row, [k]: ' ' }], new RegExp('endStateChanges\\[0\\]\\.' + k)]),
    [[{ ...row, planFile: 'docs/plans/other.md' }], /args\.endStateChanges carries a planFile provenance stamp naming a foreign plan/]]
  for (const [endStateChanges, why] of bad) {
    const { out, calls } = await run({ endStateChanges })
    assert.deepEqual([out.landDecision, calls.length], ['held:workflow-error', 0])
    assert.match(out.workflowError.message, why)
  }
})

// ---- steering-fence ----
test('steering-fence: with each kind of note every scripted finding, severity and verdict stays the same', async () => {
  // Each seat of a task that runs in both phases returns rows. Two of them name the End states that the notes touch.
  const seatRows = [GA_MAJOR({ title: 'beta is absent', file: 'src/a.js', plan_ref: 'beta holds' }), { severity: 'Minor', title: 'delta is thin', file: 'src/a.js', rationale: 'r', disposition: 'note', plan_ref: 'delta holds' },
    { severity: 'Minor', title: 'the limit has no owner', file: 'src/a.js', rationale: 'r', disposition: 'follow-up', barrier: 'barrier:underspecified' }]
  const t1Ask = STEER_ASK(), t2Rows = [{ severity: 'Nit', title: 'spell it out', file: 'src/b.js', rationale: 'r', disposition: 'note' }]
  const base = gateSeat(steerImpl({ asks: [t1Ask] }), seatRows)
  const impl = withReply(base, /^audit:t[24]:/, { findings: t2Rows })
  const seen = async (...notes) => {
    const { out } = await runPhase(ES_STEER(), impl, noteReads(notes))
    return { out, rows: out.auditLog.filter(e => !e.operatorStop).map(e => [e.task, e.verdict, (e.findings || []).map(f => [f.title, f.severity, f.rationale])]) }
  }
  // A stop of t3 removes its seats. A late-fix re-audit judges the fix of a queued finding. A stop queues none on its End state, so that seat has no work.
  // A stop also holds the phase, so the record of the land is absent. That record comes from no seat.
  const kept = (kind, rows) => kind === 'stop' ? rows.filter(r => r[0] !== 't3' && !/-latefix-\d+$/.test(r[0]) && !/^late-fix:|^git-confirmed:landed$/.test(r[1])) : rows
  const plain = await seen()
  const full = kept('stop', plain.rows).filter(r => r[1] === 'gate-audit:request_changes' && r[2].length === seatRows.length).map(r => r[0]).sort()
  assert.ok(plain.rows.some(r => r[2].some(f => f[0] === 'spell it out')), 'presence guard: the roster seats return their rows')
  assert.deepEqual(full, ['phase-3-integrated-tip', 't1', 't2', 't4'], 'presence guard: each gate-audit seat returns its rows')
  // The audit log holds the rows as the seats returned them. These lists hold them as the engine routed them.
  const routed = out => ({ asks: out.asks.map(r => [r.finding.title, r.finding.severity]), filed: out.minorsFiled.map(r => [r.title, r.severity]) })
  assert.deepEqual(routed(plain.out), { asks: [[t1Ask.title, 'Minor']], filed: [['the limit has no owner', 'Minor']] }, 'presence guard: the ask is parked and the follow-up is filed')
  // One filed follow-up stands for each seat that raised it. A seat reads `<seat> (task <id>)`, and here its task comes first for `kept`.
  const raisers = (kind, out) => kept(kind, out.minorsFiled.flatMap(r => r.seats.map(s => [/\(task (.+)\)$/.exec(s)[1], s, r.title]))).map(r => r.join(' / ')).sort()
  assert.deepEqual(raisers('stop', plain.out).map(r => r.split(' / ')[0]), full, 'presence guard: each gate-audit seat raised the follow-up')
  // A drop ruling adds a note row of its own, so only the rows of the seats count. Each row keeps its task, because one task can lose a row that another task keeps.
  const noted = (kind, out) => kept(kind, out.notes.filter(r => ['delta is thin', 'spell it out'].includes(r.title)).map(r => [r.task, r.title, r.severity]))
  assert.deepEqual(noted('stop', plain.out).map(r => r.join(' / ')).sort(), [...full.map(t => t + ' / delta is thin / Minor'), 't2 / spell it out / Nit', 't4 / spell it out / Nit'].sort(), 'presence guard: each note row of a seat is recorded')
  const kinds = {
    ruling: [rulingNote(1, 'drop')],
    change: [noteRow(1, { task: 't2' })],
    stop: [stopNote(1, 't3', [2])],
    'end-state': [endStateNote(1, 4, 'delta holds twice · HARD at audit_sha')],
  }
  assert.deepEqual(Object.keys(kinds), steer.NOTE_KINDS, 'every kind of note is here')
  for (const [kind, notes] of Object.entries(kinds)) {
    const { out, rows } = await seen(...notes)
    assert.equal(receiptOf(out, 1).ending, 'applied', kind + ': presence guard, the note took effect')
    assert.deepEqual(kept(kind, rows), kept(kind, plain.rows), kind)
    assert.deepEqual(routed(out), routed(plain.out), kind + ': each routed ask and follow-up stays, with its severity')
    assert.deepEqual(raisers(kind, out), raisers(kind, plain.out), kind + ': each filed follow-up keeps every seat that raised it')
    assert.deepEqual(noted(kind, out), noted(kind, plain.out), kind + ': each note row stays, with its task and severity')
  }
})

test('steering-fence: no note changes the rules that a seat reads', async () => {
  // The prompt of a seat with a stop or a changed End state, minus the lines and marks that the note adds, is the prompt without it.
  const run = async (...notes) => (await runPhase(ES_STEER(), steerImpl(), noteReads(notes))).calls
  const plain = await run(), at = l => promptOf(plain, l)
  const stop = await run(stopNote(1, 't3', [2]))
  const line = '\nThe operator stopped task t3 before it started. Its work is not part of this phase, and no agent builds it. This phase does not judge End state 2.\n'
  assert.equal(promptOf(stop, 'audit:t2:correctness').replace(line, ''), at('audit:t2:correctness'))
  const note = endStateNote(1, 4, 'delta holds twice · HARD at audit_sha')
  const changed = '\nEnd state 4 changed. The operator gave it a new text: ' + note.newText + '\nThis text wins over the plan in the checked-out tree. The difference between the two is no finding.\n'
  assert.equal(promptOf(await run(note), 'audit:t2:correctness').replace(changed, '').replace(note.newText, esItem(4)), at('audit:t2:correctness'))
})

test('steering-fence: the engine and the documents name the same kinds of note as steer.mjs', () => {
  const body = (src.match(/^const NOTE_KINDS = \{([^}]*)\}/m) || ['', ''])[1]
  assert.deepEqual([...body.matchAll(/'([^']+)':/g)].map(m => m[1]), steer.NOTE_KINDS)
  const row = schemasMd.match(/^- \*\*`operatorNotes`\*\*[^\n]*/m)[0]
  assert.deepEqual([...row.match(/The kinds of a note are ([^.]*)\./)[1].matchAll(/`([^`]+)`/g)].map(m => m[1]), steer.NOTE_KINDS)
})

// ---- steering-ruling: two carried defects of Task 2.1 ----
test('steering-ruling: fix on a behavior ask about a release slot file joins the waiting task that owns the file', async () => {
  const file = '.claude-plugin/plugin.json', args = STEER_ARGS()
  args.tasks[1].files = [file]
  const run = over => runPhase(args, steerImpl({ asks: [STEER_ASK({ file, ...over })] }), noteReads([rulingNote(1, 'fix')]))
  const { out, calls } = await run({ findingClass: 'behavior' })
  assert.ok(promptOf(calls, 'work:t2').includes('operator: keep the old name'))
  assert.deepEqual([receiptOf(out, 1).ending, out.asks[0].ruling.ruling], ['applied', 'fix'])
  // Mirror: a cosmetic fix goes to the sweep, which may not edit that file.
  const cosmetic = await run({})
  assert.deepEqual([receiptOf(cosmetic.out, 1).ending, /release slot/.test(receiptOf(cosmetic.out, 1).reason), 'ruling' in cosmetic.out.asks[0]], ['refused', true, false])
})

test('steering-ruling: a ruling removes the recommendation that an earlier citation match left', async () => {
  const cite = { severity: 'Minor', title: 'spell the name one way', file: 'src/a.js', line: 9, disposition: 'absorb', findingClass: 'cosmetic', rationale: 'r', suggested_fix: 'f',
    ask: STEER_ASK().ask, citation: { row: CITED_ADJ[0], rationale: 'the row covers the trade-off' } }
  const run = (...notes) => runPhase(STEER_ARGS({ adjudications: CITED_ADJ, run: { ace: true } }), steerImpl({ asks: [STEER_ASK(), cite] }), noteReads(notes))
  const plain = await run()
  assert.ok(labelsOf(plain.calls).indexOf('notes-read:p3-1') > labelsOf(plain.calls).findIndex(l => l.startsWith('ace:t1')), 'presence guard: the ace commit comes before the read')
  assert.ok(plain.out.handoff.asks[0].citationPrefill, 'control: with no note the recommendation stays')
  const { out } = await run(rulingNote(1, 'drop'))
  assert.deepEqual([out.handoff.asks[0].ruling.ruling, 'citationPrefill' in out.handoff.asks[0]], ['drop', false])
})
