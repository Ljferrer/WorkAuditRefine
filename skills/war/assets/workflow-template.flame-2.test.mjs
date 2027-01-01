// Hot spots: the severity from the expected gain, the round limit and the proof of a gain
// Part of the workflow-template test split: shared definitions live in workflow-template.test-harness.mjs.
// Read that file's header before adding a test here.
// Plan 2026-12-30-steer-a-running-phase, Task 5.1 (D7, D8, D19, D20, PIN-7, PIN-8). The End-state checks
// grep the name prefixes `flame-severity: ` and `flame-gain: `. Keep each test flat, and put no number
// sign in a name.
import { test } from 'node:test'
import {
  assert, src, readFileSync, join, here, auditorMd, schemasMd, runPhase, PROVISION_ARGS, buildSeqImpl, withReply, labelsOf, approveWith,
  LATE_TASK, LATE_FIX_ARGS, lateFixImpl, FLAME_ROSTER, flameImpl, sweepBase, terminalImpl, SWEEP_ARGS, hotSpot, HOT_ARGS,
  SOLO_STEER, steerImpl, rulingNote, noteReads, receiptOf,
} from './workflow-template.test-harness.mjs'

const constant = name => Number((src.match(new RegExp('^const ' + name + ' = (\\d+)$', 'm')) || [])[1])
const MAJOR = constant('HOTSPOT_MAJOR_GAIN'), MINOR = constant('HOTSPOT_MINOR_GAIN'), ROUNDS = constant('HOTSPOT_FIX_ROUNDS')
// One verdict of the performance auditor. It blocks when it holds a Critical or a Major, as a seat does.
const perf = (...findings) => ({ seat: 'performance', lens: 'performance', confidence: 'high', findings,
  verdict: findings.some(f => ['Critical', 'Major'].includes(f.severity)) ? 'request_changes' : 'approve' })
// The phase with one task, whose only seat is the performance auditor. `rounds` are its verdicts in order,
// and the last one answers each later audit.
const play = (rounds, { args = {}, replies = {}, seats = {}, base = flameImpl() } = {}) => {
  const seq = [...rounds]
  const impl = (p, o) => /^audit:t1:performance/.test(o.label || '') ? structuredClone(seq.length > 1 ? seq.shift() : seq[0]) : base(p, o)
  return runPhase(HOT_ARGS(args), buildSeqImpl(replies, impl), {}, src)
}
const fixesOf = calls => labelsOf(calls).filter(l => l.startsWith('fix:'))
const filedOf = out => out.minorsFiled.filter(f => f.hotspot)
const ASK = { question: 'May the fix add a cache?', fork: ['add it', 'leave the code'] }
const landed = (out, msg) => { assert.deepEqual(out.landed, ['t1'], (msg || '') + ' ' + JSON.stringify(out.escalated)); assert.deepEqual(out.escalated, [], msg) }
const gains = (...rows) => ({ task_id: 't1', status: 'implemented', head_sha: 'beef'.repeat(10), gains: rows })
const PROOF = { frame: 'parse (src/a.js:10)', before_ms: 100, after_ms: 60, spread_ms: 5 }
// How often the engine logs that a fix worker gave no usable numbers for the hot spot of PROOF.
const unproved = logs => logs.filter(l => l.includes('no usable numbers for hot spot "parse (src/a.js:10)"')).length

test('flame-severity: the engine sets the severity from the gain and not from the word of the seat', async () => {
  assert.ok(MAJOR > MINOR && MINOR > 0 && ROUNDS > 0, 'presence guard')
  assert.deepEqual([MAJOR, MINOR, ROUNDS], [25, 10, 2], 'PIN-7 and PIN-8')
  for (const word of ['Critical', 'Major', 'Minor', 'Nit']) {
    const big = await play([perf(hotSpot({ severity: word }, { gain: MAJOR, share: 90 })), perf()])
    landed(big.out, word)
    assert.deepEqual(fixesOf(big.calls), ['fix:t1:r1'], word + ': a Major requests a fix')
    assert.match(big.calls.find(c => c.opts.label === 'fix:t1:r1').prompt, /1\. \[Major\] parse reads the file twice/)
    for (const gain of [MAJOR - 0.1, MINOR]) {
      const { out, calls } = await play([perf(hotSpot({ severity: word }, { gain, share: 90 }))], { args: { run: { ace: false } } })
      landed(out, word + ' ' + gain)
      assert.deepEqual(fixesOf(calls), [], word + ' ' + gain + ': a Minor requests no fix round')
      assert.match(calls.find(c => /^polish:/.test(c.opts.label)).prompt, /1\. \[Minor\] parse reads the file twice/, word + ' ' + gain + ': the sweep takes it as an absorb')
    }
    const small = await play([perf(hotSpot({ severity: word }, { gain: MINOR - 0.1, share: 90 }))])
    landed(small.out, word)
    assert.deepEqual(fixesOf(small.calls), [])
    assert.deepEqual([...small.out.minorsFiled, ...small.out.notes, ...small.out.asks], [], word + ': less is no finding')
    assert.ok(small.logs.some(l => l.includes('"parse (src/a.js:10)"') && l.includes('is no finding')), 'the log names it')
  }
})

test('flame-severity: the gain is never more than the share, and a hot spot with no fix is no finding', async () => {
  const capped = await play([perf(hotSpot({}, { gain: 90, share: MINOR - 1 }))])
  landed(capped.out)
  assert.deepEqual(fixesOf(capped.calls), [])
  for (const fix of [undefined, ' ', 'None needed.']) {
    const { out, calls } = await play([perf(hotSpot({ suggested_fix: fix }))])
    landed(out, String(fix))
    assert.deepEqual(fixesOf(calls), [], String(fix))
    assert.deepEqual([...out.minorsFiled, ...out.asks], [])
  }
})

test('flame-severity: a fix that adds a cache, state or a new order is a question at each severity and blocks nothing', async () => {
  for (const gain of [MAJOR, MINOR]) {
    for (const how of [{ disposition: 'ask', ask: ASK }, { disposition: 'follow-up', barrier: 'barrier:trade-off', ask: ASK }]) {
      const { out, calls } = await play([perf(hotSpot(how, { gain }))])
      landed(out, JSON.stringify(how))
      assert.deepEqual(fixesOf(calls), [], 'it gets no fix round')
      assert.deepEqual(out.asks.map(a => [a.task, a.question, a.finding.severity]), [['t1', ASK.question, gain === MAJOR ? 'Major' : 'Minor']])
      assert.deepEqual(filedOf(out), [])
    }
    const small = await play([perf(hotSpot({ disposition: 'ask', ask: ASK }, { gain: MINOR - 1 }))])
    assert.deepEqual(small.out.asks, [], 'a question on a gain below the limit is no finding either')
  }
})

test('flame-severity: an unattended run clears the question and routes by severity', async () => {
  const how = { disposition: 'ask', ask: ASK }
  const big = await play([perf(hotSpot(how)), perf()], { args: { run: { afk: true } } })
  landed(big.out)
  assert.deepEqual(fixesOf(big.calls), ['fix:t1:r1'])
  assert.deepEqual(big.out.asks, [])
  const small = await play([perf(hotSpot(how, { gain: MINOR }))], { args: { run: { afk: true, ace: false } } })
  landed(small.out)
  assert.deepEqual(small.out.asks, [])
  assert.ok(labelsOf(small.calls).some(l => l.startsWith('polish:')), 'the sweep takes it')
})

