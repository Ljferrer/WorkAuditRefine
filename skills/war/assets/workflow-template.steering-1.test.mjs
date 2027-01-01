// Operator notes in a running phase: rulings, changes, receipts and the signature check
// Part of the workflow-template test split: shared definitions live in workflow-template.test-harness.mjs.
// Read that file's header before adding a test here.
// Plan 2026-12-30-steer-a-running-phase, Task 2.1 (D3/D6/D16/D17/D18/D28/D29, PIN-3). The End-state
// checks grep the name prefixes `steering-ruling: `, `steering-change: `, `note-receipt: `, `note-key: `
// and `steering-off: `. Keep each test flat, and put no number sign in a name.
import { test } from 'node:test'
import { win32 } from 'node:path'
import * as steer from './steer.mjs'
import {
  assert, src, schemasMd, runPhase, PROVISION_ARGS, defaultImpl, barrierEnv, ES_ARGS, FIX_APPLYING_BUILDS, LATE_TASK, LATE_FIX_ARGS, lateFixImpl,
  isLateFixWorker, seatOf, readFileSync, KNOWN_LAND_DECISIONS, GA_MAJOR,
  CITED_ADJ, NOTE_KEY, NOTE_LAUNCH, noteRow, rulingNote, noteReads, STEER_ASK, STEER_ARGS, SOLO_STEER, steerImpl, withReply, receiptOf, labelsOf, promptBaseSrc, helperGuard, ES_STEER,
} from './workflow-template.test-harness.mjs'

// The third wave of the chain t1, t2, t3.
const THIRD_TASK = LATE_TASK({ id: 't3', issue: 103, title: 'T3', planSlice: 'slice 3', files: ['src/c.js'], deps: ['t2'] })

// ---- steering-off ----
test('steering-off: with no notes file every label and prompt equals the engine at the merge base', async t => {
  // These two need no base commit, so they run before the skip.
  assert.throws(() => promptBaseSrc(''), /names no commit/)
  assert.throws(() => promptBaseSrc('no-such-commit'), /names no commit/)
  const base = promptBaseSrc()
  if (base === null) return t.skip('WAR_PROMPT_BASE is not defined')
  const off = { notesFile: undefined, noteKey: undefined }
  const runs = [
    ['two waves', s => runPhase(PROVISION_ARGS(), defaultImpl, {}, s)],
    ['End states', s => runPhase(ES_ARGS(), defaultImpl, {}, s)],
    ['a parked ask and an integrated-tip seat', s => runPhase(STEER_ARGS(off), steerImpl({ asks: [STEER_ASK()] }), {}, s)],
    ['an intent with End states', s => runPhase(ES_STEER(off), steerImpl(), {}, s)],
    ['a spent late fix', s => runPhase(LATE_FIX_ARGS(), lateFixImpl({ rejects: 99 }), {}, s)],
    ['a late fix in a two-wave phase', s => runPhase(STEER_ARGS(off), lateFixImpl(), {}, s)],
    ['a recovery', s => runPhase(STEER_ARGS({ ...off, recovery: { sanctioned: true } }), barrierEnv({ ok: true, preMerged: ['t1'], lateFixCharges: { t1: 2 } }), {}, s)],
    ...FIX_APPLYING_BUILDS.map(b => [b.site, b.run]),
  ]
  for (const [name, run] of runs) {
    const rows = ({ calls }) => calls.map(({ prompt, opts }) => ({ label: opts.label, prompt, agentType: opts.agentType, model: opts.model }))
    const now = rows(await run(src)), then = rows(await run(base))
    assert.ok(now.length > 5, name + ': presence guard, the phase dispatches')
    assert.deepEqual(now, then, name)
  }
})

test('steering-change: the notes read makes no dispatch without a notes file and one per read point with it', async () => {
  const reads = calls => labelsOf(calls).filter(l => l.startsWith('notes-read:'))
  assert.deepEqual(reads((await runPhase(STEER_ARGS({ notesFile: undefined, noteKey: undefined }), steerImpl())).calls), [])
  const { calls, out } = await runPhase(STEER_ARGS(), steerImpl())
  assert.deepEqual(reads(calls), ['notes-read:p3-1', 'notes-read:p3-2'])
  const at = l => labelsOf(calls).findIndex(x => x.startsWith(l))
  assert.ok(at('merge:t1') < at('notes-read:p3-1') && at('notes-read:p3-1') < at('work:t2'), 'the first read is between the waves')
  assert.ok(at('merge:t2') < at('notes-read:p3-2') && at('notes-read:p3-2') < at('evidence:'), 'the last read is after the last merge and before the evidence step')
  const read = calls[at('notes-read:p3-1')]
  assert.equal(seatOf(read.opts), 'war-helper')
  assert.match(read.prompt, /git diff --no-index [^\n]*\/dev\/null \/abs\/repo\/\.claude\/war\/runs\/run-2026\/0a1b2c3d\.notes/)
  assert.deepEqual([out.landDecision, out.operatorNotes, out.handoff.operatorNotes], ['landed', [], []])
  // The real hook admits the command. If it did not, each read would fail open and no note would count.
  const guard = helperGuard(read.prompt.match(/Run EXACTLY: ([^\n]+)/)[1])
  assert.equal(guard.status, 0, guard.stderr)
  // A reply that keeps the "+" of each diff line still counts.
  const plus = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': { added: 1, lines: ['+' + JSON.stringify(noteRow(1, { task: 't2' }))] } })
  assert.deepEqual([receiptOf(plus.out, 1).ending, labelsOf(plus.calls).some(l => l.endsWith(':again'))], ['applied', false])
})

test('steering-change: the last read and its late fix come before the End-state checks, and each later wave has a read', async () => {
  const phase = { ...STEER_ARGS().phase, endState: [{ condition: 'c', tag: 'check', check: 'true' }] }
  const last = await runPhase(STEER_ARGS({ phase }), steerImpl(), noteReads([], [noteRow(1, { task: 't1' })]))
  const at = l => labelsOf(last.calls).indexOf(l)
  assert.ok(at('merge:t2') < at('notes-read:p3-2') && at('notes-read:p3-2') < at('merge:p3-latefix-1') && at('merge:p3-latefix-1') < at('endstate-check:phase-3'), labelsOf(last.calls).join(' '))
  const chain = await runPhase(STEER_ARGS({ tasks: [...STEER_ARGS().tasks, THIRD_TASK] }), steerImpl(), noteReads([], [noteRow(1, { task: 't3' })]))
  assert.ok(chain.calls.find(c => c.opts.label === 'work:t3').prompt.includes('also trim the name'), 'the read before the third wave reaches t3')
  assert.equal(receiptOf(chain.out, 1).ending, 'applied')
})

