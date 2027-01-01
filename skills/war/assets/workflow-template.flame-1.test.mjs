// The flame graph: the worker makes it and the performance auditor reads it
// Part of the workflow-template test split: shared definitions live in workflow-template.test-harness.mjs.
// Read that file's header before adding a test here.
// Plan 2026-12-30-steer-a-running-phase, Task 4.1 (D9, D23, PIN-9). The End-state check greps the name
// prefix `flame-clause: `. Keep each test flat, and put no number sign in a name.
import { test } from 'node:test'
import {
  assert, readFileSync, join, here, auditorMd, schemasMd, runPhase, PROVISION_ARGS, defaultImpl, buildSeqImpl, withReply, labelsOf,
  LATE_TASK, LATE_FIX_ARGS, lateFixImpl, isLateFixWorker, FLAME_ROSTER, FLAME_SHA, FLAME_ARGS, flameImpl, FLAME_TEXT,
} from './workflow-template.test-harness.mjs'

const promptOf = (calls, label) => {
  const c = calls.find(x => x.opts.label === label)
  assert.ok(c, 'presence guard: ' + label + ' in ' + labelsOf(calls).join(' '))
  return c.prompt
}
const WT = '/wt/t1'
const PROFILE = WT + '/.war/profile/' + FLAME_SHA
// Single quotes: the agent resolves the placeholder, so the prompt holds it as it is.
const RULES = '(rules: ${CLAUDE_PLUGIN_ROOT}/skills/war/references/flame-graph.md)'

test('flame-clause: the worker of a task with a performance auditor makes the graph, and only that auditor gets the path', async () => {
  const { out, calls } = await runPhase(FLAME_ARGS(), flameImpl())
  assert.deepEqual(out.landed, ['t1', 't2'])
  const work = promptOf(calls, 'work:t1')
  assert.equal(work.split('\nFLAME GRAPH').length, 2, 'the clause is there once')
  const clause = work.split('\nFLAME GRAPH')[1].split('\n')[0]
  assert.ok(clause.includes(RULES), clause)
  assert.match(clause, /after your last commit, profile one run of the code path that this task changed\./)
  assert.match(clause, /Use the profiler that the language already has/)
  assert.match(clause, /never install one/)
  assert.ok(clause.includes('Then run node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/flame.mjs" <profile> --base integration/wtprov-a/phase-3 --root ' + WT + ' --out ' + WT + '/.war/profile/<sha> (<sha>: the full HEAD sha).'), clause)
  assert.match(clause, /If you can make no graph, say why in `notes`/)
  const seat = promptOf(calls, 'audit:t1:performance')
  assert.ok(seat.includes('\nPROFILE PATH: ' + PROFILE + '/ranked.txt ' + RULES), 'the seat gets the commit that the worker reported, and the rules')
  assert.match(seat, /Read it before you judge\. If it is absent, or its coverage line misses the changed code, set `profileGap` to one sentence that says so and review as you do with no graph\. A gap is no finding\./)
  // No other prompt of the phase has either text: not the other seat of t1, not t2, and not a gate-audit seat.
  for (const l of ['audit:t1:correctness', 'work:t2', 'audit:t2:correctness', 'gate-audit:t1:execution-evidence']) assert.doesNotMatch(promptOf(calls, l), FLAME_TEXT, l)
  assert.deepEqual(labelsOf(calls.filter(c => FLAME_TEXT.test(c.prompt))), ['work:t1', 'audit:t1:performance'])
})

test('flame-clause: with no performance auditor no prompt asks for a graph, also when run.profile is set', async () => {
  const args = FLAME_ARGS({ run: { profile: 'npm run profile' } })
  args.tasks = args.tasks.map(t => ({ ...t, roster: [{ lens: 'correctness' }, { lens: 'security' }] }))
  const { out, calls } = await runPhase(args, flameImpl())
  assert.deepEqual(out.landed, ['t1', 't2'])
  assert.ok(calls.length > 8, 'presence guard')
  assert.deepEqual(labelsOf(calls.filter(c => FLAME_TEXT.test(c.prompt) || c.prompt.includes('npm run profile'))), [])
})

test('flame-clause: run.profile replaces the profiler of the language, and a blank value does not', async () => {
  const clauseFor = async profile => promptOf((await runPhase(FLAME_ARGS({ run: { profile } }), flameImpl())).calls, 'work:t1').split('\nFLAME GRAPH')[1].split('\n')[0]
  const set = await clauseFor('  npm run profile  ')
  assert.ok(set.includes('Run this command for it: npm run profile (it writes the profile).') && !set.includes('the language already has'), set)
  assert.match(set, /Never install a profiler/)
  for (const none of [undefined, null, ' ']) assert.ok((await clauseFor(none)).includes('the language already has'), JSON.stringify(none))
})