test('flame-severity: a question is parked also when its seat shares the panel with a blocker, and no later round removes it', async () => {
  const bug = { severity: 'Major', title: 'the loop leaks', file: 'src/a.js', line: 40, rationale: 'r', suggested_fix: 'close it' }
  const { out, calls } = await play([perf(hotSpot({ disposition: 'ask', ask: ASK }), bug), perf()])
  landed(out)
  assert.deepEqual(out.asks.map(a => a.question), [ASK.question])
  const fix = calls.find(c => c.opts.label === 'fix:t1:r1').prompt
  assert.ok(fix.includes('the loop leaks') && !fix.includes('parse reads the file twice'), 'the fix worker gets the blocker only')
  // A repeat with new words stays the one parked question, and a repeat as an absorb stays a question.
  const again = await play([perf(hotSpot({ disposition: 'ask', ask: ASK }), bug), perf(hotSpot({ title: 'reworded' }), { ...bug, title: 'another bug' }), perf(hotSpot({ disposition: 'ask', ask: { ...ASK, question: 'other words?' } }))])
  landed(again.out)
  assert.deepEqual(again.out.asks.map(a => a.question), [ASK.question])
  assert.deepEqual(fixesOf(again.calls), ['fix:t1:r1', 'fix:t1:r2'])
  assert.doesNotMatch(again.calls.find(c => c.opts.label === 'fix:t1:r2').prompt, /HOT SPOT/, 'the repeated question gets no fix')
})

test('flame-severity: only the first audit round takes a new hot spot, and a repeated one is known by its frame', async () => {
  const other = hotSpot({ title: 'a second place', line: 90 }, { frame: 'write (src/a.js:90)' })
  const late = await play([perf(hotSpot()), perf(other)])
  landed(late.out)
  assert.deepEqual(fixesOf(late.calls), ['fix:t1:r1'], 'the new one of round two requests no fix')
  assert.deepEqual(filedOf(late.out), [])
  assert.ok(late.logs.some(l => l.includes('"write (src/a.js:90)"') && l.includes('first audit round')), 'the log names it')
  // The same title on another frame is a new one, so it is no repeat.
  const twin = await play([perf(hotSpot()), perf(hotSpot({}, { frame: 'write (src/a.js:90)' }))])
  assert.deepEqual(fixesOf(twin.calls), ['fix:t1:r1'])
  assert.deepEqual(filedOf(twin.out), [])
  // The same frame under another title stays open and keeps its first title.
  const same = await play([perf(hotSpot()), perf(hotSpot({ title: 'other words', line: 77 })), perf()])
  landed(same.out)
  assert.deepEqual(fixesOf(same.calls), ['fix:t1:r1', 'fix:t1:r2'])
  assert.match(same.calls.find(c => c.opts.label === 'fix:t1:r2').prompt, /\[Major\] parse reads the file twice \(src\/a\.js:10\)/)
})

test('flame-severity: after its last fix round an unchanged hot spot is filed and the task merges', async () => {
  const { out, calls } = await play([perf(hotSpot())])
  landed(out)
  assert.deepEqual(fixesOf(calls), Array.from({ length: ROUNDS }, (_, i) => 'fix:t1:r' + (i + 1)), 'an unchanged hot spot ends no task before the limit')
  assert.deepEqual(filedOf(out).map(f => [f.task, f.severity, f.title]), [['t1', 'Major', 'parse reads the file twice']])
  assert.match(filedOf(out)[0].demoteReason, /^demote:hotspot-limit — /)
  // Two performance seats that raise one frame file one follow-up.
  const pair = await play([perf(hotSpot())], { args: { tasks: [LATE_TASK({ roster: [{ lens: 'performance', model: 'sonnet' }, { lens: 'performance', model: 'opus' }], worktree: '/wt/t1' })] } })
  landed(pair.out)
  assert.equal(filedOf(pair.out).length, 1)
  assert.equal(fixesOf(pair.calls).length, ROUNDS)
})

test('flame-severity: two unchanged Major hot spots with one title and two frames are filed one by one', async () => {
  const frames = ['parse (src/a.js:10)', 'write (src/a.js:90)']
  for (const line of [10, 90]) {
    const { out, calls } = await play([perf(hotSpot(), hotSpot({ line }, { frame: frames[1] }))])
    landed(out, String(line))
    assert.equal(fixesOf(calls).length, ROUNDS, String(line))
    assert.deepEqual(filedOf(out).map(f => [f.hotspot.frame, f.title, (f.merged || []).length]), frames.map(frame => [frame, 'parse reads the file twice', 0]), String(line))
  }
})

test('flame-severity: a fix worker that returns blocked, or a spent round limit, files the hot spot and holds nothing', async () => {
  const blocked = { task_id: 't1', status: 'blocked', blocked_reason: 'the rewrite needs a cache' }
  const stuck = await play([perf(hotSpot())], { replies: { 'fix:t1:r1': [blocked] } })
  landed(stuck.out)
  assert.deepEqual(fixesOf(stuck.calls), ['fix:t1:r1'])
  assert.match(filedOf(stuck.out)[0].demoteReason, /^demote:hotspot-limit — .*the rewrite needs a cache/)
  const one = await play([perf(hotSpot())], { args: { run: { roundLimit: 1 } } })
  landed(one.out)
  assert.deepEqual(fixesOf(one.calls), ['fix:t1:r1'])
  assert.match(filedOf(one.out)[0].demoteReason, /^demote:hotspot-limit — .*the round limit of the task \(1\) is spent/)
})

test('flame-severity: a spent round limit files the Major hot spot and not the Minor one beside it', async () => {
  const { out } = await play([perf(hotSpot(), hotSpot({ title: 'small', line: 40 }, { frame: 'write (src/a.js:40)', gain: MINOR }))], { args: { run: { roundLimit: 1 } } })
  landed(out)
  assert.deepEqual(filedOf(out).filter(f => f.demoteReason.includes('the round limit')).map(f => f.hotspot.frame), ['parse (src/a.js:10)'])
})

test('flame-severity: a hot spot that comes back only in the rebuttal of the last round is filed', async () => {
  const bug = { severity: 'Major', title: 'the loop leaks', file: 'src/a.js', line: 40, rationale: 'r', suggested_fix: 'close it' }
  const red = { ...approveWith('audit:t1:correctness', [bug]), verdict: 'request_changes' }
  // The verdicts of the performance seat: the first panel and its rebuttal, then the last panel and its rebuttal.
  const { out, calls } = await play([perf(hotSpot()), perf(hotSpot()), perf(), perf(hotSpot())], {
    args: { tasks: [LATE_TASK({ roster: FLAME_ROSTER, worktree: '/wt/t1' })], run: { roundLimit: 1 } },
    replies: { 'audit:t1:correctness': [approveWith('audit:t1:correctness', []), red] } })
  landed(out)
  assert.equal(labelsOf(calls).filter(l => l === 'audit:t1:performance:rebut').length, 2, 'presence guard: each panel splits')
  assert.deepEqual(fixesOf(calls), ['fix:t1:r1'])
  assert.equal(filedOf(out).length, 1)
  assert.match(filedOf(out)[0].demoteReason, /^demote:hotspot-limit — .*the round limit of the task \(1\) is spent/)
})