// ---- note-key ----
test('note-key: the engine accepts the signature that steer.mjs writes, and no other', async () => {
  const text = 'na\u00efve \u2014 "quoted" \\ back\nline two \u{1f600} \u007f \u2028 end'
  const good = [noteRow(1, { task: 't2', text }), noteRow(2, { task: 't2', text: 'x'.repeat(1900), 10: 'ten', 9: { b: [1, { z: 1, a: null }], a: true } })]
  const signed = noteRow(3, { task: 't2', text: 'signed text' })
  const { sig, ...unsigned } = noteRow(4, { task: 't2', text: 'unsigned text' })
  const bad = [{ ...signed, text: 'changed text' }, unsigned, noteRow(5, { task: 't2', text: 'foreign key text' }, 'cd'.repeat(32)),
    noteRow(6, { task: 't2', text: 'other launch text', launch: 'ffffffff' }), { ...noteRow(7, { task: 't2', text: 'short sig text' }), sig: 'ab' }]
  for (const r of good) assert.ok(steer.verifyRow(r, NOTE_KEY, NOTE_LAUNCH), 'steer.mjs accepts its own row')
  for (const r of bad) assert.ok(!steer.verifyRow(r, NOTE_KEY, NOTE_LAUNCH), 'steer.mjs refuses ' + r.id)
  const { out, calls, logs } = await runPhase(STEER_ARGS(), steerImpl(), noteReads([...good, ...bad]))
  assert.deepEqual(good.map((r, i) => receiptOf(out, i + 1).ending), ['applied', 'applied'])
  for (const r of bad) {
    const receipt = out.operatorNotes.find(x => x.id === r.id)
    assert.equal(receipt.ending, 'refused', r.id)
    assert.match(receipt.reason, /signature|launch/)
    assert.ok(!calls.some(c => c.prompt.includes(r.text)), 'no prompt carries the text of ' + r.id)
  }
  assert.ok(calls.some(c => c.prompt.includes(text)), 'control: the signed text reaches a prompt')
  assert.ok(![...logs, ...calls.map(c => c.prompt)].some(x => String(x).includes(NOTE_KEY)), 'no log line and no prompt shows the key')
  assert.ok(!JSON.stringify(out).includes(NOTE_KEY), 'the return does not show the key')
})

test('note-key: a notes file with no key refuses every note', async () => {
  for (const noteKey of [undefined, '', null]) {
    const { out, calls } = await runPhase(STEER_ARGS({ noteKey }), steerImpl(), noteReads([noteRow(1, { task: 't2' })]))
    assert.deepEqual([out.landDecision, out.operatorNotes.length, receiptOf(out, 1).ending], ['landed', 1, 'refused'])
    assert.match(receiptOf(out, 1).reason, /no note key/)
    assert.ok(!calls.some(c => c.prompt.includes('also trim the name')))
    assert.ok(!labelsOf(calls).some(l => l.endsWith(':again')), 'a second read cannot help')
  }
})

test('note-key: a row that was copied wrong is read once more, and a good copy at a later read still counts', async () => {
  const row = noteRow(1, { task: 't2' }), wrong = { ...row, text: 'also trim the nane' }
  const reply = rows => ({ added: rows.length, lines: rows.map(r => JSON.stringify(r)) })
  const once = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': (p, o) => reply([/:again$/.test(o.label) ? row : wrong]) })
  assert.deepEqual(labelsOf(once.calls).filter(l => l.startsWith('notes-read:')).slice(0, 2), ['notes-read:p3-1', 'notes-read:p3-1:again'])
  assert.deepEqual([once.out.operatorNotes.length, receiptOf(once.out, 1).ending], [1, 'applied'])
  // The first read is bad twice: the note is refused. The last read has it right, and t2 already ran.
  const late = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': (p, o) => reply([/p3-1/.test(o.label) ? wrong : row]) })
  assert.deepEqual([late.out.operatorNotes.length, receiptOf(late.out, 1).ending], [1, 'applied'], 'one receipt, and the signed row wins')
  // The first read accepts the note, and the last read has only a wrong copy: the note stays applied.
  const kept = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': (p, o) => reply([/p3-1/.test(o.label) ? row : wrong]) })
  assert.deepEqual([kept.out.operatorNotes.length, receiptOf(kept.out, 1).ending, receiptOf(kept.out, 1).sha], [1, 'applied', '2'.repeat(40)])
  // A row that is cut short is read again, although the count is right.
  const cut = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': (p, o) => /:again$/.test(o.label) ? reply([row]) : { added: 1, lines: [JSON.stringify(row).slice(0, 40)] } })
  assert.ok(labelsOf(cut.calls).includes('notes-read:p3-1:again'))
  // A missing row is seen by the count, and a bad row that repeats the id of a signed one changes nothing.
  const short = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': (p, o) => /:again$/.test(o.label) ? reply([row, wrong]) : { added: 2, lines: [] } })
  assert.deepEqual([short.out.operatorNotes.length, receiptOf(short.out, 1).ending], [1, 'applied'])
  // Rows that arrive as objects carry the same signature, and a reply with no count is not read again.
  const objects = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': { lines: [row] } })
  assert.deepEqual([receiptOf(objects.out, 1).ending, labelsOf(objects.calls).some(l => l.endsWith(':again'))], ['applied', false])
})

test('note-key: a dead, throwing or garbled read holds nothing', async () => {
  // A bare null means the healthy default of the harness, so the dead read is a function that returns null.
  const dead = () => null
  for (const reply of [dead, {}, { detail: 'fatal: no such path' }, { lines: 'x' }, { added: 3, lines: ['not json', null, 7, '[1]', '{}'] },
    () => { throw new Error('schema') }, () => { throw new Error('session limit') }]) {
    const { out, logs } = await runPhase(STEER_ARGS(), steerImpl(), { 'notes-read': reply })
    assert.deepEqual([out.landDecision, out.landed, out.escalated, out.operatorNotes], ['landed', ['t1', 't2'], [], []], String(reply))
    if (reply === dead) assert.ok(logs.some(l => /returned no lines/.test(l)), 'the engine saw the dead read')
  }
})

test('note-key: a notes file path with backslashes names the same launch', async () => {
  // The path that steer.mjs writes on Windows. The control is the same path with the name of another launch.
  for (const [launch, ending] of [[NOTE_LAUNCH, 'applied'], ['ffffffff', 'refused']]) {
    const { out } = await runPhase(STEER_ARGS({ notesFile: win32.join('C:\\repo\\.claude\\war\\runs\\run-2026', launch + '.notes') }), steerImpl(), noteReads([noteRow(1, { task: 't2' })]))
    assert.deepEqual([out.landDecision, receiptOf(out, 1).ending, /another launch/.test(receiptOf(out, 1).reason)], ['landed', ending, ending === 'refused'])
  }
})

// ---- steering-ruling ----
test('steering-ruling: fix on a cosmetic ask lands through the sweep, and the ask keeps its ruling', async () => {
  const { out, calls } = await runPhase(STEER_ARGS(), withReply(steerImpl({ asks: [STEER_ASK()] }), /^polish:/, { ace_diff_files: ['src/a.js'], operator_notes: ['n00000001'] }), noteReads([rulingNote(1, 'fix')]))
  const sweep = calls.find(c => c.opts.label === 'polish:phase-3')
  assert.ok(sweep.prompt.includes('keep the old name') && sweep.prompt.includes('Keep the old name or the new name?'), 'the sweep worker reads the question and the operator words')
  assert.ok(sweep.prompt.includes('Operator-Note: n00000001'), 'the sweep commit names the note')
  assert.ok(sweep.prompt.includes('Return `operator_notes`') && sweep.opts.schema.properties.operator_notes, 'the worker is asked for the note ids, and its schema takes them')
  assert.deepEqual([out.landDecision, receiptOf(out, 1).ending, receiptOf(out, 1).sha], ['landed', 'applied', 'deadbeef'], 'the receipt names the commit that the sweep merged')
  assert.deepEqual(out.handoff.asks.map(a => [a.question, a.ruling]), [['Keep the old name or the new name?', { note: 'n00000001', ruling: 'fix', text: 'keep the old name' }]])
  assert.deepEqual([out.minorsFiled, out.carriedPhaseClose, out.carriedTasks], [[], [], []])
  // Control: the unruled ask stays parked with no ruling and no sweep.
  const none = await runPhase(STEER_ARGS(), steerImpl({ asks: [STEER_ASK()] }))
  assert.ok(!none.calls.some(c => c.opts.label === 'polish:phase-3'))
  assert.ok(!('ruling' in none.out.handoff.asks[0]))
})