test('flame-clause: a fix round asks for no graph, its audit keeps the first one, and the engine logs a gap once', async () => {
  const perf = over => ({ seat: 'performance', lens: 'performance', confidence: 'high', verdict: 'approve', findings: [], profileGap: 'the run missed\nsrc/a.js', ...over })
  const blocked = perf({ verdict: 'request_changes', findings: [{ severity: 'Major', title: 'slow', file: 'src/a.js', rationale: '40 ms', suggested_fix: 'read it once' }] })
  const impl = buildSeqImpl({ 'audit:t1:performance': [blocked, perf(), perf()], 'audit:t1:performance:rebut': [blocked] }, flameImpl())
  const { out, calls, logs } = await runPhase(FLAME_ARGS(), impl)
  assert.ok(out.landed.includes('t1'), JSON.stringify(out.escalated))
  const fixes = calls.filter(c => /^fix:t1:/.test(c.opts.label))
  assert.equal(fixes.length, 1, 'presence guard')
  assert.doesNotMatch(fixes[0].prompt, FLAME_TEXT)
  const seats = calls.filter(c => /^audit:t1:performance/.test(c.opts.label))
  assert.equal(seats.length, 3, 'the first audit, its rebuttal and the audit of the fix')
  for (const s of seats) assert.ok(s.prompt.includes('PROFILE PATH: ' + PROFILE), s.opts.label)
  // The seat reports the gap in each round. Its newline cannot start a line of the log.
  assert.deepEqual(logs.filter(l => /flame graph/i.test(l)), ['Task t1: the flame graph has a gap: the run missed src/a.js'])
  // Control: a seat with no gap gives no line.
  assert.ok(!(await runPhase(FLAME_ARGS(), flameImpl())).logs.some(l => /flame graph/i.test(l)))
  // A gap from a seat of a task with no profile path gives no line, and a blank gap gives none.
  const stray = await runPhase(FLAME_ARGS(), withReply(flameImpl(), /^audit:t2:correctness$/, { profileGap: 'x' }))
  assert.ok(!stray.logs.some(l => /flame graph/i.test(l)))
  const blank = await runPhase(FLAME_ARGS(), withReply(flameImpl(), /^audit:t1:performance$/, { profileGap: ' ' }))
  assert.ok(!blank.logs.some(l => /flame graph/i.test(l)))
})

test('flame-clause: a worker that reports no full sha leaves the folder name to the seat', async () => {
  const { calls } = await runPhase(FLAME_ARGS(), withReply(flameImpl(), /^work:t1$/, { head_sha: 'deadbeef' }))
  assert.ok(promptOf(calls, 'audit:t1:performance').includes('PROFILE PATH: ' + WT + '/.war/profile/<audit_sha>/ranked.txt'))
})

test('flame-clause: a late fix makes no graph, and its performance auditor gets no path', async () => {
  const { calls } = await runPhase(LATE_FIX_ARGS({ tasks: [LATE_TASK({ roster: FLAME_ROSTER })] }), lateFixImpl())
  const late = calls.filter(c => isLateFixWorker(c) || /^audit:p3-latefix-1:performance/.test(c.opts.label || ''))
  assert.equal(late.length, 2, 'presence guard: ' + labelsOf(calls).join(' '))
  for (const c of late) assert.doesNotMatch(c.prompt, FLAME_TEXT, c.opts.label)
  assert.match(promptOf(calls, 'work:t1'), FLAME_TEXT, 'control: the task itself had the clause')
})

test('flame-clause: a submodule task compares with the base of its submodule', async () => {
  const args = PROVISION_ARGS({ tasks: [{ id: 't1', issue: 101, title: 'T', planSlice: 's', roster: FLAME_ROSTER, taskType: 'submodule', targetRepo: 'vendor/lib', targetBase: 'lib-main' }] })
  const work = promptOf((await runPhase(args, defaultImpl)).calls, 'work:t1')
  assert.ok(work.includes('--base lib-main --root '), work.split('\nFLAME GRAPH')[1])
})

test('flame-clause: the card points at flame-graph.md, and the docs name the field and the setting', () => {
  const card = auditorMd.split('\n').find(l => l.startsWith('- **performance**'))
  assert.match(card, /When your prompt names a profile path, read \[flame-graph\.md\]\(\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/references\/flame-graph\.md\)/)
  const ref = readFileSync(join(here, '../references/flame-graph.md'), 'utf8')
  for (const token of ['profileGap', 'ranked.txt', 'run.profile', 'never installs']) assert.ok(ref.includes(token), token)
  assert.match(schemasMd, /^ {2}profileGap\?: string,/m)
})