test('flame-severity: another blocker beside a hot spot keeps its rules', async () => {
  const bug = (title = 'the loop leaks') => ({ severity: 'Major', title, file: 'src/a.js', line: 40, rationale: 'r', suggested_fix: 'close it' })
  // The blocked worker ends the hot spot. The other blocker still gets its fix.
  const mixed = await play([perf(hotSpot(), bug()), perf(hotSpot(), bug()), perf()], { replies: { 'fix:t1:r1': [{ task_id: 't1', status: 'blocked', blocked_reason: 'x' }] } })
  landed(mixed.out)
  assert.deepEqual(fixesOf(mixed.calls), ['fix:t1:r1', 'fix:t1:r2'])
  const second = mixed.calls.find(c => c.opts.label === 'fix:t1:r2').prompt
  assert.match(second, /\n1\. \[Major\] the loop leaks/)
  assert.doesNotMatch(second, /\n2\. \[|HOT SPOT/)
  // A blocker that a fix round left unchanged still holds the task, and the reason does not name the hot spot.
  const held = await play([perf(hotSpot(), bug())])
  assert.deepEqual(held.out.landed, [])
  assert.match(held.out.escalated[0].blocked, /survived a fix round unchanged \(PIN-29\): \[Major\] the loop leaks \(src\/a\.js\)$/)
  // With no hot spot a blocked worker holds the task, as before.
  const plain = await play([perf(bug())], { replies: { 'fix:t1:r1': [{ task_id: 't1', status: 'blocked', blocked_reason: 'x' }] } })
  assert.deepEqual(plain.out.landed, [])
})

test('flame-severity: a seat that escalates keeps that verdict when the engine judges its hot spot', async () => {
  const why = 'the plan names no cache owner'
  // The rows in order: a Minor that stays a finding, a Major that stays a blocker, a gain below the limit that is dropped.
  for (const gain of [MINOR, MAJOR, MINOR - 1]) {
    const { out, calls } = await play([{ ...perf(hotSpot({}, { gain })), verdict: 'escalate', escalate_reason: why }], { args: { run: { ace: false } } })
    assert.deepEqual(out.landed, [], gain + ': the task does not merge')
    assert.deepEqual(out.escalated.map(e => [e.task, e.reason, e.escalate_reason]), [['t1', 'escalate', 'performance: ' + why]], String(gain))
    assert.deepEqual(fixesOf(calls), [], gain + ': an escalation gets no fix round')
    assert.deepEqual(filedOf(out).filter(f => /^demote:hotspot-limit/.test(f.demoteReason)), [], gain + ': the escalation ends the task, not the hot spot limit')
  }
})

test('flame-severity: a slowdown that the task adds, and a hot spot field of another lens, keep the rules of today', async () => {
  const { hotspot, ...slow } = hotSpot({ severity: 'Major' })
  const added = await play([perf(slow)])
  assert.deepEqual(added.out.landed, [], 'an unchanged slowdown still holds')
  for (const bad of [{ frame: ' ', share: 50, ms: 1, gain: 40 }, { frame: 'f', share: 50, ms: 1 }, { frame: 'f', share: '50', ms: 1, gain: 40 }, { frame: 'f', share: 50, ms: 1, gain: -1 }]) {
    assert.deepEqual((await play([perf({ ...slow, hotspot: bad })])).out.landed, [], JSON.stringify(bad))
  }
  const base = flameImpl(), critical = { seat: 'correctness', lens: 'performance', confidence: 'high', verdict: 'request_changes', findings: [hotSpot({ severity: 'Critical' }, { gain: 1 })] }
  const { out } = await runPhase(HOT_ARGS({ tasks: [LATE_TASK({ roster: FLAME_ROSTER, worktree: '/wt/t1' })] }), (p, o) => /^audit:t1:correctness/.test(o.label || '') ? structuredClone(critical) : base(p, o))
  assert.deepEqual(out.landed, [], 'the lens of the roster counts, and not the word of the seat')
})

test('flame-severity: a re-audit after a floor fix files a repeated hot spot and the task still merges', async () => {
  const merges = [{ mode: 'merge-task', status: 'no-test' }]
  const { out, calls } = await play([perf(hotSpot()), perf(), perf(hotSpot())], { replies: { 'merge:t1': merges } })
  landed(out)
  assert.ok(labelsOf(calls).some(l => l.startsWith('add-test:')), 'presence guard')
  assert.deepEqual(filedOf(out).map(f => f.severity), ['Major'])
})

test('flame-severity: the audit of a late fix files a repeated hot spot under its origin task', async () => {
  // The task panel raises the hot spot and then no longer sees it. The panel of the late fix raises it again.
  const base = lateFixImpl(), seq = [perf(hotSpot()), perf()]
  const lateAudits = []
  const impl = (p, o) => {
    const label = o.label || ''
    if (/^audit:t1:performance/.test(label)) return structuredClone(seq.length > 1 ? seq.shift() : seq[0])
    if (/^audit:p3-latefix-1:performance/.test(label)) { lateAudits.push(label); return perf(hotSpot()) }
    return base(p, o)
  }
  const { out, logs } = await runPhase(LATE_FIX_ARGS({ tasks: [LATE_TASK({ roster: [{ lens: 'performance' }], worktree: '/wt/t1' })] }), impl, {}, src)
  assert.ok(lateAudits.length > 0, 'presence guard: the performance seat audits the late fix')
  const rows = filedOf(out).filter(f => f.task === 't1')
  assert.deepEqual(rows.map(f => [f.severity, f.hotspot.frame]), [['Major', 'parse (src/a.js:10)']], 'the late fix reads the record of t1: ' + JSON.stringify(logs.filter(l => /hot spot/.test(l))))
  assert.match(rows[0].demoteReason, /^demote:hotspot-limit — .*after the audit loop/)
  assert.deepEqual(filedOf(out).filter(f => f.task !== 't1'), [], 'no row names the late-fix task')
})

test('flame-severity: the audit of a late fix that repeats an asked hot spot parks no second question', async () => {
  // The task panel asks about the hot spot and then no longer sees it. The panel of the late fix raises
  // the same frame again: as a plain hot spot, and as a question in other words.
  for (const again of [hotSpot(), hotSpot({ disposition: 'ask', ask: { ...ASK, question: 'other words?' } })]) {
    const base = lateFixImpl(), seq = [perf(hotSpot({ disposition: 'ask', ask: ASK })), perf()]
    const lateAudits = []
    const impl = (p, o) => {
      const label = o.label || ''
      if (/^audit:t1:performance/.test(label)) return structuredClone(seq.length > 1 ? seq.shift() : seq[0])
      if (/^audit:p3-latefix-1:performance/.test(label)) { lateAudits.push(label); return perf(structuredClone(again)) }
      return base(p, o)
    }
    const { out, logs } = await runPhase(LATE_FIX_ARGS({ tasks: [LATE_TASK({ roster: [{ lens: 'performance' }], worktree: '/wt/t1' })] }), impl, {}, src)
    const how = JSON.stringify(again.disposition)
    assert.ok(lateAudits.length > 0, 'presence guard: the performance seat audits the late fix, ' + how)
    assert.ok(logs.some(l => l.includes('ask collision merged as corroboration')), 'the repeat reaches the parked record, ' + how)
    assert.deepEqual(out.asks.map(a => [a.task, a.question]), [['t1', ASK.question]], 'the question stays under t1, ' + how)
    assert.deepEqual(filedOf(out), [], 'an asked hot spot is not filed, ' + how)
  }
})

test('flame-severity: only flame-graph.md states the numbers, and they equal the constants', () => {
  const ref = readFileSync(join(here, '../references/flame-graph.md'), 'utf8')
  for (const [name, text] of [['HOTSPOT_MAJOR_GAIN', `\`HOTSPOT_MAJOR_GAIN\` (${MAJOR} %)`], ['HOTSPOT_MINOR_GAIN', `\`HOTSPOT_MINOR_GAIN\` (${MINOR} %)`], ['HOTSPOT_FIX_ROUNDS', `\`HOTSPOT_FIX_ROUNDS\` (${ROUNDS})`]]) {
    assert.equal(ref.split('`' + name + '` (').length, 2, name + ' has its number once')
    assert.ok(ref.includes(text), text)
  }
  const card = auditorMd.split('\n').find(l => l.startsWith('- **performance**'))
  const root = join(here, '../../..'), read = p => readFileSync(join(root, p), 'utf8')
  const glossary = read('GLOSSARY.md').match(/^\*\*Hot spot\*\*:\n[\s\S]*?(?=\n\n\*\*|\n\n###)/m)
  assert.ok(glossary, 'the glossary has the term')
  const adr13 = read('docs/adr/0013-commanders-intent-and-disposition-routing.md').match(/### The hot spot route\n[\s\S]*?(?=\n###? )/)
  assert.ok(adr13, 'ADR 0013 has the route')
  for (const [where, text] of [['the card', card], ['GLOSSARY.md', glossary[0]], ['ADR 0013', adr13[0]], ['schemas.md', schemasMd.split('\n').filter(l => /hotspot|gains\?/.test(l)).join('\n')]]) {
    assert.match(text, /hot ?spot/i, where)
    assert.doesNotMatch(text, new RegExp(`\\b(${MAJOR}|${MINOR}) ?(%|percent)`), where + ' names the constants and no number')
    assert.doesNotMatch(text, /\b(\d+|one|two|three|four)\s+fix\s+rounds?\b/i, where + ' names the constant and no number of rounds')
  }
  for (const name of ['HOTSPOT_MAJOR_GAIN', 'HOTSPOT_MINOR_GAIN', 'HOTSPOT_FIX_ROUNDS']) assert.ok(adr13[0].includes(name), 'ADR 0013 names ' + name)
  // The log line of the ADR names the rule too, so only the text before the log counts.
  const parts = read('docs/adr/0049-pin-transfer-and-proportional-re-audit.md').split('\n## Decision log')
  assert.equal(parts.length, 2, 'ADR 0049 has one log')
  assert.match(parts[0],/performance fix[^.]*full panel|full panel[^.]*performance fix/i, 'ADR 0049 has the full panel on a performance fix')
})

test('flame-severity: the prompt of the performance auditor has the hot spot rules, and no other prompt has them', async () => {
  const { calls } = await play([perf()], { args: { tasks: [LATE_TASK({ roster: FLAME_ROSTER, worktree: '/wt/t1' })] } })
  assert.deepEqual(labelsOf(calls.filter(c => /hotspot|HOT SPOT/.test(c.prompt))), ['audit:t1:performance'])
  const seat = calls.find(c => c.opts.label === 'audit:t1:performance')
  for (const re of [/\{ frame, share, ms, gain \}/, /`ask` at each severity/, /The engine sets the severity/, /same `frame`/, /never escalate/i,
    /if the fix adds a cache, new state or a new order/, /A slowdown that the task adds is a normal finding with no/]) assert.match(seat.prompt, re)
  assert.deepEqual(Object.keys(seat.opts.schema.properties.findings.items.properties.hotspot.properties), ['frame', 'share', 'ms', 'gain'])
})

test('flame-gain: the fix worker of a hot spot measures first, and another fix worker gets no such rule', async () => {
  const { calls } = await play([perf(hotSpot()), perf()])
  const fix = calls.find(c => c.opts.label === 'fix:t1:r1')
  const clause = fix.prompt.split('\nHOT SPOT')[1].split('\n')[0]
  for (const re of [/interleaved/, /before you commit/i, /larger than the spread/, /its own commit/, /numbers in (its|the commit) body/, /drop only that change/, /`gains`/, /\{ frame, before_ms, after_ms, spread_ms \}/]) assert.match(clause, re)
  assert.ok(clause.includes('"parse (src/a.js:10)"'), 'the clause names the frame')
  assert.ok(fix.opts.schema.properties.gains, 'the result schema has the field')
  assert.ok(!fix.opts.schema.required.includes('gains'), 'the field is optional')
  const { hotspot, ...slow } = hotSpot({ severity: 'Major' })
  const plain = await play([perf(slow), perf()])
  assert.doesNotMatch(plain.calls.find(c => c.opts.label === 'fix:t1:r1').prompt, /HOT SPOT|gains/)
})

test('flame-gain: without a gain the engine records a note and the hot spot gets no second round', async () => {
  for (const after of [95, 100, 120]) {   // 95: the gain equals the spread of the runs
    const { out, calls } = await play([perf(hotSpot())], { replies: { 'fix:t1:r1': [gains({ ...PROOF, after_ms: after })] } })
    landed(out, String(after))
    assert.deepEqual(fixesOf(calls), ['fix:t1:r1'])
    assert.deepEqual(filedOf(out), [])
    const note = out.notes.find(n => n.hotspot)
    assert.ok(note && note.rationale.includes('100 ms') && note.rationale.includes(after + ' ms') && note.rationale.includes('5 ms'), JSON.stringify(out.notes))
  }
  // Two performance seats that raise one frame get one note.
  const pair = await play([perf(hotSpot())], { args: { tasks: [LATE_TASK({ roster: [{ lens: 'performance', model: 'sonnet' }, { lens: 'performance', model: 'opus' }], worktree: '/wt/t1' })] },
    replies: { 'fix:t1:r1': [gains({ ...PROOF, after_ms: 100 })] } })
  landed(pair.out)
  assert.equal(pair.calls.find(c => c.opts.label === 'fix:t1:r1').prompt.split('] parse reads the file twice').length, 3, 'presence guard: both seats raise it')
  assert.equal(pair.out.notes.filter(n => n.hotspot).length, 1)
})

test('flame-gain: a hot spot question that the operator rules fix ends its note as expired when the fix has no gain', async () => {
  const run = after_ms => runPhase(SOLO_STEER({ tasks: [LATE_TASK({ roster: [{ lens: 'performance' }], worktree: '/wt/t1' })] }),
    withReply(steerImpl({ asks: [hotSpot({ disposition: 'ask', ask: ASK })] }), /^polish:/, { gains: [{ ...PROOF, after_ms }], ace_diff_files: ['src/a.js'], operator_notes: ['n00000001'] }),
    noteReads([rulingNote(1, 'fix', { ask: { task: 't1', question: ASK.question } })]))
  const { out, calls } = await run(99)
  landed(out)
  assert.match(calls.find(c => /^polish:/.test(c.opts.label || '')).prompt, /HOT SPOT/, 'presence guard: the sweep gets the ruled hot spot')
  assert.equal(receiptOf(out, 1).ending, 'expired')
  assert.match(receiptOf(out, 1).reason, /the fix gave no gain: 100 ms before, 99 ms after/)
  assert.deepEqual(out.notes.filter(n => n.hotspot), [], 'the receipt alone reports it')
  assert.equal(receiptOf((await run(60)).out, 1).ending, 'applied', 'control: a gain')
})

test('flame-gain: a gain keeps the hot spot open until the panel no longer sees it', async () => {
  const closed = await play([perf(hotSpot()), perf()], { replies: { 'fix:t1:r1': [gains({ ...PROOF, after_ms: 94.9 })] } })
  landed(closed.out)
  assert.deepEqual([...filedOf(closed.out), ...closed.out.notes], [])
  // A repeat after a real gain gets the second round. Numbers that are missing or broken prove nothing.
  // Each negative or endless row would read as "no gain" by the numbers alone, so only the bounds of gainRowOf keep it open.
  for (const row of [[PROOF], [], [{ ...PROOF, spread_ms: undefined }], [{ ...PROOF, frame: 'other', after_ms: 120 }], [{ ...PROOF, before_ms: '100', after_ms: 120 }],
    [{ ...PROOF, before_ms: -1 }], [{ ...PROOF, before_ms: 0, after_ms: -1 }], [{ ...PROOF, after_ms: 120, spread_ms: -1 }], [{ ...PROOF, after_ms: Infinity }]]) {
    const open = await play([perf(hotSpot())], { replies: { 'fix:t1:r1': [gains(...row)] } })
    landed(open.out, JSON.stringify(row))
    assert.equal(fixesOf(open.calls).length, ROUNDS, JSON.stringify(row))
    assert.equal(filedOf(open.out).length, 1)
  }
})

test('flame-gain: a fix round with no usable numbers logs the hot spot once, and a fix with numbers logs nothing', async () => {
  // Two performance seats raise the one frame, so the batch of the fix has two rows for it.
  const args = { tasks: [LATE_TASK({ roster: [{ lens: 'performance', model: 'sonnet' }, { lens: 'performance', model: 'opus' }], worktree: '/wt/t1' })] }
  for (const [row, lines] of [[[], 1], [[{ ...PROOF, spread_ms: undefined }], 1], [[PROOF], 0], [[{ ...PROOF, after_ms: 100 }], 0]]) {
    const { out, calls, logs } = await play([perf(hotSpot()), perf(hotSpot()), perf()], { args, replies: { 'fix:t1:r1': [gains(...row)] } })
    landed(out, JSON.stringify(row))
    assert.deepEqual(fixesOf(calls), ['fix:t1:r1'])
    assert.equal(unproved(logs), lines, JSON.stringify(row))
  }
})

// The engine cannot read a commit body, so the panel after the fix of a hot spot gets a charge to read it.
// A blocker can hold the task in the audit loop, so this charge orders none.
test('flame-gain: each audit after the fix of a hot spot gets the charge with no Major, and no other audit gets one', async () => {
  const bug = { severity: 'Major', title: 'the loop leaks', file: 'src/a.js', line: 40, rationale: 'r', suggested_fix: 'close it' }
  const LOOP = ': this commit makes the code faster. The output must stay the same, and the commit body must give the time before, the time after and the spread of the runs.\n'
  const chargesOf = calls => calls.filter(c => /^audit:t1:/.test(c.opts.label || '')).map(c => [c.opts.label.slice('audit:t1:'.length), c.prompt.split('\nHOT SPOT FIX')[1] ?? null])
  const P = charge => ['performance', charge], run = async (rounds, replies = {}) => chargesOf((await play(rounds, { replies })).calls)
  const blocked = { task_id: 't1', status: 'blocked', blocked_reason: 'x' }
  assert.deepEqual({
    'a gain, then a plain fix': await run([perf(hotSpot()), perf(bug), perf()], { 'fix:t1:r1': [gains(PROOF)] }),
    'no numbers': await run([perf(hotSpot()), perf()]),
    'no gain, so no change of it is left': await run([perf(hotSpot(), bug), perf()], { 'fix:t1:r1': [gains({ ...PROOF, after_ms: 100 })] }),
    'a gain, then a blocked worker': await run([perf(hotSpot()), perf(hotSpot()), perf()], { 'fix:t1:r1': [gains(PROOF)], 'fix:t1:r2': [blocked] }),
    'a plain fix': await run([perf(bug), perf()]),
  }, {
    'a gain, then a plain fix': [P(null), P(LOOP), P(null)],
    'no numbers': [P(null), P(LOOP)],
    'no gain, so no change of it is left': [P(null), P(null)],
    'a gain, then a blocked worker': [P(null), P(LOOP), P(null)],
    'a plain fix': [P(null), P(null)],
  })
  // The sampled seat and the rebuttal judge the same commit.
  const sampled = await play([perf(hotSpot()), perf()], { args: { routing: { sampleOpusReview: 1 }, tasks: [LATE_TASK({ roster: [{ lens: 'performance', model: 'sonnet' }], worktree: '/wt/t1' })] },
    replies: { 'fix:t1:r1': [gains(PROOF)], 'audit:t1:performance:opus': [perf(bug)], 'audit:t1:performance:opus:rebut': [perf()] } })
  assert.deepEqual(chargesOf(sampled.calls), [P(null), P(LOOP), ['performance:opus', LOOP], ['performance:rebut', LOOP], ['performance:opus:rebut', LOOP]])
})

// A Minor hot spot beside one plain absorb, on the --ace path. Each ace worker reports the file that it changed.
const tidy = { severity: 'Nit', title: 'tidy import', file: 'src/a.js', line: 1, rationale: 'unused', disposition: 'absorb', suggested_fix: 'drop it' }
const aceReply = (sha, over = {}) => [{ task_id: 't1', status: 'implemented', head_sha: sha.repeat(8).slice(0, 40), ace_diff_files: ['src/a.js'], ...over }]
const PAIR = { tasks: [LATE_TASK({ roster: FLAME_ROSTER, worktree: '/wt/t1' })], run: { ace: true } }
const reply = { task_id: 't1', status: 'implemented' }

test('flame-severity: no audit after the first round takes a new hot spot on a task with no fix round', async () => {
  const ace = await play([perf(tidy), perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:polish:t1:a1': aceReply('abc10') } })
  landed(ace.out)
  assert.deepEqual(labelsOf(ace.calls).filter(l => l.startsWith('ace:')), ['ace:polish:t1:a1'])
  assert.deepEqual([...ace.out.asks, ...filedOf(ace.out)], [])
  assert.ok(ace.logs.some(l => l.includes('"parse (src/a.js:10)"') && l.includes('first audit round')), 'the log names it')
  // The panel of the sweep judges the polish task, which has no hot spot record.
  for (const how of [{}, { disposition: 'ask', ask: ASK }]) {
    const swept = await runPhase(SWEEP_ARGS({ audit: { roster: [{ lens: 'performance' }] } }), terminalImpl({ polishFindings: [hotSpot(how, { gain: MINOR })] }))
    assert.deepEqual(swept.out.landed, ['t1'])
    assert.ok(swept.logs.some(l => l.includes('"parse (src/a.js:10)"') && l.includes('first audit round')), 'the log names it')
    assert.ok(!labelsOf(swept.calls).some(l => l.startsWith('terminal:')), 'no pass fixes it')
    assert.deepEqual([...swept.out.asks, ...filedOf(swept.out)], [])
  }
})

// A hot spot with phaseClose:true that repeats a plain row moves that row to the sweep. The row keeps its own key.
test('flame-gain: a plain finding that a hot spot moves to the sweep still takes the seat that raises it again', async () => {
  const roster = [{ lens: 'correctness' }, { lens: 'performance' }, { lens: 'plan-faithfulness' }], third = 'audit:t1:plan-faithfulness'
  const plain = { ...tidy, title: 'parse reads the file twice', line: 10 }, apart = { ...tidy, line: 90 }
  const says = f => ({ ...approveWith(third, [f]), lens: 'plan-faithfulness' })
  const { out, calls } = await play([perf(hotSpot({ phaseClose: true }, { gain: MINOR })), perf()], { args: { tasks: [LATE_TASK({ roster, worktree: '/wt/t1' })], run: { ace: true } },
    base: withReply(flameImpl(), /^polish:/, { ace_diff_files: ['src/a.js'] }),
    replies: { ...other(plain), [third]: [says(apart), says(plain)], 'ace:polish:t1:a1': aceReply('abc10') } })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => l.startsWith('ace:')), ['ace:polish:t1:a1'])
  const row = out.aced.find(a => a.finding.title === plain.title)
  assert.deepEqual(row.finding.seats, ['audit:t1:correctness (task t1)', 'performance (task t1)', third + ' (task t1)'])
})

// The engine cannot read a commit body, so the charge makes the panel check the output and the numbers.
const assertCharged = prompt => {
  const charge = prompt.split('\nHOT SPOT FIX')[1]
  assert.match(charge, /The output must stay the same/)
  assert.match(charge, /commit body must give the time before, the time after and the spread/)
  assert.match(charge, /A gain that is not larger than the spread is a Major\./)
}
test('flame-gain: a Minor hot spot gets its own commit and the full panel judges it', async () => {
  const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR }), tidy), perf()], { args: PAIR, replies: { 'ace:polish:t1:a1': aceReply('abc10'), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [PROOF] }) } })
  landed(out)
  const labels = labelsOf(calls), ace = l => calls.find(c => c.opts.label === l)
  assert.deepEqual(labels.filter(l => /^ace:/.test(l)), ['ace:polish:t1:a1', 'ace:reentry:t1:a2'])
  assert.ok(!ace('ace:polish:t1:a1').prompt.includes('parse reads the file twice') && !/HOT SPOT/.test(ace('ace:polish:t1:a1').prompt))
  assert.ok(ace('ace:reentry:t1:a2').prompt.includes('parse reads the file twice') && !ace('ace:reentry:t1:a2').prompt.includes('tidy import'))
  assert.match(ace('ace:reentry:t1:a2').prompt, /HOT SPOT/)
  const since = l => labels.slice(labels.indexOf(l)).filter(x => /^audit:t1:/.test(x))
  assert.equal(labels.slice(labels.indexOf('ace:polish:t1:a1'), labels.indexOf('ace:reentry:t1:a2')).filter(x => /^audit:t1:/.test(x)).length, 1, 'control: only the seat that raised a plain absorb judges its fix')
  assert.deepEqual(since('ace:reentry:t1:a2').sort(), ['audit:t1:correctness', 'audit:t1:performance'])
  const seat = calls.filter(c => c.opts.label === 'audit:t1:correctness').at(-1)
  assertCharged(seat.prompt)
  assert.deepEqual(out.aced.map(a => a.finding.title), ['tidy import', 'parse reads the file twice'])
})