test('steering-ruling: fix puts the fix of the seat before the operator words', async () => {
  const sweepOf = async suggested_fix => (await runPhase(STEER_ARGS(), steerImpl({ asks: [STEER_ASK({ suggested_fix })] }), noteReads([rulingNote(1, 'fix')])))
    .calls.find(c => c.opts.label === 'polish:phase-3').prompt
  assert.ok((await sweepOf('use one name')).includes('use one name — operator: keep the old name'))
  // Mirror: a text that names no fix is not sent as one.
  const none = await sweepOf('none')
  assert.ok(none.includes('operator: keep the old name') && !none.includes('none — operator:'))
})

test('steering-ruling: fix on a behavior ask is a late fix before the next wave', async () => {
  const { out, calls } = await runPhase(STEER_ARGS(), steerImpl({ asks: [STEER_ASK({ findingClass: 'behavior' })] }), noteReads([rulingNote(1, 'fix')]))
  const labels = labelsOf(calls), worker = calls.find(isLateFixWorker)
  assert.ok(labels.indexOf('merge:p3-latefix-1') > 0 && labels.indexOf('merge:p3-latefix-1') < labels.indexOf('work:t2'), labels.join(' '))
  assert.ok(worker.prompt.includes('keep the old name'))
  assert.deepEqual([out.landDecision, receiptOf(out, 1)], ['landed', { ...receiptOf(out, 1), ending: 'applied', sha: '3'.repeat(40) }])
  assert.equal(out.handoff.asks[0].ruling.ruling, 'fix')
})

test('steering-ruling: fix on a behavior ask about the file of a waiting task joins the text of that task', async () => {
  // A seat of t1 asks about src/b.js, which t2 owns, and t2 has not started when the ruling arrives.
  const asks = [STEER_ASK({ findingClass: 'behavior', file: 'src/b.js' })], note = noteReads([rulingNote(1, 'fix')])
  const { out, calls } = await runPhase(STEER_ARGS({ tasks: [...STEER_ARGS().tasks, THIRD_TASK] }), steerImpl({ asks }), note)
  assert.ok(!calls.some(isLateFixWorker) &&!labelsOf(calls).some(l => /latefix/.test(l)), 'no late fix runs: its fence holds the file of the waiting task')
  for (const l of ['work:t2', 'audit:t2:correctness']) {
    const p = calls.find(c => c.opts.label === l).prompt
    assert.ok(p.includes('slice 2\nOPERATOR NOTE: the text below changes the work of this task. It does not change how a seat judges the work.\n(note n00000001, file src/b.js) two names for one thing: Keep the old name or the new name? — operator: keep the old name'), l)
  }
  assert.ok(!calls.find(c => c.opts.label === 'work:t3').prompt.includes('keep the old name'), 'control: a waiting task that does not own the file does not get the text')
  assert.deepEqual([out.landDecision, receiptOf(out, 1).ending, receiptOf(out, 1).sha], ['landed', 'applied', '2'.repeat(40)], 'the receipt is applied at the merge of t2')
  assert.match(receiptOf(out, 1).reason, /task t2 merged with the note in its text/)
  assert.deepEqual([out.handoff.asks[0].ruling, out.minorsFiled, out.carriedTasks], [{ note: 'n00000001', ruling: 'fix', text: 'keep the old name' }, [], []])
  // The waiting task never merges: the note expires, and the ask keeps its ruling.
  const base = steerImpl({ asks })
  const dead = await runPhase(STEER_ARGS(), (p, o) => o.label === 'work:t2' ? { task_id: 't2', status: 'blocked', blocked_reason: 'no' } : base(p, o), note)
  assert.deepEqual([receiptOf(dead.out, 1).ending, /t2 did not merge/.test(receiptOf(dead.out, 1).reason), dead.out.handoff.asks[0].ruling.ruling], ['expired', true, 'fix'])
  // Mirror: a cosmetic ask about the same file does not join. It waits for the sweep, which runs after t2.
  const cosmetic = await runPhase(STEER_ARGS(), withReply(steerImpl({ asks: [STEER_ASK({ file: 'src/b.js' })] }), /^polish:/, { ace_diff_files: ['src/b.js'], operator_notes: ['n00000001'] }), note)
  assert.ok(!cosmetic.calls.find(c => c.opts.label === 'work:t2').prompt.includes('keep the old name'))
  assert.ok(labelsOf(cosmetic.calls).includes('polish:phase-3'))
  assert.equal(receiptOf(cosmetic.out, 1).ending, 'applied')
})

test('steering-ruling: file makes one follow-up with the operator words, and drop is a note', async () => {
  const asks = [STEER_ASK()]
  const file = await runPhase(STEER_ARGS(), steerImpl({ asks }), noteReads([rulingNote(1, 'file')]))
  assert.equal(file.out.minorsFiled.length, 1)
  const row = file.out.minorsFiled[0]
  assert.deepEqual([row.barrier, row.disposition, row.task, 'ask' in row], ['barrier:trade-off', 'follow-up', 't1', false])
  assert.match(row.rationale, /operator ruling file \(note n00000001\): keep the old name/)
  assert.match(file.out.handoff.followUps[0].reason, /keep the old name/)
  assert.equal(receiptOf(file.out, 1).ending, 'applied')
  assert.deepEqual([file.out.asks.length, file.out.handoff.asks[0].ruling.ruling], [1, 'file'])
  const drop = await runPhase(STEER_ARGS(), steerImpl({ asks }), noteReads([rulingNote(1, 'drop')]))
  assert.deepEqual([drop.out.minorsFiled, receiptOf(drop.out, 1).ending, drop.out.handoff.asks[0].ruling.ruling], [[], 'applied', 'drop'])
  assert.ok(drop.out.notes.some(n => /operator ruling drop \(note n00000001\): keep the old name/.test(n.rationale)), 'the report holds the ruling')
})

test('steering-ruling: a citation absorb that the sweep merges leaves a ruled ask in place', async () => {
  const cite = { severity: 'Minor', title: 'spell the name one way', file: 'src/a.js', line: 9, disposition: 'absorb', findingClass: 'cosmetic', phaseClose: true, rationale: 'r', suggested_fix: 'f',
    ask: STEER_ASK().ask, citation: { row: CITED_ADJ[0], rationale: 'the row covers the trade-off' } }
  const run = (afk, ...notes) => runPhase(STEER_ARGS({ adjudications: CITED_ADJ, run: { afk } }), withReply(steerImpl({ asks: [STEER_ASK(), cite] }), /^polish:/, { ace_diff_files: ['src/a.js'] }), noteReads(notes))
  for (const afk of [true, false]) {
    const { out, logs } = await run(afk, rulingNote(1, 'drop'))
    assert.ok(out.aced.some(a => a.finding.title === cite.title && a.citation), 'presence guard: the sweep merged the citation absorb')
    assert.deepEqual([out.landDecision, receiptOf(out, 1).ending, out.asks.length], ['landed', 'applied', 1], 'afk ' + afk)
    assert.deepEqual(out.handoff.asks[0].ruling, { note: 'n00000001', ruling: 'drop', text: 'keep the old name' })
    assert.ok(!('citationPrefill' in out.handoff.asks[0]), 'a ruled ask asks for no confirmation')
    assert.ok(logs.some(l => /parked ask that note n00000001 already ruled/.test(l)))
  }
  // Control: an unruled ask keeps the old arms.
  assert.deepEqual((await run(true)).out.asks, [])
  assert.ok((await run(false)).out.handoff.asks[0].citationPrefill)
})

test('steering-ruling: a ruling that fits no open ask is refused with a reason', async () => {
  const run = async (asks, notes, over = {}) => (await runPhase(STEER_ARGS(over), steerImpl({ asks }), noteReads(notes))).out
  const unknown = await run([STEER_ASK()], [rulingNote(1, 'drop', { ask: { task: 't1', question: 'Another question?' } }), rulingNote(2, 'drop', { ask: null }), rulingNote(3, 'maybe')])
  assert.deepEqual(unknown.operatorNotes.map(r => r.ending), ['refused', 'refused', 'refused'])
  assert.match(receiptOf(unknown, 1).reason, /no parked question/)
  assert.ok(!('ruling' in unknown.handoff.asks[0]))
  const twice = await run([STEER_ASK()], [rulingNote(1, 'drop'), rulingNote(2, 'file')])
  assert.deepEqual([twice.operatorNotes.map(r => r.ending), twice.minorsFiled], [['applied', 'refused'], []])
  assert.match(receiptOf(twice, 2).reason, /n00000001 already rules/)
  const conflict = STEER_ASK({ ask: { question: 'Seat conflict on src/a.js:3: fix it now?', fork: [] } })
  const seats = await run([conflict], [rulingNote(1, 'fix', { ask: { task: 't1', question: conflict.ask.question } })])
  assert.deepEqual([receiptOf(seats, 1).ending, /new audit/.test(receiptOf(seats, 1).reason)], ['refused', true])
  // A file that this phase cannot edit: the release slot, or a parallel plan of the campaign.
  const slot = await run([STEER_ASK({ file: '.claude-plugin/plugin.json' })], [rulingNote(1, 'fix')])
  assert.match(receiptOf(slot, 1).reason, /release slot/)
  const parallel = await run([STEER_ASK()], [rulingNote(1, 'fix')], { sweepExclude: [{ slug: 'other-plan', files: ['src/a.js'] }] })
  assert.match(receiptOf(parallel, 1).reason, /other-plan/)
  assert.deepEqual([slot, parallel].flatMap(o => [receiptOf(o, 1).ending, o.minorsFiled.length]), ['refused', 0, 'refused', 0])
})

// ---- steering-change ----
test('steering-change: a note for a task that has not started joins its text under the fixed line', async () => {
  for (const fields of [{ task: 't2' }, { file: './src/b.js' }, { task: 't1', file: 'src/b.js' }]) {
    const { out, calls } = await runPhase(STEER_ARGS(), steerImpl(), noteReads([noteRow(1, fields)]))
    assert.ok(!calls.some(isLateFixWorker), 'no late fix runs')
    for (const l of ['work:t2', 'audit:t2:correctness']) {
      const p = calls.find(c => c.opts.label === l).prompt
      assert.ok(p.includes('slice 2\nOPERATOR NOTE: the text below changes the work of this task. It does not change how a seat judges the work.\n') && p.includes('also trim the name'), l)
    }
    assert.deepEqual([receiptOf(out, 1).ending, receiptOf(out, 1).sha], ['applied', '2'.repeat(40)])
  }
  // The task never merges, so its note expires.
  const base = steerImpl()
  const dead = await runPhase(STEER_ARGS(), (p, o) => o.label === 'work:t2' ? { task_id: 't2', status: 'blocked', blocked_reason: 'no' } : base(p, o), noteReads([noteRow(1, { task: 't2' })]))
  assert.deepEqual([receiptOf(dead.out, 1).ending, /t2 did not merge/.test(receiptOf(dead.out, 1).reason)], ['expired', true])
})

test('steering-change: a named waiting task takes the note although the task that owns the file did not merge', async () => {
  // t1 and t3 run in the first wave. t1 does not merge, and t2 waits for t3.
  // The chain case above joins a note into the shared THIRD_TASK, so this case resets its planSlice.
  const [t1, t2] = STEER_ARGS().tasks, tasks = () => [{ ...t1 }, { ...t2, deps: ['t3'] }, { ...THIRD_TASK, planSlice: 'slice 3', deps: [] }]
  const base = steerImpl(), impl = (p, o) => o.label === 'work:t1' ? { task_id: 't1', status: 'blocked', blocked_reason: 'no' } : base(p, o)
  const run = fields => runPhase(STEER_ARGS({ tasks: tasks() }), impl, noteReads([noteRow(1, { file: 'src/a.js', ...fields })]))
  const { out, calls } = await run({ task: 't2' })
  const labels = labelsOf(calls)
  assert.ok(labels.indexOf('notes-read:p3-1') >= 0 && labels.indexOf('notes-read:p3-1') < labels.indexOf('work:t2'), labels.join(' '))
  assert.ok(calls.find(c => c.opts.label === 'work:t2').prompt.includes('(note n00000001, file src/a.js) also trim the name'))
  assert.deepEqual([out.landed.includes('t1'), receiptOf(out, 1).ending, receiptOf(out, 1).sha], [false, 'applied', '2'.repeat(40)])
  // Control: a note that names no waiting task expires on the same file.
  const unnamed = await run({})
  assert.deepEqual([receiptOf(unnamed.out, 1).ending, /t1, which did not merge/.test(receiptOf(unnamed.out, 1).reason)], ['expired', true])
  assert.ok(!unnamed.calls.some(c => c.prompt.includes('also trim the name')), 'no agent reads the text')
})

test('steering-change: a change to a merged task is a late fix with its own budget and both trailers', async () => {
  // roundLimit 1: the note still gets its two rounds, and the gate-audit defect of t1 still gets the one of t1.
  const { out, calls } = await runPhase(STEER_ARGS({ run: { roundLimit: 1 } }), steerImpl({ rejects: 1, gaFindings: [GA_MAJOR()], gaVerdict: 'request_changes' }), noteReads([noteRow(1, { task: 't1', file: 'src/a.js' })]))
  const labels = labelsOf(calls), workers = calls.filter(c => isLateFixWorker(c) && c.opts.label.includes(':n0'))
  assert.deepEqual(workers.map(c => c.opts.label), ['late-fix:t1:n00000001:r1', 'late-fix:t1:n00000001:r2'], 'the note has two rounds of its own')
  assert.ok(labels.includes('late-fix:t1:r1'), 'the origin task is not charged')
  assert.ok(labels.indexOf('merge:p3-latefix-1') < labels.indexOf('work:t2'), 'the later task builds on the change')
  for (const w of workers) assert.ok(w.prompt.includes('`Late-Fix: t1:0`') && w.prompt.includes('`Operator-Note: n00000001`') && !/Late-Fix: t1:[1-9]/.test(w.prompt), 'both trailers ride the commit')
  const merge = calls.find(c => c.opts.label === 'merge:p3-latefix-1')
  assert.match(merge.prompt, /trailers:key=Operator-Note,.*does not carry the value n00000001, return conflict/, 'the merge checks the trailer that the receipt depends on')
  const audit = calls.find(c => /^audit:p3-latefix-1:/.test(c.opts.label)).prompt
  assert.ok(audit.includes('also trim the name') && audit.includes('It does not change how a seat judges the work.'))
  assert.deepEqual([out.landDecision, receiptOf(out, 1).ending, out.carriedTasks, out.escalated], ['landed', 'applied', [], []])
  assert.deepEqual(out.auditLog.filter(a => a.operatorNote).map(a => [a.operatorNote, a.fixRounds]), [['n00000001', 1], ['n00000001', 2]])
})