test('flame-gain: a Minor hot spot shares no commit with a plain finding that waits before or after it', async () => {
  const spot = hotSpot({}, { gain: MINOR }), near = { ...tidy, title: 'late tidy', line: 12 }
  for (const [queue, hot] of [[[near, spot], [false, true]], [[spot, near], [true, false]]]) {
    const { out, calls } = await play([perf(spot, tidy), perf(...queue), perf()], { args: PAIR, replies: { 'ace:polish:t1:a1': aceReply('abc10'), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [PROOF] }), 'ace:reentry:t1:a3': aceReply('abc30', { gains: [PROOF] }) } })
    landed(out, String(hot))
    assert.deepEqual(calls.filter(c => /^ace:/.test(c.opts.label || '')).map(c => [c.opts.label, /HOT SPOT/.test(c.prompt), c.prompt.includes('] late tidy')]),
      [['ace:polish:t1:a1', false, false], ['ace:reentry:t1:a2', hot[0], !hot[0]], ['ace:reentry:t1:a3', hot[1], !hot[1]]])
  }
})

// The engine knows a hot spot by its frame (D20). So a row of another seat on a near line of the same
// file, or with the same title words when neither row has a line, is no earlier copy of it.
const other = (...findings) => ({ 'audit:t1:correctness': [approveWith('audit:t1:correctness', findings)] })
test('flame-gain: a Minor hot spot beside the fixed finding of another seat still gets its own commit', async () => {
  const bare = { ...tidy, title: 'Parse reads the file twice', line: undefined }
  for (const [plain, spot] of [[tidy, {}], [{ ...tidy, line: 10 }, {}], [bare, { line: undefined }]]) {
    const { out, calls } = await play([perf(hotSpot(spot, { gain: MINOR })), perf()], { args: PAIR, replies: { ...other(plain), 'ace:polish:t1:a1': aceReply('abc10'), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [PROOF] }) } })
    landed(out, plain.title)
    assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), ['ace:polish:t1:a1', 'ace:reentry:t1:a2'], plain.title)
    assert.match(calls.find(c => c.opts.label === 'ace:reentry:t1:a2').prompt, /HOT SPOT/)
    assert.deepEqual(out.aced.map(a => [a.finding.title, (a.finding.merged || []).length]), [[plain.title, 0], ['parse reads the file twice', 0]], 'each row has its own record')
  }
})