test('steering-change: a change on a file that this phase cannot edit is refused', async () => {
  const SLOT = '.claude-plugin/plugin.json'
  const notes = noteReads([noteRow(1, { file: SLOT }), noteRow(2, { file: 'src/z.js' })])
  const run = (mode, read = notes, over = {}) => runPhase(STEER_ARGS({ sweepExclude: [{ slug: 'other-plan', files: ['src/z.js'], ...mode }], ...over }), steerImpl(), read)
  const { out, calls } = await run({})
  assert.deepEqual(out.operatorNotes.map(r => r.ending), ['refused', 'refused'])
  assert.match(receiptOf(out, 1).reason, /release slot/)
  assert.match(receiptOf(out, 2).reason, /other-plan/)
  assert.ok(!calls.some(isLateFixWorker), 'no late fix runs')
  // A waiting task that the note names takes the text only when it owns the file.
  const named = noteReads([noteRow(1, { task: 't2', file: './' + SLOT }), noteRow(2, { task: 't2', file: 'src/z.js' })])
  const [t1, t2] = STEER_ARGS().tasks, workOf = (r, id) => r.calls.find(c => c.opts.label === 'work:' + id).prompt
  const foreign = await run({}, named)
  assert.deepEqual(foreign.out.operatorNotes.map(r => r.ending), ['refused', 'refused'])
  assert.match(receiptOf(foreign.out, 1).reason, /release slot/)
  assert.match(receiptOf(foreign.out, 2).reason, /other-plan/)
  assert.ok(!workOf(foreign, 't2').includes('also trim the name') && !foreign.calls.some(isLateFixWorker), 'no agent reads the text')
  // The file of a third waiting task is no file of t2 either. The engine adds to the slice of a task
  // object, and another test may have run THIRD_TASK, so this copy has a slice of its own.
  const third = await run({}, named, { tasks: [t1, t2, { ...THIRD_TASK, planSlice: 'slice 3', files: [SLOT, 'src/z.js'] }] })
  assert.deepEqual(third.out.operatorNotes.map(r => r.ending), ['refused', 'refused'])
  assert.ok(!['t2', 't3'].some(id => workOf(third, id).includes('also trim the name')))
  // Control: a task that owns both files takes both notes, named or not.
  for (const read of [named, notes]) {
    const owned = await run({}, read, { tasks: [t1, { ...t2, files: [SLOT, 'src/z.js'] }] })
    assert.deepEqual(owned.out.operatorNotes.map(r => r.ending), ['applied', 'applied'])
    assert.equal(workOf(owned, 't2').split('also trim the name').length, 3)
  }
  // Mirror: no parallel branch edits the file of a stacked plan, so the change on it is a late fix.
  const stacked = await run({ mode: 'stacked' })
  assert.deepEqual([stacked.out.operatorNotes.map(r => r.ending), stacked.calls.filter(isLateFixWorker).length], [['refused', 'applied'], 1])
})

test('steering-change: two notes on one file stay two rows with two commits', async () => {
  const { out, calls } = await runPhase(STEER_ARGS(), steerImpl(), noteReads([noteRow(1, { file: 'src/a.js' }), noteRow(2, { file: 'src/a.js' })]))
  assert.deepEqual(labelsOf(calls).filter(l => /^merge:p3-latefix/.test(l)), ['merge:p3-latefix-1', 'merge:p3-latefix-2'])
  assert.deepEqual(out.operatorNotes.map(r => r.ending), ['applied', 'applied'])
  // Two rulings on findings with one file and one title: only the note id tells the rows apart.
  const second = { question: 'And the comment above it?', fork: ['keep', 'cut'] }
  const asks = [STEER_ASK({ findingClass: 'behavior' }), STEER_ASK({ findingClass: 'behavior', ask: second })]
  const ruled = await runPhase(STEER_ARGS(), steerImpl({ asks }), noteReads([rulingNote(1, 'fix'), rulingNote(2, 'fix', { ask: { task: 't1', question: second.question } })]))
  assert.deepEqual(labelsOf(ruled.calls).filter(l => /^merge:p3-latefix/.test(l)), ['merge:p3-latefix-1', 'merge:p3-latefix-2'])
  assert.deepEqual(ruled.out.operatorNotes.map(r => r.ending), ['applied', 'applied'])
})

test('steering-change: the pass before a later wave takes only the rows of notes', async () => {
  // A carried row on the file of a pre-merged task is on the queue before the first wave.
  const carried = { ...GA_MAJOR({ file: 'src/a.js', title: 'carried defect' }), task: 't0', findingClass: 'behavior', roster: [{ lens: 'correctness' }], planSlug: 'wtprov-a' }
  const base = steerImpl()
  const { out, calls } = await runPhase(STEER_ARGS({ tasks: [...STEER_ARGS().tasks, THIRD_TASK], recovery: { sanctioned: true }, seededTasks: [carried] }),
    (p, o) => o.dispatchKind === 'provision-barrier' ? { ok: true, preMerged: ['t1'], integrationTip: 'a'.repeat(40) } : base(p, o), noteReads([noteRow(1, { task: 't1' })]))
  const labels = labelsOf(calls), at = l => labels.indexOf(l)
  assert.ok(at('late-fix:t1:n00000001:r1') > 0 && at('late-fix:t1:n00000001:r1') < at('work:t3'), labels.join(' '))
  assert.ok(at('late-fix:t1:r1') > at('evidence:phase-3'), 'the carried row waits for the pass at the end')
  assert.deepEqual([receiptOf(out, 1).ending, out.landDecision], ['applied', 'landed'])
})

test('steering-change: a late fix that merged before the evidence step gets the integrated-tip gate and its seat', async () => {
  const note = noteReads([noteRow(1, { task: 't1' })])
  const SEAT = 'gate-audit:phase-3:integrated-tip', find = (calls, l) => calls.find(c => c.opts.label === l)
  const shapes = {
    'a tested task': [SOLO_STEER(), steerImpl()],
    'no tested task merged': [SOLO_STEER({ tasks: [LATE_TASK({ requiresTest: false })] }), steerImpl()],
    'merged before a relaunch': [SOLO_STEER({ recovery: { sanctioned: true } }), (p, o) => o.dispatchKind === 'provision-barrier' ? { ok: true, preMerged: ['t1'], integrationTip: 'a'.repeat(40) } : steerImpl()(p, o)],
  }
  for (const [name, [args, impl]] of Object.entries(shapes)) {
    const { calls, out } = await runPhase(args, impl, note)
    const evidence = find(calls, 'evidence:phase-3').prompt, seat = find(calls, SEAT)
    assert.ok(evidence.includes('Return integratedTipGate = {') && evidence.includes('late fix from an operator note'), name)
    assert.ok(!evidence.includes('a same-repo dep edge exists'), name + ': the reason is not a dep edge')
    assert.ok(seat && seat.prompt.includes('- t1: slice 1'), name + ': the seat judges the fixed task')
    assert.ok(!seat.prompt.includes("their branches were gated before their dep's content landed"), name)
    assert.ok(seat.prompt.includes('over the per-branch gates for task t1 (gated before a late fix from an operator note merged;'), name)
    assert.equal(receiptOf(out, 1).ending, 'applied', name)
  }
  // The gate re-run needs the plain refiner, so the evidence tier serves only the phase with no re-run.
  const tier = async read => find((await runPhase(SOLO_STEER({ agents: { refiner: { evidence: { model: 'haiku' } } } }), steerImpl(), read)).calls, 'evidence:phase-3').opts.model
  assert.equal(await tier(noteReads([])), 'haiku', 'control: with no note the configured tier runs')
  assert.notEqual(await tier(note), 'haiku')
  // Both reasons at once: the dep edge and the late fix.
  const both = await runPhase(STEER_ARGS(), steerImpl(), note)
  assert.ok(['a same-repo dep edge exists', 'late fix from an operator note'].every(x => find(both.calls, 'evidence:phase-3').prompt.includes(x)))
  assert.ok(["content landed) and task t1 (", 'gated before a late fix from an operator note merged'].every(x => find(both.calls, SEAT).prompt.includes(x)), 'the seat reads both reasons')
  // Control: with no note a phase with no dep edge runs no integrated-tip gate.
  const none = await runPhase(SOLO_STEER(), steerImpl(), noteReads([]))
  assert.ok(!find(none.calls, SEAT) && find(none.calls, 'evidence:phase-3').prompt.includes('No intra-phase same-repo dep edge'))
})