test('flame-gain: a Minor hot spot beside the follow-up of another seat still gets its own commit', async () => {
  const filed = { severity: 'Minor', title: 'the limit has no owner', file: 'src/a.js', line: 12, rationale: 'because', disposition: 'follow-up', barrier: 'barrier:underspecified' }
  const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { ...other(filed), 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), ['ace:reentry:t1:a1'])
  assert.deepEqual(out.aced.map(a => a.finding.title), ['parse reads the file twice'])
  assert.deepEqual(out.minorsFiled.map(f => [f.title, (f.merged || []).length]), [['the limit has no owner', 0]], 'the follow-up does not take the hot spot')
})

test('flame-gain: a fixed Minor hot spot that a seat raises again in other words gets no second commit', async () => {
  const again = hotSpot({ title: 'parse is slow', line: 40 }, { gain: MINOR })
  const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR })), perf(again), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [PROOF] }) } })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), ['ace:reentry:t1:a1'], 'the frame names the repeat, although its title and its line differ')
  assert.deepEqual(out.aced.map(a => a.finding.title), ['parse reads the file twice'])
  assert.deepEqual([...filedOf(out), ...out.notes.filter(n => n.hotspot)], [])
})

test('flame-gain: the later fix of a hot spot does not count as the fix of a reverted finding beside it', async () => {
  const live = { severity: 'Major', title: 'the import was live', file: 'src/a.js', line: 1, rationale: 'r', suggested_fix: 'keep it' }
  const red = { ...approveWith('audit:t1:correctness', [live]), verdict: 'request_changes' }
  const swept = second => play([perf(second), perf()], { base: withReply(flameImpl(), /^polish:/, { gains: [PROOF], ace_diff_files: ['src/a.js'] }), args: PAIR,
    replies: { 'audit:t1:correctness': [approveWith('audit:t1:correctness', [tidy]), red], 'ace:polish:t1:a1': aceReply('abc10') } })
  const { out } = await swept(hotSpot({}, { gain: MINOR }))
  landed(out)
  assert.deepEqual(out.aced.map(a => a.finding.title), ['parse reads the file twice'], 'the sweep fixes the hot spot')
  assert.deepEqual(out.minorsFiled.map(f => [f.title, f.demoteReason.split(' ')[0]]), [['tidy import', 'demote:absorb-regressed']], 'the reverted finding stays a follow-up')
  assert.deepEqual(out.notes.filter(n => n.title === 'tidy import'), [])
  // Control: a plain fix at that place does count (D4).
  const plain = await swept({ severity: 'Minor', title: 'parse reads the file twice', file: 'src/a.js', line: 10, rationale: 'r', disposition: 'absorb', suggested_fix: 'read it once', phaseClose: true })
  assert.deepEqual([plain.out.minorsFiled.length, plain.out.notes.filter(n => n.title === 'tidy import').length], [0, 1])
  // The other order: the commit of the hot spot is reverted, and the sweep then fixes a plain row beside it.
  const late = { ...tidy, title: 'late tidy', line: 12, phaseClose: true }
  const back = await play([perf(hotSpot({}, { gain: MINOR })), perf(live), perf()], { base: withReply(flameImpl(), /^polish:/, { ace_diff_files: ['src/a.js'] }), args: PAIR,
    replies: { ...other(late), 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
  landed(back.out)
  assert.deepEqual(back.out.aced.map(a => a.finding.title), ['late tidy'])
  assert.deepEqual(filedOf(back.out).map(f => f.demoteReason.split(' ')[0]), ['demote:absorb-regressed'], 'the reverted hot spot stays a follow-up')
})

test('flame-gain: a Minor hot spot gets its commit also when no other finding needs one', async () => {
  const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), ['ace:reentry:t1:a1'])
  assert.deepEqual(out.aced.map(a => a.finding.title), ['parse reads the file twice'])
})

test('flame-gain: two Minor hot spots get one commit each', async () => {
  const second = { frame: 'write (src/a.js:90)' }, pair = [perf(hotSpot({}, { gain: MINOR }), hotSpot({ title: 'write is slow', line: 90 }, { ...second, gain: MINOR })), perf()]
  const { out, calls } = await play(pair, { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [{ ...PROOF, ...second }] }) } })
  landed(out)
  const ace = calls.filter(c => /^ace:/.test(c.opts.label || '')).map(c => c.prompt.split('\nHOT SPOT')[1].split(' (rules')[0].trim())
  assert.deepEqual(ace, ['"parse (src/a.js:10)"', '"write (src/a.js:90)"'])
  assert.equal(out.aced.length, 2)
})