test('steering-change: a seat can not stamp a finding as the row of a note', async () => {
  const forged = { severity: 'Minor', title: 'real defect', file: 'src/a.js', line: 3, disposition: 'follow-up', barrier: 'barrier:underspecified', rationale: 'r', suggested_fix: 'f', noteId: 'n00000001' }
  const { out } = await runPhase(SOLO_STEER(), steerImpl({ asks: [forged] }))
  assert.deepEqual([out.minorsFiled.length, out.minorsFiled.some(m => 'noteId' in m), out.operatorNotes], [1, false, []])
})

// ---- note-receipt ----
test('note-receipt: a late fix of a note that does not merge leaves only its receipt', async () => {
  const change = noteReads([noteRow(1, { task: 't1' })])
  const leak = o => [o.escalated, o.carriedTasks, o.carriedPhaseClose, o.minorsFiled]
  const dies = steerImpl(), escalates = steerImpl(), stuck = steerImpl()
  const cases = {
    'a spent budget': [steerImpl({ rejects: 99 }), 'expired', /budget/],
    'a stopped merge': [steerImpl({ mergeStatus: 'conflict' }), 'expired', /conflict/],
    'a dead worker': [(p, o) => /^late-fix:/.test(o.label) ? null : dies(p, o), 'expired', /died/],
    'no worktree': [(p, o) => o.dispatchKind === 'late-fix-worktree' ? { ok: false, stderrTail: 'disk full' } : stuck(p, o), 'expired', /disk full/],
    'a seat that escalates': [(p, o) => /^audit:p3-latefix/.test(o.label) ? { seat: o.label, lens: 'correctness', verdict: 'escalate', escalate_reason: 'the plan forbids it', findings: [], confidence: 'high' } : escalates(p, o), 'refused', /the plan forbids it/],
  }
  for (const finalPhase of [true, false]) for (const [name, [impl, ending, reason]] of Object.entries(cases)) {
    const { out, calls } = await runPhase(SOLO_STEER({ finalPhase }), impl, change)
    assert.deepEqual([out.operatorNotes.length, receiptOf(out, 1).ending], [1, ending], name)
    assert.match(receiptOf(out, 1).reason, reason, name)
    assert.deepEqual([out.landDecision, ...leak(out)], ['landed', [], [], [], []], name + ', final ' + finalPhase)
    if (name === 'a spent budget') assert.equal(calls.filter(isLateFixWorker).length, 2)
  }
  // Control: the same exit for a row with no note holds the final phase and carries on the other one.
  const seat = { rejects: 99 }
  assert.equal((await runPhase(LATE_FIX_ARGS(), lateFixImpl(seat))).out.escalated[0].reason, 'late-defect')
  assert.equal((await runPhase(LATE_FIX_ARGS({ finalPhase: false }), lateFixImpl(seat))).out.carriedTasks.length, 1)
})

test('note-receipt: a phase that merges nothing, or that already holds, expires a change', async () => {
  const base = steerImpl(), blocked = id => (p, o) => o.label === 'work:' + id ? { task_id: id, status: 'blocked', blocked_reason: 'no' } : base(p, o)
  for (const finalPhase of [true, false]) {
    const notes = [noteRow(1, { task: 't1' }), noteRow(2, { file: 'src/z.js' }), noteRow(3, { file: 'src/a.js' })]
    const none = await runPhase(SOLO_STEER({ finalPhase }), blocked('t1'), noteReads(notes))
    assert.deepEqual([none.out.landed, none.out.operatorNotes.map(r => r.ending)], [[], ['expired', 'expired', 'expired']])
    assert.match(receiptOf(none.out, 2).reason, /no merged/)
    assert.match(receiptOf(none.out, 3).reason, /t1, which did not merge/)
    const held = await runPhase(STEER_ARGS({ finalPhase, tasks: [LATE_TASK(), LATE_TASK({ id: 't2', issue: 102, files: ['src/b.js'] })] }), blocked('t2'), noteReads([noteRow(1, { task: 't1' })]))
    assert.deepEqual([held.out.landDecision, receiptOf(held.out, 1).ending, /already holds/.test(receiptOf(held.out, 1).reason)], ['held:escalation', 'expired', true])
    for (const { out } of [none, held]) assert.deepEqual([out.escalated.filter(e => e.reason !== 'escalate'), out.carriedTasks, out.carriedPhaseClose, out.minorsFiled], [[], [], [], []])
  }
})

test('note-receipt: a fix ruling on the file of a task that did not merge expires, and the ask keeps its ruling', async () => {
  // t1 is audit-blocked and its seat parks an ask. t2 merges, so the last read still comes.
  const [t1, t2] = STEER_ARGS().tasks, tasks = [t1, { ...t2, deps: [] }]
  for (const finalPhase of [true, false]) for (const findingClass of ['cosmetic', 'behavior']) {
    const base = steerImpl(), at = findingClass + ', final ' + finalPhase
    const { out, calls } = await runPhase(STEER_ARGS({ finalPhase, tasks }), (p, o) => /^audit:t1:/.test(o.label || '')
      ? { seat: o.label, lens: 'correctness', verdict: 'escalate', escalate_reason: 'the plan forbids it', confidence: 'high', findings: [STEER_ASK({ findingClass })] } : base(p, o), noteReads([rulingNote(1, 'fix')]))
    assert.deepEqual([out.landed, out.operatorNotes.length, receiptOf(out, 1).ending], [['t2'], 1, 'expired'], at)
    assert.match(receiptOf(out, 1).reason, /t1, which did not merge/, at)
    assert.deepEqual(out.handoff.asks.map(a => a.ruling), [{ note: 'n00000001', ruling: 'fix', text: 'keep the old name' }], at)
    assert.ok(!calls.some(c => c.prompt.includes('keep the old name')), at + ': no agent gets the row')
    assert.deepEqual([out.carriedTasks, out.carriedPhaseClose, out.minorsFiled], [[], [], []], at)
  }
})