test('flame-gain: the sweep takes a Minor hot spot on a fenced file, and one whose task has an ace range to revert', async () => {
  const swept = async (raised, more, over = {}) => {
    const { out, calls } = await play([perf(...raised), ...more], { args: { ...PAIR, ...over }, replies: { 'ace:polish:t1:a1': aceReply('abc10') } })
    assert.deepEqual(out.landed, ['t1'])
    assert.ok(!labelsOf(calls).some(l => l.startsWith('ace:reentry:')), 'no ace commit for the hot spot')
    return calls.find(c => /^polish:/.test(c.opts.label)).prompt
  }
  const spot = hotSpot({}, { gain: MINOR })
  const fenced = await play([perf({ ...spot, file: 'src/peer.js' }), perf()], { args: { ...PAIR, sweepExclude: [{ slug: 'p', files: ['src/peer.js'] }] } })
  assert.ok(!labelsOf(fenced.calls).some(l => l.startsWith('ace:')), 'the file of a parallel plan')
  assert.deepEqual(fenced.out.landed, ['t1'])
  assert.deepEqual(fenced.out.minorsFiled.map(f => [f.title, f.demoteReason.split(' ')[0]]), [['parse reads the file twice', 'demote:exclusion-set']])
  const red = await swept([spot, tidy], [perf({ severity: 'Major', title: 'the import was live', file: 'src/a.js', line: 1, rationale: 'r', suggested_fix: 'keep it' }), perf()])
  assert.match(red, /parse reads the file twice/)
})

test('flame-gain: a Minor hot spot with no gain ends as a note, and a commit for it does not merge', async () => {
  const none = { ...PROOF, after_ms: 99 }
  const dropped = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': [{ ...reply, gains: [none] }] } })
  landed(dropped.out)
  assert.equal(dropped.out.notes.filter(n => n.hotspot).length, 1)
  assert.ok(!labelsOf(dropped.calls).some(l => l.startsWith('polish:')), 'the sweep does not try it again')
  const kept = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [none] }) } })
  landed(kept.out)
  assert.deepEqual([kept.out.aced, kept.out.notes.filter(n => n.hotspot).length], [[], 1])
  assert.match(kept.calls.find(c => c.opts.label === 'merge:t1').prompt, /FORWARD-REVERT/, 'the merge slot reverts the commit')
})

test('flame-gain: an ace commit for a Minor hot spot with no usable numbers stays, and the log says so once', async () => {
  for (const [over, lines] of [[{}, 1], [{ gains: [PROOF] }, 0]]) {
    const { out, calls, logs } = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', over) } })
    landed(out)
    assert.deepEqual(labelsOf(calls).filter(l => /^(ace|polish):/.test(l)), ['ace:reentry:t1:a1'])
    assert.deepEqual([out.aced.length, unproved(logs)], [1, lines])
  }
})

// The hot spot waits while the plain fix is judged, and the seat rule tells the seat to raise its frame again.
test('flame-gain: a waiting Minor hot spot that the seat repeats after the plain fix gets one fix attempt', async () => {
  const spot = hotSpot({}, { gain: MINOR }), none = { ...PROOF, after_ms: 99 }
  const repeated = second => play([perf(spot, tidy), perf(hotSpot({ title: 'other words' }, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:polish:t1:a1': aceReply('abc10'), 'ace:reentry:t1:a2': second } })
  // What one run did with the hot spot: its fix attempts, its notes, its rows in the sweep prompt, and the fixed titles.
  const seen = async second => {
    const { out, calls } = await repeated(second)
    landed(out)
    return { attempts: labelsOf(calls).filter(l => l.startsWith('ace:reentry:')), notes: out.notes.filter(n => n.hotspot).length,
      swept: calls.filter(c => /^polish:/.test(c.opts.label || '')).map(c => c.prompt.split('] parse reads the file twice').length - 1), aced: out.aced.map(a => a.finding.title) }
  }
  const once = { attempts: ['ace:reentry:t1:a2'], notes: 0, swept: [], aced: ['tidy import'] }, fixed = ['tidy import', 'parse reads the file twice']
  assert.deepEqual({
    'no gain and no commit': await seen([{ ...reply, gains: [none] }]),
    'no gain and a commit, which is reverted': await seen(aceReply('abc20', { gains: [none] })),
    'nothing usable, so the sweep takes it': await seen([reply]),
    'a gain': await seen(aceReply('abc20', { gains: [PROOF] })),
  }, {
    'no gain and no commit': { ...once, notes: 1 },
    'no gain and a commit, which is reverted': { ...once, notes: 1 },
    'nothing usable, so the sweep takes it': { ...once, swept: [1], aced: fixed },
    'a gain': { ...once, aced: fixed },
  })
})

test('flame-gain: a plain finding that another seat raises beside a waiting hot spot keeps its own fix', async () => {
  const near = { ...tidy, title: 'late tidy', line: 12 }
  const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR })), perf()], { args: PAIR, replies: { 'audit:t1:correctness': [approveWith('audit:t1:correctness', [tidy]), approveWith('audit:t1:correctness', [near]), approveWith('audit:t1:correctness', [])],
    'ace:polish:t1:a1': aceReply('abc10'), 'ace:reentry:t1:a2': aceReply('abc20'), 'ace:reentry:t1:a3': aceReply('abc30', { gains: [PROOF] }) } })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), ['ace:polish:t1:a1', 'ace:reentry:t1:a2', 'ace:reentry:t1:a3'])
  assert.deepEqual(out.aced.map(a => [a.finding.title, (a.finding.merged || []).length]), [['tidy import', 0], ['late tidy', 0], ['parse reads the file twice', 0]])
})