test('note-receipt: a fix ruling that the sweep does not land expires and carries nothing', async () => {
  const asks = [STEER_ASK()], note = noteReads([rulingNote(1, 'fix')])
  const answer = (re, reply) => { const base = steerImpl({ asks }); return (p, o) => re.test(o.label || '') ? reply(o) : base(p, o) }
  const cases = {
    'a held phase': [answer(/^work:t2$/, () => ({ task_id: 't2', status: 'blocked', blocked_reason: 'no' })), 'held:escalation', /the sweep never dispatches/],
    'no polish worktree': [answer(/^polish-worktree:/, () => ({ ok: false, stderrTail: 'disk full' })), 'landed', /polish worktree provisioning returned no env-outcome ok/],
    'a blocked sweep': [answer(/^polish:/, () => ({ task_id: 'p', status: 'blocked', blocked_reason: 'the sweep is blocked' })), 'landed', /phase-close sweep DISCARDED \(.*the sweep is blocked/],
    'a rejected sweep': [answer(/^audit:p3-polish:/, o => ({ seat: o.label, lens: 'correctness', verdict: 'request_changes', confidence: 'high', findings: [{ severity: 'Major', title: 'worse', file: 'src/a.js', rationale: 'r', suggested_fix: 'f' }] })), 'landed', /phase-close sweep DISCARDED \(the panel did not re-approve/],
    'a sweep that does not merge': [answer(/^merge:p3-polish/, () => ({ mode: 'merge-task', status: 'conflict' })), 'landed', /phase-close sweep DISCARDED \(polish merge returned conflict/],
  }
  for (const finalPhase of [true, false]) for (const [name, [impl, decision, exit]] of Object.entries(cases)) {
    const { out, logs } = await runPhase(STEER_ARGS({ finalPhase }), impl, note)
    assert.ok(logs.some(l => exit.test(l)), name + ', final ' + finalPhase + ': the run takes this exit')
    assert.deepEqual([out.landDecision, out.operatorNotes.length, receiptOf(out, 1).ending], [decision, 1, 'expired'], name)
    assert.deepEqual([out.carriedTasks, out.carriedPhaseClose, out.minorsFiled], [[], [], []], name + ', final ' + finalPhase)
    assert.equal(out.asks.length, 1, name + ': the ask stays')
  }
  // The sweep misses the file, so the row goes to the terminal pass, and no terminal commit merges.
  const reject = o => ({ seat: o.label, lens: 'correctness', verdict: 'request_changes', confidence: 'high', findings: [{ severity: 'Major', title: 'worse', file: 'src/a.js', rationale: 'r', suggested_fix: 'f' }] })
  const terminalExits = {
    'no terminal commit': { worker: { task_id: 'p', status: 'blocked', blocked_reason: 'no' }, log: /no terminal commit/ },
    'a rejected terminal seat': { seat: reject, log: /terminal pass: .*REGRESSED/ },
    'a terminal commit that does not merge': { merge: { mode: 'merge-task', status: 'conflict' }, log: /the terminal commit 7e4a1a10 did not merge/ },
  }
  for (const finalPhase of [true, false]) for (const [name, exit] of Object.entries(terminalExits)) {
    const base = steerImpl({ asks })
    let polishSeats = 0
    const { out, calls, logs } = await runPhase(STEER_ARGS({ finalPhase }), (p, o) => {
      const l = o.label || '', done = { task_id: 'p', status: 'implemented', tests: {}, operator_notes: ['n00000001'] }
      if (/^polish:/.test(l)) return { ...done, head_sha: 'b01a5a00', ace_diff_files: ['src/other.js'] }
      if (/^terminal:/.test(l)) return exit.worker || { ...done, head_sha: '7e4a1a10', ace_diff_files: ['src/a.js'] }
      // The first polish seat judges the sweep, and the next one judges the terminal commit.
      if (/^audit:p3-polish:/.test(l) && ++polishSeats > 1 && exit.seat) return exit.seat(o)
      if (l === 'merge:p3-terminal' && exit.merge) return exit.merge
      return base(p, o)
    }, note)
    const at = name + ', final ' + finalPhase
    assert.ok(labelsOf(calls).includes('terminal:phase-3') && logs.some(l => exit.log.test(l)), at + ': the run takes this exit')
    assert.deepEqual([out.landDecision, out.operatorNotes.length, receiptOf(out, 1).ending], ['landed', 1, 'expired'], at)
    assert.deepEqual([out.carriedTasks, out.carriedPhaseClose, out.minorsFiled, out.asks.length], [[], [], [], 1], at)
  }
  // The sweep commit misses the file, so the row goes to the terminal pass, and that pass can miss it too.
  const other = { task_id: 'p', status: 'implemented', head_sha: 'b01a5a00', tests: {}, ace_diff_files: ['src/other.js', 'src/b.js'], operator_notes: ['n00000001', 'n00000002'] }
  const two = STEER_ASK({ title: 'second', file: 'src/b.js', ask: { question: 'Second question?', fork: [] } })
  for (const finalPhase of [true, false]) {
    const missed = await runPhase(STEER_ARGS({ finalPhase }), (() => { const base = steerImpl({ asks: [STEER_ASK(), two] })
      return (p, o) => /^(polish|terminal):/.test(o.label || '') ? other : base(p, o) })(), noteReads([rulingNote(1, 'fix'), rulingNote(2, 'fix', { ask: { task: 't1', question: 'Second question?' } })]))
    assert.ok(labelsOf(missed.calls).includes('merge:p3-terminal'), 'the terminal commit merges, so its merged arm judges the row')
    assert.deepEqual([receiptOf(missed.out, 2).ending, receiptOf(missed.out, 2).sha], ['applied', 'b01a5a00'])
    assert.deepEqual([receiptOf(missed.out, 1).ending, receiptOf(missed.out, 1).sha], ['expired', undefined], 'final ' + finalPhase)
    assert.deepEqual([missed.out.carriedPhaseClose, missed.out.minorsFiled, missed.out.carriedTasks], [[], [], []])
  }
})

test('note-receipt: a fix ruling is applied only when the report of the commit names its file and its note id', async () => {
  // The oracle is the fixture: `landed` says whether a merged commit reports src/a.js, the file of the ask,
  // together with the note id. Each reply lists the id unless its case says otherwise.
  const SWEEP = 'b01a5a00', TERMINAL = '7e4a1a10', A = ['src/a.js'], OTHER = ['src/other.js']
  const worker = (head_sha, over) => ({ task_id: 'p', status: 'implemented', head_sha, tests: {}, operator_notes: ['n00000001'], ...over })
  const cases = {
    'the sweep report names the file': [{ ace_diff_files: A }, {}, SWEEP],
    'the sweep report names the file among others': [{ ace_diff_files: ['./src/a.js', 'src/other.js'] }, {}, SWEEP],
    'files_changed alone names the file': [{ files_changed: A }, {}, SWEEP],
    'an empty ace_diff_files falls back to files_changed': [{ ace_diff_files: [], files_changed: A }, {}, SWEEP],
    'the sweep misses the file and the terminal commit names it': [{ ace_diff_files: OTHER }, { ace_diff_files: A }, TERMINAL],
    'the sweep has no report and the terminal commit names it': [{}, { files_changed: A }, TERMINAL],
    'both reports name only another file': [{ ace_diff_files: OTHER }, { ace_diff_files: OTHER }, null],
    'ace_diff_files names another file and files_changed names the file': [{ ace_diff_files: OTHER, files_changed: A }, { ace_diff_files: OTHER, files_changed: A }, null],
    'no report at all': [{}, {}, null],
    'two empty reports': [{ ace_diff_files: [], files_changed: [] }, { ace_diff_files: [], files_changed: [] }, null],
    // The commit changed the file for another row, so its worker left the note out of the list.
    'the sweep omits the note id and the terminal commit lists it': [{ ace_diff_files: A, operator_notes: [] }, { ace_diff_files: A }, TERMINAL],
    'both commits name the file and omit the note id': [{ ace_diff_files: A, operator_notes: [] }, { ace_diff_files: A, operator_notes: ['n00000002'] }, null],
    'no commit returns a list of note ids': [{ ace_diff_files: A, operator_notes: undefined }, { ace_diff_files: A, operator_notes: 'n00000001' }, null],
  }
  for (const finalPhase of [true, false]) for (const [name, [sweep, terminal, landed]] of Object.entries(cases)) {
    const base = steerImpl({ asks: [STEER_ASK()] })
    const { out, calls } = await runPhase(STEER_ARGS({ finalPhase }), (p, o) => /^polish:/.test(o.label || '') ? worker(SWEEP, sweep) : /^terminal:/.test(o.label || '') ? worker(TERMINAL, terminal) : base(p, o), noteReads([rulingNote(1, 'fix')]))
    const at = name + ', final ' + finalPhase, labels = labelsOf(calls)
    assert.deepEqual([out.landDecision, out.operatorNotes.length, receiptOf(out, 1).ending, receiptOf(out, 1).sha], ['landed', 1, landed ? 'applied' : 'expired', landed || undefined], at)
    assert.equal(labels.includes('merge:p3-terminal'), landed !== SWEEP, at + ': the terminal pass runs only for a row that the sweep did not prove')
    if (landed) assert.equal(receiptOf(out, 1).reason, landed === SWEEP ? 'the phase-close sweep merged it' : 'the terminal pass merged it', at)
    if (!landed) assert.match(receiptOf(out, 1).reason, /no report of the terminal commit shows a change to src\/a\.js/, at)
    if (landed !== SWEEP) assert.ok(calls.find(c => c.opts.label === 'terminal:phase-3').prompt.includes('Operator-Note: n00000001'), at + ': the terminal commit names the note')
    assert.deepEqual([out.carriedTasks, out.carriedPhaseClose, out.minorsFiled, out.asks.length], [[], [], [], 1], at)
  }
  // An ask with no file: no report can name it, so the note expires at the sweep and no terminal pass runs.
  for (const finalPhase of [true, false]) {
    const base = steerImpl({ asks: [STEER_ASK({ file: undefined, line: undefined })] })
    const { out, calls } = await runPhase(STEER_ARGS({ finalPhase }), (p, o) => /^polish:/.test(o.label || '') ? worker(SWEEP, { ace_diff_files: A }) : base(p, o), noteReads([rulingNote(1, 'fix')]))
    assert.ok(labelsOf(calls).includes('merge:p3-polish') && !labelsOf(calls).includes('terminal:phase-3'), 'the sweep merges, and no terminal pass runs')
    assert.deepEqual([receiptOf(out, 1).ending, receiptOf(out, 1).sha, /names no file/.test(receiptOf(out, 1).reason)], ['expired', undefined, true], 'final ' + finalPhase)
    assert.deepEqual([out.carriedTasks, out.carriedPhaseClose, out.minorsFiled, out.notes.filter(n => n.noteId)], [[], [], [], []])
  }
  // Control: a row that is not the row of a note keeps the old rule, so no report records it as fixed.
  const absorb = { severity: 'Minor', title: 'a plain absorb', file: 'src/z.js', line: 1, disposition: 'absorb', findingClass: 'cosmetic', rationale: 'r', suggested_fix: 'f' }
  const plain = await runPhase(STEER_ARGS(), steerImpl({ asks: [absorb] }))
  assert.ok(labelsOf(plain.calls).includes('merge:p3-polish') && !labelsOf(plain.calls).includes('terminal:phase-3'), 'a finding with no report is not sent to the terminal pass')
  assert.deepEqual([plain.out.carriedPhaseClose, plain.out.minorsFiled], [[], []])
})

test('note-receipt: a roster that approves a tip with the change already in it applies the note there', async () => {
  const TIP = 'c'.repeat(40), base = steerImpl()
  const { out, calls } = await runPhase(SOLO_STEER(), (p, o) => /^late-fix:/.test(o.label) ? { task_id: 't1', status: 'blocked', blocked_reason: 'ALREADY-FIXED: the name is trimmed', head_sha: TIP } : base(p, o),
    { ...noteReads([noteRow(1, { task: 't1' })]), 'diff-probe': { diff_files: [] } })
  assert.ok(!labelsOf(calls).some(l => l.startsWith('merge:p3-latefix')))
  assert.deepEqual([receiptOf(out, 1).ending, receiptOf(out, 1).sha], ['applied', TIP])
})

test('note-receipt: every return carries one receipt per note, with endings that steer.mjs knows', async () => {
  // A stop of a started task and an End-state note with no text are refused, an unknown task is refused, and the same row at two reads is one note.
  const rows = [noteRow(1, { kind: 'stop', task: 't1', endStates: [] }), noteRow(2, { kind: 'end-state', ordinal: 1 }), noteRow(3, { task: 't9', file: 'src/a.js' }), noteRow(4, { task: 't2', text: ' ' }), noteRow(5, { kind: 'x' }), noteRow(6, {}), noteRow(7, { task: 't2' }), noteRow(7, { task: 't2' })]
  const receipts = steer.signRow({ kind: 'receipt', note: 'n00000007', launch: NOTE_LAUNCH, ending: 'applied' }, NOTE_KEY)
  const { out } = await runPhase(STEER_ARGS(), steerImpl(), noteReads([...rows, receipts], [noteRow(8, { task: 't2' })]))
  assert.deepEqual(out.operatorNotes.map(r => [r.id.slice(-1), r.ending]), [['1', 'refused'], ['2', 'refused'], ['3', 'refused'], ['4', 'refused'], ['5', 'refused'], ['6', 'refused'], ['7', 'applied'], ['8', 'applied']])
  assert.match(receiptOf(out, 3).reason, /no task t9/)
  assert.match(receiptOf(out, 4).reason, /has no text/)
  for (const r of out.operatorNotes) assert.ok(steer.RECEIPT_ENDINGS.includes(r.ending) && r.reason, JSON.stringify(r))
  assert.deepEqual(out.handoff.operatorNotes, out.operatorNotes)
  // The engine dies after the read: its other return carries the receipts too, and no note is lost.
  const base = steerImpl()
  const dead = await runPhase(STEER_ARGS(), (p, o) => { if (o.label === 'work:t2') throw new Error('x'); if (/^evidence:/.test(o.label)) throw new Error('boom'); return base(p, o) }, noteReads([noteRow(1, { task: 't2' })]))
  assert.equal(dead.out.landDecision, 'held:workflow-error')
  assert.deepEqual(dead.out.operatorNotes.map(r => [r.id, r.ending]), [['n00000001', 'expired']])
  assert.ok(KNOWN_LAND_DECISIONS.includes(dead.out.landDecision))
})

test('note-receipt: the engine and the documents use the lists that steer.mjs exports', () => {
  const list = re => [...(src.match(re) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(m => m[1])
  assert.deepEqual(list(/^const NOTE_RULINGS = \[([^\]]*)\]/m), steer.RULINGS)
  assert.ok(src.includes(steer.NOTE_TRAILER + ': '), 'the trailer key is the one that steer.mjs searches')
  const row = schemasMd.match(/^- \*\*`operatorNotes`\*\*[^\n]*/m)[0]
  assert.deepEqual([...row.match(/`ending` is ([^.]*)\./)[1].matchAll(/`([^`]+)`/g)].map(m => m[1]), steer.RECEIPT_ENDINGS)
  const asks = schemasMd.match(/`ruling` is `\{ note, ruling, text \}`[^\n]*?one of ([^.]*)\./)[1]
  assert.deepEqual([...asks.matchAll(/`([^`]+)`/g)].map(m => m[1]), steer.RULINGS)
  // The two rounds live in the engine alone: a document names the constant.
  assert.match(src, /^const NOTE_FIX_ROUNDS = 2$/m)
  for (const f of ['../references/late-fix-pass.md', '../../../docs/adr/0058-late-defects-are-fixed-in-the-run.md']) {
    const md = readFileSync(new URL(f, import.meta.url), 'utf8')
    assert.ok(md.includes('NOTE_FIX_ROUNDS') && !/NOTE_FIX_ROUNDS[^.\n]*\b(2|two)\b/.test(md), f)
  }
})