// The frame names a hot spot (D20). So one title in one file on another frame is another hot spot.
test('flame-gain: two Minor hot spots with one title and two frames get one commit each', async () => {
  const second = { frame: 'write (src/a.js:90)' }
  for (const line of [10, 90]) {
    const { out, calls } = await play([perf(hotSpot({}, { gain: MINOR }), hotSpot({ line }, { ...second, gain: MINOR })), perf()], { args: PAIR,
      replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }), 'ace:reentry:t1:a2': aceReply('abc20', { gains: [{ ...PROOF, ...second }] }) } })
    landed(out, String(line))
    const ace = calls.filter(c => /^ace:reentry:/.test(c.opts.label || '')).map(c => c.prompt.split('\nHOT SPOT')[1].split(' (rules')[0].trim())
    assert.deepEqual(ace, ['"parse (src/a.js:10)"', '"write (src/a.js:90)"'], String(line))
    assert.deepEqual(out.aced.map(a => [a.finding.hotspot.frame, (a.finding.seats || []).length > 1]), [['parse (src/a.js:10)', false], ['write (src/a.js:90)', false]], String(line))
  }
  // Control: one frame that two seats raise is one hot spot.
  const twice = await play([perf(hotSpot({}, { gain: MINOR }), hotSpot({ line: 90 }, { gain: MINOR })), perf()], { args: PAIR, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
  assert.deepEqual(labelsOf(twice.calls).filter(l => /^ace:/.test(l)), ['ace:reentry:t1:a1'])
})

const ruled = { task: 't1', file: 'src/a.js', line: 10, findingTitle: 'parse reads the file twice', suggested_fix: 'read it once', ruling: 'fix it (wtprov)', planSlug: 'wtprov-a', phase: 3 }
// A hot spot question that the operator ruled at the Checkpoint comes back as a launch argument.
test('flame-gain: a ruled hot spot question of an earlier phase keeps its frame, so the sweep must prove the gain', async () => {
  const run = async (frame, reply, rounds = [perf()]) => {
    const { out, calls, logs } = await play(rounds, { base: withReply(flameImpl(), /^polish:/, { ace_diff_files: ['src/a.js'], ...reply }), args: { ...PAIR, ruledAsks: [{ ...ruled, hotspot: { ...hotSpot().hotspot, frame } }] },
      replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
    landed(out, JSON.stringify(frame))
    return { asked: calls.find(c => /^polish:/.test(c.opts.label || '')).prompt.includes('\nHOT SPOT "parse (src/a.js:10)" '),
      charged: calls.some(c => /^audit:p\d+-polish/.test(c.opts.label || '') && c.prompt.includes('HOT SPOT FIX')),
      notes: out.notes.filter(n => n.hotspot).map(n => n.rationale.includes(ruled.ruling)), aced: out.aced.length, ace: labelsOf(calls).filter(l => /^ace:/.test(l)).length, unproved: unproved(logs) }
  }
  const none = { gains: [{ ...PROOF, after_ms: 99 }] }, fixed = { asked: true, charged: true, notes: [], aced: 1, ace: 0, unproved: 0 }
  const padded = '  ' + PROOF.frame + ' '
  assert.deepEqual(await run(padded, none), { ...fixed, charged: false, notes: [true], aced: 0 }, 'no gain: one note with the ruling')
  assert.deepEqual(await run(padded, { gains: [PROOF] }), fixed, 'a gain')
  assert.deepEqual(await run(PROOF.frame, {}), { ...fixed, unproved: 1 }, 'the sweep worker gave no numbers')
  assert.deepEqual(await run(PROOF.frame, { gains: [PROOF] }, [perf(hotSpot({}, { gain: MINOR })), perf()]), fixed, 'a repeat of the frame gets no second fix')
  for (const frame of [' ', undefined, 7]) assert.deepEqual(await run(frame, none), { ...fixed, asked: false, charged: false }, 'no usable frame: a plain ruled row')
})

// The row of a ruled question can lack a frame. A hot spot with its task, file and title repeats it.
test('flame-gain: a hot spot that repeats a ruled question of the operator gets no second fix', async () => {
  const run = over => play([perf(hotSpot({}, { gain: MINOR })), perf()], { base: withReply(flameImpl(), /^polish:/, { ace_diff_files: ['src/a.js'] }), args: { ...PAIR, ...over }, replies: { 'ace:reentry:t1:a1': aceReply('abc10', { gains: [PROOF] }) } })
  const { out, calls } = await run({ ruledAsks: [ruled] })
  landed(out)
  assert.deepEqual(labelsOf(calls).filter(l => /^ace:/.test(l)), [], 'the ruled row in the sweep is the one fix')
  assert.equal(calls.find(c => /^polish:/.test(c.opts.label || '')).prompt.split('] parse reads the file twice').length, 2)
  // With the ace off, the hot spot never waits for its own commit. The sweep still has one row for it.
  const off = await run({ ruledAsks: [ruled], run: { ace: false } })
  landed(off.out)
  assert.equal(off.calls.find(c => /^polish:/.test(c.opts.label || '')).prompt.split('] parse reads the file twice').length, 2, 'ace off')
  assert.equal((await run({ ruledAsks: [{ ...ruled, findingTitle: 'another place' }], run: { ace: false } })).calls.find(c => /^polish:/.test(c.opts.label || '')).prompt.split('] parse reads the file twice').length, 2, 'control: ace off, another title')
  // Control: a ruled row with another title leaves the hot spot its own commit.
  const apart = await run({ ruledAsks: [{ ...ruled, findingTitle: 'another place' }] })
  assert.deepEqual(labelsOf(apart.calls).filter(l => /^ace:/.test(l)), ['ace:reentry:t1:a1'])
})

test('flame-gain: a hot spot in the phase-close sweep keeps the proof and its own commit, and the terminal pass files it', async () => {
  const queued = { ...hotSpot({ severity: 'Minor', disposition: 'absorb' }, { gain: MINOR }), phaseClose: true }
  const roster = { tasks: [LATE_TASK({ roster: [{ lens: 'performance' }], worktree: '/wt/t1' })] }
  const swept = await runPhase(SWEEP_ARGS(roster), withReply(sweepBase([queued]), /^polish:/, { gains: [{ ...PROOF, after_ms: 99 }] }))
  const polish = swept.calls.find(c => /^polish:/.test(c.opts.label))
  assert.match(polish.prompt, /HOT SPOT/)
  assert.match(polish.prompt, /is the one exception to the one-commit rule: commit it before the other commit, and list its files in `ace_diff_files` too/)
  assert.deepEqual(swept.out.aced, [])
  assert.equal(swept.out.notes.filter(n => n.hotspot).length, 1)
  const good = await runPhase(SWEEP_ARGS(roster), withReply(sweepBase([queued]), /^polish:/, { gains: [PROOF] }))
  assert.equal(good.out.aced.length, 1)
  // One seat judges the terminal pass, so that pass files a hot spot.
  const missed = await runPhase(SWEEP_ARGS(roster), withReply(terminalImpl({ queued: [queued, { ...tidy, file: 'docs/x.md', phaseClose: true }], polishFindings: [] }), /^polish:/, { ace_diff_files: ['docs/x.md'] }))
  assert.ok(!labelsOf(missed.calls).some(l => /^terminal:/.test(l)), 'no terminal worker for the hot spot alone')
  assert.match(filedOf(missed.out)[0].demoteReason, /^demote:hotspot-limit — .*terminal pass/)
  assert.match(swept.calls.filter(c => /^audit:p\d+-polish/.test(c.opts.label)).map(c => c.prompt).join(''), /^(?![\s\S]*HOT SPOT FIX)/, 'a dropped change needs no charge')
  assertCharged(good.calls.find(c => /^audit:p\d+-polish/.test(c.opts.label)).prompt)
  const plain = await runPhase(SWEEP_ARGS(), sweepBase([{ ...tidy, phaseClose: true }]))
  assert.doesNotMatch(plain.calls.find(c => /^polish:/.test(c.opts.label)).prompt, /HOT SPOT/)
})
