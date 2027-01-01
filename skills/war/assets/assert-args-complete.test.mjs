import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync, symlinkSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { ptSpans, ptSpanRanges, extractInterpolations, extractArgsFields, unguardedTopLevelKeys, checkArgs, EXEMPT_FIELDS, boundaryWarnings } from './assert-args-complete.mjs'
// The provenance mirror and the command-shape exports ride a namespace import, so each new test reds
// on its own when an export is absent instead of failing the whole file at import.
import * as aac from './assert-args-complete.mjs'
import { stripFullLineComments } from './stage-workflow.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const CLI = join(here, 'assert-args-complete.mjs')
const templateSrc = readFileSync(join(here, 'workflow-template.js'), 'utf8')

// ---------------------------------------------------------------------------
// Extraction mechanics (A2)
// ---------------------------------------------------------------------------

test('ptSpans: collects only pt-tagged template literals, never plain ones or comments', () => {
  const src = [
    'const a = pt`hello ${x.y}`',
    'const b = `plain ${z.w}`', // plain template literal — not a prompt span
    '// a comment mentioning ${c.d} in prose',
    'const c = pt`second ${q.r} span`',
  ].join('\n')
  const spans = ptSpans(src)
  assert.equal(spans.length, 2, `exactly the two pt spans are collected, got ${spans.length}`)
  assert.ok(spans[0].includes('${x.y}'), 'first pt span carries its interpolation')
  assert.ok(spans[1].includes('${q.r}'), 'second pt span carries its interpolation')
  const chains = extractInterpolations(src)
  assert.ok(chains.has('x.y') && chains.has('q.r'), 'pt-span chains extracted')
  assert.ok(!chains.has('z.w'), 'plain-template chain is NOT extracted')
  assert.ok(!chains.has('c.d'), 'comment-prose chain is NOT extracted')
})

test('ptSpanRanges: offsets start at the pt` tag and end just past the closing backtick; ptSpans is its text view', () => {
  const src = 'const a = pt`hi ${x}`; const b = 1; const c = pt`bye`'
  const ranges = ptSpanRanges(src)
  assert.deepEqual(ranges, [{ start: 10, end: 21, text: 'hi ${x}', exprs: [[16, 20]] }, { start: 46, end: 53, text: 'bye', exprs: [] }])
  assert.equal(src.slice(ranges[0].start, ranges[0].end), 'pt`hi ${x}`', 'the range covers the tag through the closing backtick')
  assert.equal(src.slice(16, 20), '${x}', 'an expr range covers `${` through its closing brace')
  const nested = 'pt`a ${cond ? pt`b ${y}` : \'\'} c`'
  assert.deepEqual(ptSpanRanges(nested)[0].exprs, [[5, 30]], 'a nested template inside the expression stays inside that one top-level expr range')
  assert.equal(ptSpanRanges(nested).length, 1, 'by default the inner pt span is not a separate entry')
  assert.deepEqual(ptSpanRanges(nested, { nested: true }).map((r) => [r.start, r.end, r.text, r.exprs]),
    [[0, 33, 'a ${cond ? pt`b ${y}` : \'\'} c', [[5, 30]]], [14, 24, 'b ${y}', [[19, 23]]]],
    'nested: true also emits the inner span after its outer, offsets in the caller\'s source')
  const combined = 'pt`a ${ {k: 1}[0] ? pt`b` : pt`c ${z}`} d`'
  assert.deepEqual(ptSpanRanges(combined, { nested: true }).map((r) => [r.start, r.end, r.text, r.exprs]),
    [[0, 42, 'a ${ {k: 1}[0] ? pt`b` : pt`c ${z}`} d', [[5, 39]]], [20, 25, 'b', []], [28, 38, 'c ${z}', [[33, 37]]]],
    'a plain-brace object before two inner pt spans in one expression: both inners emitted with shifted offsets and their own exprs')
  const braces = 'pt`x ${JSON.stringify({ a: 1 })} y`'
  assert.deepEqual(ptSpanRanges(braces)[0].exprs, [[5, 32]], 'a plain-brace object inside the expression does not split or end the expr range')
  assert.equal(braces.slice(5, 32), '${JSON.stringify({ a: 1 })}')
  assert.deepEqual(ptSpans(src), ranges.map((r) => r.text))
})

test('ptSpans: a nested pt literal inside a ternary expression stays inside the outer span', () => {
  const src = 'const a = pt`outer ${cond ? pt`inner ${a.b} text` : \'\'} tail ${c.d}`'
  const spans = ptSpans(src)
  // The outer walk collects one span whose text INCLUDES the nested literal; the flat ${…} re-scan
  // over that text sees both interpolations (the inner span is never matched separately).
  const chains = extractInterpolations(src)
  assert.ok(chains.has('a.b'), 'nested-span interpolation extracted')
  assert.ok(chains.has('c.d'), 'outer-span tail interpolation extracted — the span did not terminate early')
  assert.ok(spans[0].includes('tail'), 'outer span text runs past the nested literal')
})

test('ptSpans: plain braces inside an interpolation expression do not end the expression early', () => {
  const src = 'const a = pt`x ${JSON.stringify({ a: 1 })} then ${b.c}`'
  const chains = extractInterpolations(src)
  assert.ok(chains.has('b.c'), 'chain after a braced expression is still extracted')
  assert.ok(!chains.has('a'), 'the braced call expression itself is not a pure chain')
})

test('extractInterpolations: fallback-bearing and guarded expressions are excluded (fallback-free only)', () => {
  const src = 'const a = pt`${x.y ?? "<unset>"} ${p || "<p>"} ${flag ? q.r : ""} ${s?.t} ${fn(u)} ${plain.chain}`'
  const chains = extractInterpolations(src)
  assert.deepEqual([...chains.keys()], ['plain.chain'],
    `only the pure member chain qualifies — got ${JSON.stringify([...chains.keys()])}`)
})

test('unguardedTopLevelKeys: finds unguarded const X = A.X reads and no-default destructure bindings, mapping local → args key', () => {
  const src = [
    'const { phase: ph, plan, tasks, learningsTarget, agents = {}, audit = {}, run = {} } = A',
    'const planSlug = A.planSlug',
    'const runId = A.runId',
    "const ghUser = (typeof A.ghUser === 'string') ? A.ghUser : ''", // guarded — excluded
  ].join('\n')
  const keys = unguardedTopLevelKeys(src)
  for (const k of ['planSlug', 'runId', 'plan', 'tasks', 'learningsTarget', 'ph']) {
    assert.ok(keys.has(k), `unguarded binding ${k} is found (detection keys on the LOCAL name)`)
  }
  assert.equal(keys.get('ph'), 'phase', 'an aliased destructure binding maps to the ARGS key it reads')
  assert.equal(keys.get('planSlug'), 'planSlug', 'an unaliased binding maps to itself')
  assert.ok(!keys.has('ghUser'), 'a guarded (intake-defaulted) binding is NOT an unguarded key')
  assert.ok(!keys.has('agents'), 'a destructure binding with a default is NOT an unguarded key')
})

test('extractArgsFields: a bare aliased binding emits the ARGS key, never the local alias', () => {
  const src = [
    'const { phase: ph } = A',
    'const a = pt`phase object dump: ${ph}`',
  ].join('\n')
  const fields = extractArgsFields(src)
  assert.ok(fields.includes('phase'), `emits the args key phase — got ${JSON.stringify(fields)}`)
  assert.ok(!fields.includes('ph'), 'the local alias ph is never emitted as a field')
})

test('extractInterpolations: an escaped \\${…} in prompt prose is NOT extracted (it is prose, not an interpolation)', () => {
  const src = 'const a = pt`resolve \\${MAIN} yourself, then ${real.chain}`'
  const chains = extractInterpolations(src)
  assert.ok(!chains.has('MAIN'), `escaped prose placeholder is not extracted — got ${JSON.stringify([...chains.keys()])}`)
  assert.ok(chains.has('real.chain'), 'the genuine interpolation after the escaped pair is still extracted')
})

test('extractArgsFields: maps roots to args surfaces (ph→phase, r.task→tasks[]) and drops locals', () => {
  const src = [
    'const planSlug = A.planSlug',
    'const a = pt`${ph.integrationBranch} ${plan.file} ${task.id} ${t.worktree} ${r.task.branch} ${localVar} ${planSlug}`',
  ].join('\n')
  assert.deepEqual(extractArgsFields(src),
    ['phase.integrationBranch', 'plan.file', 'planSlug', 'tasks[].branch', 'tasks[].id', 'tasks[].worktree'],
    'roots map: ph→phase.*, plan→plan.*, task/t/r.task→tasks[].*, unguarded top-level bare id kept, locals dropped')
})

// ---------------------------------------------------------------------------
// The real template: the extracted field set is the floor's live requirement surface
// ---------------------------------------------------------------------------

test('real template: extraction finds the phase-field quartet and the per-task interpolation fields', () => {
  const fields = extractArgsFields(templateSrc)
  for (const f of ['phase.id', 'phase.integrationBranch', 'phase.title', 'phase.workingBranch', 'tasks[].id', 'tasks[].title', 'tasks[].branch', 'tasks[].worktree']) {
    assert.ok(fields.includes(f), `extracted set includes ${f} — got ${JSON.stringify(fields)}`)
  }
})

test('real template: every EXEMPT_FIELDS entry is consulted (extracted, or a special-cased derivable)', () => {
  const fields = new Set(extractArgsFields(templateSrc))
  for (const field of EXEMPT_FIELDS.keys()) {
    assert.ok(fields.has(field), `exemption ${field} names a field the extraction actually yields — a stale exemption row is dead documentation`)
  }
})

// ---------------------------------------------------------------------------
// checkArgs semantics
// ---------------------------------------------------------------------------

const COMPLETE = () => ({
  phase: { id: 3, title: 'P3', integrationBranch: 'integration/x/phase-3', workingBranch: 'dev/x' },
  plan: { file: 'docs/plans/x.md', gate: 'make gate' },
  planSlug: 'x', runId: 'run-1', worktreeRoot: '/abs/wt',
  tasks: [{ id: 't1', title: 'Task one', planSlice: 'slice' }],
})

test('checkArgs: a complete launch has zero missing fields', () => {
  const missing = checkArgs(extractArgsFields(templateSrc), COMPLETE())
  assert.deepEqual(missing, [], `complete args report nothing missing — got ${JSON.stringify(missing)}`)
})

test('checkArgs: a missing phase field is named (unconditional phase-field class)', () => {
  const a = COMPLETE(); delete a.phase.integrationBranch
  const missing = checkArgs(extractArgsFields(templateSrc), a)
  assert.ok(missing.some(m => m.includes('phase.integrationBranch')), `names phase.integrationBranch — got ${JSON.stringify(missing)}`)
})

test('checkArgs: missing derivation inputs surface on tasks[].branch/worktree naming both remedies', () => {
  const a = COMPLETE(); delete a.runId
  const missing = checkArgs(extractArgsFields(templateSrc), a)
  const row = missing.find(m => m.includes('tasks[t1].worktree'))
  assert.ok(row, `tasks[t1].worktree flagged when runId is absent — got ${JSON.stringify(missing)}`)
  // Both remedies, asserted separately — an alternation would pass with either half missing.
  assert.match(row, /supply it explicitly/, 'the message names the explicit-path remedy')
  assert.match(row, /worktreeRoot \+ runId \+ phase\.id/, 'the message names the full derivation-input remedy')
})

test('checkArgs: a bare top-level derivation input is required only while some task still needs derivation', () => {
  // The shipped template never interpolates the trio bare into a pt span, so this gate is
  // exercised against a SYNTHETIC template that does (the defensive branch stays covered).
  const src = [
    'const runId = A.runId',
    'const a = pt`run ${runId} / task ${task.id} at ${task.worktree} on ${task.branch}`',
  ].join('\n')
  const fields = extractArgsFields(src)
  assert.ok(fields.includes('runId'), `synthetic template requires bare runId — got ${JSON.stringify(fields)}`)
  const base = () => ({ phase: { id: 3 }, tasks: [{ id: 't1', branch: 'war/x/t1', worktree: '/abs/t1' }] })
  assert.deepEqual(checkArgs(fields, base()), [],
    'all tasks explicit ⇒ the absent derivation input is not demanded')
  const a = base(); delete a.tasks[0].worktree
  const missing = checkArgs(fields, a)
  assert.ok(missing.some(m => m === 'runId is missing'), `a task needing derivation demands the input — got ${JSON.stringify(missing)}`)
})

test('checkArgs: explicit per-task branch+worktree satisfy without the derivation trio', () => {
  const a = COMPLETE()
  delete a.planSlug; delete a.runId; delete a.worktreeRoot
  a.tasks[0].branch = 'war/x/p3-t1'; a.tasks[0].worktree = '/abs/wt/run-1/p3-t1'
  assert.deepEqual(checkArgs(extractArgsFields(templateSrc), a), [],
    'the hand-patched-DAG escape hatch stays legal')
})

test('checkArgs: a zero-task launch needs no plan and no task fields (ratified shapes stay legal)', () => {
  const a = COMPLETE(); a.tasks = []; delete a.plan
  assert.deepEqual(checkArgs(extractArgsFields(templateSrc), a), [],
    'zero-task launch passes with phase fields alone')
})

test('checkArgs: a missing tasks[].title is named per task', () => {
  const a = COMPLETE(); delete a.tasks[0].title
  const missing = checkArgs(extractArgsFields(templateSrc), a)
  assert.ok(missing.some(m => m.includes('tasks[t1].title')), `names tasks[t1].title — got ${JSON.stringify(missing)}`)
})

test('checkArgs: exempt fields (plan.gate, tasks[].doneWhen, phase.epicIssue) are never required', () => {
  const a = COMPLETE()
  delete a.plan.gate // composed at the gate composition point
  const missing = checkArgs(extractArgsFields(templateSrc), a)
  assert.ok(!missing.some(m => m.includes('plan.gate') || m.includes('doneWhen') || m.includes('epicIssue')),
    `no exempt field is demanded — got ${JSON.stringify(missing)}`)
})

// ---------------------------------------------------------------------------
// CLI contract: exit 0 complete / 1 naming the missing field / 2 on read error
// ---------------------------------------------------------------------------

const runCli = (argv, input) => spawnSync(process.execPath, [CLI, ...argv], { input, encoding: 'utf8' })

test('CLI: complete args on stdin exit 0, claiming only the interpolation surface', () => {
  const r = runCli([], JSON.stringify(COMPLETE()))
  assert.equal(r.status, 0, `exit 0 on complete args — stderr: ${r.stderr}`)
  assert.match(r.stdout, /dispatch-complete/, 'stdout confirms completeness')
  assert.match(r.stdout, /entry validation still applies/,
    'the success line scopes the claim — the preflight never vouches for the fallback-guarded entry fields')
})

test('CLI: a symlinked invocation still RUNS the floor (repo-canonical realpath main guard)', () => {
  // The retired file:// string-build main guard made a symlinked invocation exit 0 having checked
  // NOTHING — the worst failure mode for a floor. Spawn through a symlink and prove the floor ran.
  const dir = mkdtempSync(join(tmpdir(), 'aac-link-'))
  try {
    const link = join(dir, 'aac-link.mjs')
    symlinkSync(CLI, link)
    const ok = spawnSync(process.execPath, [link], { input: JSON.stringify(COMPLETE()), encoding: 'utf8' })
    assert.equal(ok.status, 0, `symlinked run with complete args exits 0 — stderr: ${ok.stderr}`)
    assert.match(ok.stdout, /dispatch-complete/, 'the floor actually ran and certified (not a silent no-op exit 0)')
    const a = COMPLETE(); delete a.phase.workingBranch
    const bad = spawnSync(process.execPath, [link], { input: JSON.stringify(a), encoding: 'utf8' })
    assert.equal(bad.status, 1, `symlinked run with incomplete args exits 1 — stderr: ${bad.stderr}`)
    assert.match(bad.stderr, /phase\.workingBranch/, 'the symlinked floor names the missing field')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI: a readable template yielding ZERO interpolations is refused as a tooling error (exit 2), never certified', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-empty-'))
  try {
    const empty = join(dir, 'not-the-template.js')
    writeFileSync(empty, '// readable, but not a workflow template\n')
    const r = runCli(['--template', empty], JSON.stringify(COMPLETE()))
    assert.equal(r.status, 2, `exit 2 on a zero-field template — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /ZERO fallback-free interpolations/, 'stderr names the vacuous extraction')
    assert.match(r.stderr, /refusing to certify/, 'the refusal is explicit — never a silent floor pass')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI: a launch omitting a fallback-free field exits 1 naming the field, before any dispatch', () => {
  const a = COMPLETE(); delete a.phase.workingBranch
  const r = runCli([], JSON.stringify(a))
  assert.equal(r.status, 1, `exit 1 on a missing field — stderr: ${r.stderr}`)
  assert.match(r.stderr, /phase\.workingBranch/, 'stderr names the missing field')
})

test('CLI: args file positional works the same as stdin', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-'))
  try {
    const a = COMPLETE(); delete a.phase.title
    const f = join(dir, 'args.json')
    writeFileSync(f, JSON.stringify(a))
    const r = runCli([f])
    assert.equal(r.status, 1, 'exit 1 via file input')
    assert.match(r.stderr, /phase\.title/, 'stderr names the missing field')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI: unparseable args JSON is a READ error (exit 2), never a floor status', () => {
  const r = runCli([], '{not json')
  assert.equal(r.status, 2, `exit 2 on unparseable args — stderr: ${r.stderr}`)
  assert.match(r.stderr, /not valid JSON/, 'stderr names the parse failure')
})

test('CLI: a non-object args value (array/scalar) is exit 2, never "missing field"', () => {
  const r = runCli([], '[1,2]')
  assert.equal(r.status, 2, 'exit 2 on array args')
  assert.match(r.stderr, /must be a JSON object/, 'stderr names the shape failure')
})

test('CLI: an unreadable template path is exit 2 with the path named', () => {
  const r = runCli(['--template', '/nonexistent/tpl.js'], JSON.stringify(COMPLETE()))
  assert.equal(r.status, 2, 'exit 2 on unreadable template')
  assert.match(r.stderr, /cannot read template \/nonexistent\/tpl\.js/, 'stderr names the template path')
})

test('CLI: an unreadable args file path is exit 2 with the path named', () => {
  const r = runCli(['/nonexistent/args.json'])
  assert.equal(r.status, 2, 'exit 2 on unreadable args file')
  assert.match(r.stderr, /cannot read args \/nonexistent\/args\.json/, 'stderr names the args path')
})

test('CLI: an unknown flag is refused loudly in stdin mode (default-deny, both input modes)', () => {
  const r = runCli(['--bogus'], JSON.stringify(COMPLETE()))
  assert.equal(r.status, 2, 'exit 2 on unknown flag')
  assert.match(r.stderr, /unknown flag --bogus/, 'stderr names the refused flag')
})

test('CLI: an unknown flag is refused in file mode too (never silently dropped)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-'))
  try {
    const f = join(dir, 'args.json')
    writeFileSync(f, JSON.stringify(COMPLETE()))
    const r = runCli([f, '--bogus'])
    assert.equal(r.status, 2, 'exit 2 on unknown flag beside a file positional')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI: a surplus second positional is refused (exit 2), never silently ignored', () => {
  const r = runCli(['a.json', 'b.json'])
  assert.equal(r.status, 2, 'exit 2 on surplus positional')
  assert.match(r.stderr, /unexpected extra argument/, 'stderr names the surplus token')
})

// ---------------------------------------------------------------------------
// Boundary-seat warning (#2545 part 3): warn, never refuse
// ---------------------------------------------------------------------------
const SONNET = { auditor: { model: 'sonnet', effort: 'high', high: { model: 'opus', effort: 'default' } } }
const btask = (over) => ({ id: 't1', title: 'T', planSlice: 's', roster: [{ lens: 'correctness' }], files: ['src/app.js'], ...over })
const warnsFor = (task, agents = SONNET) => boundaryWarnings({ agents, tasks: [task] })

test('boundaryWarnings: each boundary signal with no opus seat warns once and names the task and the signal', () => {
  for (const [task, signal] of [
    [btask({ roster: [{ lens: 'security' }] }), /security seat/],
    [btask({ files: ['db/migrations/0042_keys.sql'] }), /db\/migrations\/0042_keys\.sql/],
    [btask({ files: ['server/auth/session.ts'] }), /server\/auth\/session\.ts/],
    [btask({ files: ['lib/oauth-client.js'] }), /oauth-client/],
    [btask({ files: ['src/authenticate.js'] }), /authenticate\.js/],
    [btask({ files: ['api/authorize.ts'] }), /authorize\.ts/],
    [btask({ files: ['lib/oauth2/client.js'] }), /oauth2/],
    [btask({ files: ['src/authMiddleware.ts'] }), /authMiddleware\.ts/],
    [btask({ files: ['src/userAuth.ts'] }), /userAuth\.ts/],
    [btask({ files: ['components/withAuth.tsx'] }), /withAuth\.tsx/],
    [btask({ files: ['api/unauthorized.ts'] }), /unauthorized\.ts/],
    [btask({ files: ['hooks/validate-auditor-git.sh'] }), /validate-auditor-git\.sh/],
    [btask({ files: ['.gitmodules'] }), /\.gitmodules/],
    [btask({ files: ['.gitignore'] }), /\.gitignore/],
    [btask({ files: ['.gitattributes'] }), /\.gitattributes/],
    [btask({ files: ['src/GitService.ts'] }), /GitService\.ts/],
    [btask({ files: ['lib/gitClient.js'] }), /gitClient\.js/],
    [btask({ files: ['src/MyOAuth.ts'] }), /MyOAuth\.ts/],
  ]) {
    const w = warnsFor(task)
    assert.equal(w.length, 1, `one warning for ${JSON.stringify(task.files)} / ${JSON.stringify(task.roster)}`)
    assert.match(w[0], /task t1/)
    assert.match(w[0], signal)
  }
})

test('boundaryWarnings: silent when a seat resolves to opus or above, or when the task has no signal', () => {
  const sec = { roster: [{ lens: 'security', tier: 'high' }] }
  assert.deepEqual(warnsFor(btask(sec)), [], 'a high-tier seat resolves to opus')
  assert.deepEqual(warnsFor(btask({ roster: [{ lens: 'security' }, { lens: 'correctness', model: 'fable' }] })), [], 'a fable seat ranks above opus')
  assert.deepEqual(warnsFor(btask({ roster: [{ lens: 'security' }] }), { auditor: { model: 'opus', effort: 'default' } }), [], 'an opus base tier covers a seat with no tier')
  assert.deepEqual(warnsFor(btask({ roster: [{ lens: 'security' }] }), { auditor: { model: 'sonnet', effort: 'high', low: { model: 'opus', effort: 'default' } } }), [], 'an opus low tier covers a seat with no tier')
  assert.deepEqual(warnsFor(btask({ files: ['docs/authoring-guide.md', 'AUTHORS.md', 'docs/author.md', 'docs/coAuthors.md', 'src/GitHubBadge.tsx', 'src/gitHubApi.ts', 'src/legitScore.js', 'src/DigitalClock.ts', 'src/digit.js', 'README.md'] })), [], 'author, authoring and digit are not boundary words')
  assert.deepEqual(warnsFor(btask()), [], 'no signal, no warning')
  assert.equal(warnsFor(btask({ roster: [{ lens: 'security', tier: 'high' }] }), { auditor: { model: 'sonnet', effort: 'high', high: { model: 'sonnet', effort: 'high' } } }).length, 1,
    'a high tier below opus does not cover the floor')
  assert.deepEqual(boundaryWarnings({ tasks: [] }), [], 'a zero-task launch is silent')
  assert.deepEqual(warnsFor(btask({ roster: [{ lens: 'security', tier: 'high' }] }), { auditor: { model: 'sonnet', effort: 'high' } }), [],
    'an absent high block resolves to the DEFAULTS high model (opus), as spawnSeat resolves it')
  assert.equal(warnsFor(btask({ roster: [{ lens: 'security', tier: 'high' }] }), { auditor: { model: 'sonnet', effort: 'high', high: { model: 'haiku', effort: 'high' } } }).length, 1,
    'the clamp lifts a high tier only to the base model, so a sonnet base still warns')
  assert.deepEqual(warnsFor(btask({ roster: [{ lens: 'security', tier: 'high' }] }), { auditor: { model: 'fable', effort: 'default', high: { model: 'sonnet', effort: 'high' } } }), [],
    'a high tier below a fable base resolves to fable (the #2534 clamp), as spawnSeat resolves it')
})

test('CLI: a boundary warning goes to stderr and keeps exit 0 (warn, never refuse)', () => {
  const args = { ...COMPLETE(), agents: SONNET, tasks: [btask({ roster: [{ lens: 'security' }] })] }
  const r = runCli([], JSON.stringify(args))
  assert.equal(r.status, 0, 'the warning never changes the exit code')
  assert.match(r.stderr, /warning: task t1 .*security seat/, 'stderr carries the warning')
  assert.match(r.stdout, /dispatch-complete/, 'the launch still certifies')
  const quiet = runCli([], JSON.stringify({ ...args, tasks: [btask({ roster: [{ lens: 'security', tier: 'high' }] })] }))
  assert.equal(quiet.status, 0)
  assert.doesNotMatch(quiet.stderr, /warning/, 'an opus seat leaves stderr clean')
})

// ---------------------------------------------------------------------------
// Task routing fields (#2534 D11, D30, D31, D36): class, workerTier and the opus floor
// ---------------------------------------------------------------------------
const routedCli = (task, over = {}) => runCli([], JSON.stringify({ ...COMPLETE(), agents: SONNET, tasks: [btask(task)], ...over }))

// D11: drop the class arm in boundaryWarnings and the routine stamp is silent → red.
test('boundary signal stamped routine warns', () => {
  const w = warnsFor(btask({ class: 'routine', files: ['server/auth/session.ts'], roster: [{ lens: 'security', tier: 'high' }] }))
  assert.equal(w.length, 1, 'one warning: the opus seat covers the seat floor, so only the routine stamp warns')
  assert.match(w[0], /task t1 .*session\.ts.*class 'routine'/)
  assert.deepEqual(warnsFor(btask({ class: 'routine' })), [], 'a routine task with no boundary signal is silent')
  assert.deepEqual(warnsFor(btask({ class: 'boundary', files: ['server/auth/session.ts'], roster: [{ lens: 'security', tier: 'high' }] })), [], 'a boundary stamp is silent')
  const r = routedCli({ class: 'routine', files: ['server/auth/session.ts'], roster: [{ lens: 'security', tier: 'high' }] })
  assert.equal(r.status, 0, `a warning never refuses — stderr: ${r.stderr}`)
  assert.match(r.stderr, /warning: task t1 .*class 'routine'/)
  assert.equal(routedCli({ class: 'urgent' }).status, 1, 'a class outside routine|boundary is refused')
  assert.equal(routedCli({}).status, 0, 'an absent class never trips the floor')
})

// Plan 2026-12-30-steer-a-running-phase D29. The End-state check greps the prefix `note-key: `.
test('note-key: a launch with a notes file and no key is refused, and neither field is required', () => {
  const cli = over => runCli([], JSON.stringify({ ...COMPLETE(), ...over })), notesFile = '/r/runs/x/0a1b2c3d.notes'
  for (const noteKey of [undefined, null, '', ' ', 7]) {
    const r = cli({ notesFile, noteKey })
    assert.equal(r.status, 1, String(noteKey))
    assert.match(r.stderr, /notesFile is set and noteKey is not/)
  }
  for (const over of [{ notesFile, noteKey: 'ab' }, {}, { notesFile: '' }, { noteKey: 'ab' }]) {
    const r = cli(over)
    assert.equal(r.status, 0, JSON.stringify(over) + r.stderr)
  }
})

// D31: drop the lite arm in routingRefusals and the uncovered lite task certifies → red.
test('worker tier — a lite task with no high seat is refused', () => {
  const r = routedCli({ workerTier: 'lite', roster: [{ lens: 'correctness' }, { lens: 'security', model: 'sonnet' }] })
  assert.equal(r.status, 1, `exit 1 — stderr: ${r.stderr}`)
  assert.match(r.stderr, /tasks\[t1\] is stamped workerTier 'lite' .*no seat on tier 'high'/)
  assert.equal(routedCli({ workerTier: 'lite', roster: [{ lens: 'correctness', tier: 'high' }] }).status, 0, 'a tier-high seat covers a lite task')
  assert.equal(routedCli({ workerTier: 'lite', roster: [{ lens: 'correctness', model: 'opus' }] }).status, 0, 'an explicit opus seat covers a lite task')
})

// D31: drop the workerTier arm in boundaryWarnings and the lite stamp is silent → red.
test('worker tier — a boundary-signal task stamped lite warns', () => {
  const w = warnsFor(btask({ workerTier: 'lite', files: ['hooks/validate-auditor-git.sh'], roster: [{ lens: 'correctness', tier: 'high' }] }))
  assert.equal(w.length, 1)
  assert.match(w[0], /task t1 .*validate-auditor-git\.sh.*workerTier 'lite'/)
  assert.deepEqual(warnsFor(btask({ workerTier: 'lite', files: ['docs/guide.md'], roster: [{ lens: 'correctness', tier: 'high' }] })), [], 'a lite task with no boundary signal is silent')
})

// D30: drop the workerTier value check and the unknown tier certifies → red.
test('worker tier — an unknown workerTier is refused', () => {
  const r = routedCli({ workerTier: 'docs', roster: [{ lens: 'correctness', tier: 'high' }] })
  assert.equal(r.status, 1, `exit 1 — stderr: ${r.stderr}`)
  assert.match(r.stderr, /tasks\[t1\]\.workerTier must be 'lite' when present \(got "docs"\)/)
  assert.equal(routedCli({ roster: [{ lens: 'correctness' }] }).status, 0, 'an absent workerTier never trips the floor')
})

// D36: drop the opusFloor arm and the all-sonnet roster certifies under a set floor → red.
test('opus floor — a set floor refuses a task with no opus seat', () => {
  const r = routedCli({ roster: [{ lens: 'correctness' }, { lens: 'security', model: 'sonnet' }] }, { routing: { opusFloor: true } })
  assert.equal(r.status, 1, `exit 1 — stderr: ${r.stderr}`)
  assert.match(r.stderr, /tasks\[t1\]: routing\.opusFloor is true/, 'the refusal names the task and the key')
})

test('opus floor — an absent floor admits an all-sonnet roster', () => {
  for (const over of [{}, { routing: {} }, { routing: { opusFloor: false } }]) {
    const r = routedCli({ roster: [{ lens: 'correctness' }, { lens: 'security', model: 'sonnet' }] }, over)
    assert.equal(r.status, 0, `${JSON.stringify(over)}: exit 0 — stderr: ${r.stderr}`)
  }
})

test('opus floor — a set floor admits a tier-high seat', () => {
  const r = routedCli({ roster: [{ lens: 'correctness' }, { lens: 'security', tier: 'high' }] }, { routing: { opusFloor: true } })
  assert.equal(r.status, 0, `exit 0 — stderr: ${r.stderr}`)
  assert.equal(routedCli({ roster: [{ lens: 'correctness', model: 'fable' }] }, { routing: { opusFloor: true } }).status, 0, 'a model above opus meets the floor too')
})

// ---------------------------------------------------------------------------
// Tokenizer: comments and strings outside spans open no span (#1775); bracket chains (#1760)
// ---------------------------------------------------------------------------

test('ptSpanRanges: a pt backtick inside a string or comment opens no span', () => {
  const src = [
    "const s1 = 'a pt`${x.y}` in a string'",
    'const s2 = "pt`${x.z}` in a double-quoted string"',
    '// pt`${c.d}` in a line comment',
    '/* pt`${e.f}` in a block comment */',
    // A regex literal holding a quote and a backtick: a skipper that reads the quote as a string
    // opener swallows the real span after it, and one that reads the backtick opens a phantom template.
    "const re = /['`]pt/g; const real = pt`${ok.chain}`",
    'const s3 = `plain pt`',
    'const tail = pt`${ok.tail}`',
  ].join('\n')
  const spans = ptSpanRanges(src)
  assert.deepEqual(spans.map((s) => s.text), ['${ok.chain}', '${ok.tail}'], `only the two real spans open — got ${JSON.stringify(spans.map((s) => s.text))}`)
  assert.deepEqual([...extractInterpolations(src).keys()], ['ok.chain', 'ok.tail'])
  assert.equal(src.slice(spans[0].start, spans[0].end), 'pt`${ok.chain}`', 'the real span keeps its exact offsets')
})

test('extractInterpolations: bracket-indexed chain is censused', () => {
  const src = 'const { tasks } = A\nconst a = pt`first task ${tasks[0].id} and ${tasks[12].title}`'
  const chains = extractInterpolations(src)
  assert.ok(chains.has('tasks[0].id') && chains.has('tasks[12].title'), `bracket chains are censused — got ${JSON.stringify([...chains.keys()])}`)
  const fields = extractArgsFields(src)
  assert.ok(fields.includes('tasks[].id') && fields.includes('tasks[].title'), `tasks[N].x maps to tasks[].x — got ${JSON.stringify(fields)}`)
  assert.ok(!fields.some((f) => /\[\d+\]/.test(f)), 'no index survives into a field name')
  assert.ok(!chains.has('tasks[x].id') && !extractInterpolations('pt`${tasks[i].id}`').size, 'a non-digit index is not a pure chain')
})

test('CLI --template: EMBEDDED_ARGS prose leaves the field set unchanged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-embedded-'))
  try {
    const args = { ...COMPLETE(), adjudications: ['x: keep the row form, never pt`${plan.zzz}` prose'] }
    const argsFile = join(dir, 'args.json')
    writeFileSync(argsFile, JSON.stringify(args))
    const st = spawnSync(process.execPath, [join(here, 'stage-workflow.mjs'), join(here, 'workflow-template.js'), join(dir, 'staged'), 'x', '3', '--args', argsFile], { encoding: 'utf8' })
    assert.equal(st.status, 0, `the stager writes the staged copy — stderr: ${st.stderr}`)
    const stagedPath = st.stdout.trim()
    const staged = readFileSync(stagedPath, 'utf8')
    // The args ride the args sibling script beside the staged copy (D38); the staged copy carries
    // only the EMBEDDED_ARGS loader line, so the prose is read from the sibling.
    const sibling = readFileSync(stagedPath.replace(/\.js$/, '.args.js'), 'utf8')
    assert.ok(staged.includes('let EMBEDDED_ARGS = ') && !staged.includes('pt`${plan.zzz}`'), 'the staged copy carries the EMBEDDED_ARGS loader and none of the args prose')
    assert.ok(sibling.includes('pt`${plan.zzz}`'), 'the fixture writes the pt-backtick prose into the args sibling')
    assert.deepEqual(extractArgsFields(sibling), [], 'the prose inside the sibling\'s JSON string opens no pt span')
    const fields = extractArgsFields(staged)
    assert.deepEqual(fields, extractArgsFields(templateSrc), `the staged field set equals the shipped one — got ${JSON.stringify(fields)}`)
    assert.ok(!fields.includes('plan.zzz'), 'the phantom plan.zzz from the args prose is not a field')
    const r = runCli(['--template', stagedPath], JSON.stringify(args))
    assert.equal(r.status, 0, `the staged copy certifies the same args — stderr: ${r.stderr}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// ---------------------------------------------------------------------------
// Provenance mirror (#1896): the preflight runs the template's own floor code
// ---------------------------------------------------------------------------

const SLUG = '2026-11-08-args-floor'
const PLAN_FILE = `docs/plans/${SLUG}.md`
const PROV = (over = {}) => ({ ...COMPLETE(), planSlug: SLUG, plan: { file: PLAN_FILE, gate: 'make gate' }, ...over })
const STAMP_LINE = /at its ledger source/

test('provenance mirror: token-less adjudication string row exits 1 naming args.adjudications', () => {
  const r = runCli([], JSON.stringify(PROV({ adjudications: ['use the faster approach everywhere'] })))
  assert.equal(r.status, 1, `exit 1 on a token-less row — stderr: ${r.stderr}`)
  assert.match(r.stderr, /args\.adjudications/, 'stderr names the refused surface')
  assert.match(r.stderr, /\[args, floor\]/, 'stderr carries the token list verbatim from the template')
  assert.match(r.stderr, /refused at entry \(#1413\)/, 'the template refusal is printed verbatim')
  const stampLines = r.stderr.split('\n').filter((l) => STAMP_LINE.test(l))
  assert.equal(stampLines.length, 1, `exactly one stderr line tells the Lead to stamp the row at its ledger source — got ${JSON.stringify(stampLines)}`)
  assert.match(stampLines[0], /not the launch copy/, 'the one line names the launch copy as the wrong place')
})

test('provenance mirror: planFile-stamped row exits 0', () => {
  const r = runCli([], JSON.stringify(PROV({ adjudications: [{ why: 'use the faster approach everywhere', planFile: PLAN_FILE }] })))
  assert.equal(r.status, 0, `exit 0 on the stamped row — stderr: ${r.stderr}`)
  assert.match(r.stdout, /dispatch-complete/)
  assert.doesNotMatch(r.stderr, STAMP_LINE, 'no stamp line on a pass')
})

test('provenance remedy: a foreign-stamped adjudication row is dropped, never restamped with the run planFile', () => {
  const r = runCli([], JSON.stringify(PROV({ adjudications: [{ why: 'use the args floor approach', planFile: 'docs/plans/2026-01-01-other-plan.md' }] })))
  assert.equal(r.status, 1, `exit 1 on a foreign stamp — stderr: ${r.stderr}`)
  assert.match(r.stderr, /provenance stamp naming a foreign plan/, 'the template refusal is the foreign-stamp arm')
  const stampLines = r.stderr.split('\n').filter((l) => STAMP_LINE.test(l))
  assert.equal(stampLines.length, 1, `exactly one remedy line — got ${JSON.stringify(stampLines)}`)
  assert.match(stampLines[0], /not the launch copy/)
  assert.match(stampLines[0], /drop the foreign args\.adjudications row, never restamp it/, 'the remedy drops the foreign row')
  assert.ok(!stampLines[0].includes(`planFile: ${PLAN_FILE}`), `the remedy never tells the Lead to stamp the row with the run's own planFile — got ${stampLines[0]}`)
  const id = runCli([], JSON.stringify(PROV({ backstops: ['see docs/plans/2026-01-01-other-plan.md for the args floor'] })))
  assert.equal(id.status, 1, `exit 1 on a foreign docs/plans id — stderr: ${id.stderr}`)
  assert.match(id.stderr, /foreign docs\/plans identifier/, 'the template refusal is the foreign-id arm')
  const idLine = id.stderr.split('\n').find((l) => STAMP_LINE.test(l)) || ''
  assert.match(idLine, /drop the foreign args\.backstops row, never restamp it/, 'the foreign-id arm also drops the row')
  assert.ok(!idLine.includes('planFile:'), `no planFile stamp remedy on the foreign-id arm — got ${idLine}`)
})

test('provenance remedy: an End-state change of another plan is refused before the launch, and one of this plan passes', () => {
  const row = (planFile) => ({ ordinal: 2, oldText: 'old', newText: 'new', planCommit: 'c'.repeat(40), planFile })
  const foreign = runCli([], JSON.stringify(PROV({ endStateChanges: [row(PLAN_FILE), row('docs/plans/2026-01-01-other-plan.md')] })))
  assert.equal(foreign.status, 1, `exit 1 on a foreign stamp — stderr: ${foreign.stderr}`)
  assert.match(foreign.stderr, /args\.endStateChanges carries a planFile provenance stamp naming a foreign plan/)
  assert.match(foreign.stderr, /drop the foreign args\.endStateChanges row, never restamp it/)
  for (const endStateChanges of [[row(PLAN_FILE)], [], null]) {
    const own = runCli([], JSON.stringify(PROV({ endStateChanges })))
    assert.equal(own.status, 0, `a row of this plan passes — stderr: ${own.stderr}`)
  }
})

test('provenance remedy: each own-token arm names its own stamp field, in one line', () => {
  const r = runCli([], JSON.stringify(PROV({ intent: 'ship it quickly', backstops: ['run the slow suite nightly'], ruledAsks: ['use the faster approach'] })))
  assert.equal(r.status, 1, `exit 1 on three token-less surfaces — stderr: ${r.stderr}`)
  const stampLines = r.stderr.split('\n').filter((l) => STAMP_LINE.test(l))
  assert.equal(stampLines.length, 1, `exactly one remedy line — got ${JSON.stringify(stampLines)}`)
  const line = stampLines[0]
  assert.ok(line.includes(`end args.intent with its own line (source: ${PLAN_FILE}) when its text comes from that plan, or (operator answer for ${PLAN_FILE}) when the operator gave it`), `intent takes the source line or the answer line — got ${line}`)
  assert.ok(line.includes(`stamp each refused args.backstops row with planFile: ${PLAN_FILE}`), `backstops take the planFile stamp — got ${line}`)
  assert.ok(line.includes(`set each refused args.ruledAsks row's planSlug field to ${SLUG}`), `ruledAsks take the planSlug field — got ${line}`)
  assert.doesNotMatch(line, /args\.ruledAsks row with planFile/, 'the planFile remedy never names a planSlug-stamped surface')
  assert.doesNotMatch(line, /drop the foreign/, 'no foreign arm fired')
})

// #2655: a plan's own intent can hold no word of the plan's name. The source line carries the plan path,
// which passes the own-token floor, so the preflight checks the claim against plan.file.
test('intent source line: the plan\'s own intent launches, and text the plan does not hold is refused (#2655)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-intent-'))
  try {
    const section = "## Commander's Intent\n\n**Purpose:** a learner talks with a partner.\n\n1. The learner hears a reply within\n   two seconds."
    mkdirSync(join(dir, 'docs/plans'), { recursive: true })
    writeFileSync(join(dir, PLAN_FILE), `# Tutor\n\n${section}\n\n## Build order\n`.replace(/\n/g, '\r\n'))
    const run = (intent, over = {}) => runCli([], JSON.stringify(PROV({ mainCheckout: dir, intent, ...over })))
    const bare = run(section)
    assert.equal(bare.status, 1, `an unstamped intent with no slug word still refuses — stderr: ${bare.stderr}`)
    // The line is built from the Lead's own instruction, so a reworded SKILL.md step reds here.
    const skill = readFileSync(join(here, '../SKILL.md'), 'utf8')
    const lineOf = (re) => { const m = re.exec(skill); assert.ok(m, `SKILL.md step 1 holds ${re}`); return m[1].replace('<plan.file>', PLAN_FILE) }
    const sourceLine = lineOf(/\*\*verbatim\*\*, end it with its own line `(\([^`]*\))`/)
    const answerLine = lineOf(/transcribe the operator's answer, ended with its own line `(\([^`]*\))`/)
    const own = run(`${section}\n\n${sourceLine}`)
    assert.equal(own.status, 0, `the plan's own section passes, CRLF plan included — stderr: ${own.stderr}`)
    for (const [name, text] of [['text from another plan', '## Commander\'s Intent\n\n**Purpose:** cut the bill.'], ['a source line with no text', '']]) {
      for (const sep of ['\n\n', ' ']) {
        const r = run(`${text}${sep}(source: ${PLAN_FILE})`)
        assert.equal(r.status, 1, `${name} refuses — stderr: ${r.stderr}`)
        assert.match(r.stderr, /args\.intent names .* as its source, but plan\.file does not hold its text/)
        assert.match(r.stderr, /never put this line under text from another plan/)
      }
    }
    // Each spelling of the line is a claim: decoration around it never skips the compare.
    const foreign = '**Purpose:** cut the bill.'
    for (const text of [`${foreign}\n\n\`${sourceLine}\``, `${foreign}\n\n${sourceLine}.`, `${sourceLine}\n\n${foreign}`, `${foreign}\n\n(Source:${PLAN_FILE})`]) {
      const r = run(text)
      assert.equal(r.status, 1, `another plan's text refuses under ${JSON.stringify(text)} — stderr: ${r.stderr}`)
      assert.match(r.stderr, /plan\.file does not hold its text/)
    }
    for (const text of [`${section}\n\n\`${sourceLine}\``, `${sourceLine}\n\n${section}`]) assert.equal(run(text).status, 0, `the plan's own section passes under ${JSON.stringify(text)}`)
    // Quadratic backtracking took 6.7 s on this input.
    const began = performance.now()
    assert.equal(aac.checkIntentSource('a b\n\n(source: x)', 'a' + ' '.repeat(64000) + 'b'), null, 'a long run of spaces folds')
    assert.ok(performance.now() - began < 2000, 'a long run of spaces in the plan costs linear time')
    // An operator answer stands in for a missing intent section, never for one the plan has.
    const answer = `Ship the tutor.\n\n${answerLine}`
    const beside = run(answer)
    assert.equal(beside.status, 1, `the plan has its own intent section — stderr: ${beside.stderr}`)
    assert.match(beside.stderr, /plan\.file has its own intent section/)
    const bareDir = join(dir, 'bare')
    mkdirSync(join(bareDir, 'docs/plans'), { recursive: true })
    writeFileSync(join(bareDir, PLAN_FILE), '# Tutor\n\n## Build order\n')
    const answered = run(answer, { mainCheckout: bareDir })
    assert.equal(answered.status, 0, `a plan with no intent section takes the operator's answer — stderr: ${answered.stderr}`)
    for (const text of [`${section}\n\n${sourceLine}`, answer]) assert.equal(run(text, { mainCheckout: join(dir, 'absent') }).status, 2, 'an unreadable plan is a tooling error, never a pass')
    // ADR 0059: a linked worktree launch keeps mainCheckout = $MAIN, and the plan can be only in the launch checkout.
    const fromLaunch = spawnSync(process.execPath, [CLI], { cwd: dir, encoding: 'utf8', input: JSON.stringify(PROV({ mainCheckout: join(dir, 'absent'), intent: `${section}\n\n${sourceLine}` })) })
    assert.equal(fromLaunch.status, 0, `the launch checkout's plan is read first — stderr: ${fromLaunch.stderr}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('provenance remedy: a coordinate-less ruledAsks record takes the planSlug clause', () => {
  const r = runCli([], JSON.stringify(PROV({ ruledAsks: [{ title: 'use the faster approach', suggested_fix: 'go faster', ruling: 'accepted' }] })))
  assert.equal(r.status, 1, `exit 1 on a coordinate-less record — stderr: ${r.stderr}`)
  assert.match(r.stderr, /is missing required planSlug coordinate/, 'the template refusal is the coordinate-less arm')
  const stampLines = r.stderr.split('\n').filter((l) => STAMP_LINE.test(l))
  assert.equal(stampLines.length, 1, `exactly one remedy line — got ${JSON.stringify(stampLines)}`)
  assert.ok(stampLines[0].includes("set each refused args.ruledAsks row's planSlug field to"), `the planSlug clause — got ${stampLines[0]}`)
  assert.ok(!stampLines[0].includes('args.ruledAsks row with planFile'), 'never the planFile clause')
})

test('provenance remedy: the planSlug clause falls back to the plan.file basename, then the placeholder', () => {
  const p = ["workflow-template: args.ruledAsks contains none of the run's own plan-slug tokens [x] — a cross-plan args leak; refused at entry (#1413)"]
  const clause = (args) => aac.provenanceRemedies(p, args)[0]
  assert.equal(clause({ planSlug: SLUG, plan: { file: 'docs/plans/other.md' } }), `set each refused args.ruledAsks row's planSlug field to ${SLUG}`)
  assert.equal(clause({ plan: { file: PLAN_FILE } }), `set each refused args.ruledAsks row's planSlug field to ${SLUG}`)
  assert.equal(clause({ plan: { file: 'docs/plans/Some-Plan.MD' } }), "set each refused args.ruledAsks row's planSlug field to Some-Plan")
  assert.equal(clause({}), "set each refused args.ruledAsks row's planSlug field to the run plan slug")
})

test('provenance mirror: missing floor markers exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-nomarker-'))
  try {
    const tpl = join(dir, 'tpl.js')
    // A template with prompt interpolations (so the zero-field guard passes) but no floor markers.
    writeFileSync(tpl, templateSrc.split('\n').filter((l) => l.trim() !== 'const provenanceProblems = []').join('\n'))
    const r = runCli(['--template', tpl], JSON.stringify(PROV()))
    assert.equal(r.status, 2, `exit 2 when the markers are absent — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /const provenanceProblems = \[\]/, 'stderr names the missing marker')
    assert.throws(() => aac.provenanceProblems('const a = 1\n', PROV()), aac.PreflightToolingError, 'the export throws the tooling error class, never a refusal list')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('provenance mirror: runs on the stripped staged form', () => {
  const stripped = stripFullLineComments(templateSrc)
  assert.notEqual(stripped, templateSrc, 'the fixture really is the stripped form')
  for (const args of [
    PROV({ adjudications: ['use the faster approach everywhere'] }),
    PROV({ adjudications: [{ why: 'use the faster approach everywhere', planFile: PLAN_FILE }] }),
    PROV({ backstops: ['an args floor backstop'], intent: 'nothing that names the run' }),
    PROV(),
  ]) {
    assert.deepEqual(aac.provenanceProblems(stripped, args), aac.provenanceProblems(templateSrc, args), `same refusals and logs on both forms for ${JSON.stringify(args.adjudications ?? args.backstops ?? null)}`)
  }
  const dir = mkdtempSync(join(tmpdir(), 'aac-stripped-'))
  try {
    const tpl = join(dir, 'staged.js')
    writeFileSync(tpl, stripped)
    const bad = runCli(['--template', tpl], JSON.stringify(PROV({ adjudications: ['use the faster approach everywhere'] })))
    assert.equal(bad.status, 1, `the staged form refuses the token-less row — stderr: ${bad.stderr}`)
    assert.match(bad.stderr, /args\.adjudications/)
    const ok = runCli(['--template', tpl], JSON.stringify(PROV({ adjudications: [{ why: 'x', planFile: PLAN_FILE }] })))
    assert.equal(ok.status, 0, `the staged form passes the stamped row — stderr: ${ok.stderr}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('provenance mirror: copied bindings are byte-equal to the template', () => {
  const B = aac.FLOOR_BINDINGS
  assert.ok(Array.isArray(B), 'FLOOR_BINDINGS is exported')
  const constructs = [
    ['the destructure', /^const \{ phase: ph, plan, .*\} = A$/],
    ['intent', /^const intent = /],
    ['backstops', /^const backstops = /],
    ['the adjudications head', /^const adjudications = Array\.isArray\(A\.adjudications\)$/],
    ['the adjudications continuation', /^\? A\.adjudications\.filter\(.*\) : \[\]$/],
    ['planSlug', /^const planSlug = A\.planSlug$/],
  ]
  for (const [name, re] of constructs) assert.equal(B.filter((b) => re.test(b)).length, 1, `FLOOR_BINDINGS holds exactly one ${name} line`)
  const lines = templateSrc.split('\n').map((l) => l.replace(/^[ \t]+/, ''))
  for (const b of B) {
    assert.equal(b, b.replace(/^[ \t]+/, ''), 'an entry carries no leading whitespace')
    assert.equal(lines.filter((l) => l === b).length, 1, `the template holds exactly one line equal to ${JSON.stringify(b)}, leading whitespace stripped`)
  }
})

test('provenance mirror: the shipped slice is self-contained', () => {
  const rows = () => [
    'a prose string row with no own word',
    { why: 'an object row with no own word', check: 'true' },
    { why: 'an auto row', source: 'auto' },
    { why: 'a stamped row', planFile: PLAN_FILE },
  ]
  for (const args of [
    PROV({ intent: 'an intent that names the args floor', backstops: rows(), adjudications: rows() }),
    PROV({ intent: 'an intent with no own word', backstops: rows().slice(0, 2), adjudications: rows().slice(0, 1) }),
  ]) {
    let res
    assert.doesNotThrow(() => { res = aac.provenanceProblems(templateSrc, args) }, 'the slice reads no name it does not bind')
    assert.ok(Array.isArray(res.problems) && Array.isArray(res.logs), 'the result is a refusal list (maybe empty) and a log list')
  }
})

// The tooling arms of provenanceProblems past the marker check: a missing FLOOR_BINDINGS line, a
// slice that does not compile, a foreign throw from the slice, and a slice that yields no refusal
// list. Each must exit 2, never collapse into exit 1 or a pass.
const withTemplate = (name, edit, fn) => {
  const dir = mkdtempSync(join(tmpdir(), `aac-${name}-`))
  try {
    const tpl = join(dir, 'tpl.js')
    const src = edit(templateSrc)
    assert.notEqual(src, templateSrc, 'the fixture edit applied')
    writeFileSync(tpl, src)
    fn(tpl, src)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('provenance tooling: a missing FLOOR_BINDINGS line exits 2 naming the drift', () => {
  withTemplate('nobinding', (src) => src.split('\n').filter((l) => l.trim() !== 'const planSlug = A.planSlug').join('\n'), (tpl, src) => {
    const r = runCli(['--template', tpl], JSON.stringify(PROV()))
    assert.equal(r.status, 2, `exit 2 on a missing binding line — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /FLOOR_BINDINGS drift/, 'stderr names the FLOOR_BINDINGS drift')
    assert.match(r.stderr, /const planSlug = A\.planSlug/, 'stderr names the missing line')
    assert.throws(() => aac.provenanceProblems(src, PROV()), aac.PreflightToolingError)
  })
})

test('provenance tooling: a foreign throw in the slice exits 2 naming the ReferenceError', () => {
  withTemplate('foreign', (src) => src.split('\n').flatMap((l) => l.trim() === 'const provenanceProblems = []' ? [l, 'void zzUnbound'] : [l]).join('\n'), (tpl, src) => {
    const r = runCli(['--template', tpl], JSON.stringify(PROV()))
    assert.equal(r.status, 2, `exit 2 on a foreign throw — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /provenance floor slice threw ReferenceError/, 'stderr says the slice threw and names the ReferenceError')
    assert.match(r.stderr, /zzUnbound/, 'stderr names the unbound name')
    assert.throws(() => aac.provenanceProblems(src, PROV()), aac.PreflightToolingError)
  })
})

const afterFloorStart = (line) => (src) => src.split('\n').flatMap((l) => l.trim() === 'const provenanceProblems = []' ? [l, line] : [l]).join('\n')

test('provenance tooling: an uncompilable slice exits 2 naming the compile failure', () => {
  withTemplate('nocompile', afterFloorStart('{'), (tpl, src) => {
    const r = runCli(['--template', tpl], JSON.stringify(PROV()))
    assert.equal(r.status, 2, `exit 2 on an uncompilable slice — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /provenance floor slice does not compile: SyntaxError/, 'stderr says the slice does not compile and names the SyntaxError')
    assert.throws(() => aac.provenanceProblems(src, PROV()), aac.PreflightToolingError)
  })
})

test('provenance tooling: a slice that yields no refusal list exits 2', () => {
  withTemplate('nolist', afterFloorStart('return 0'), (tpl, src) => {
    const r = runCli(['--template', tpl], JSON.stringify(PROV()))
    assert.equal(r.status, 2, `exit 2 on a non-array slice result — stdout: ${r.stdout}; stderr: ${r.stderr}`)
    assert.match(r.stderr, /provenance floor slice did not yield its refusal list/, 'stderr names the missing refusal list')
    assert.throws(() => aac.provenanceProblems(src, PROV()), aac.PreflightToolingError)
  })
})

test('planDoneWhenBullets: a command on the line after an empty key keeps no leading space', () => {
  const plan = [
    '- Done when:',
    '  `node --test x.test.mjs`',
    '- Done when:',
    '  `` a `b` c ``',
    '- Done when:',
    '  echo plain',
    '- Done when: `on the key line`',
    '',
  ].join('\n')
  assert.deepEqual(aac.planDoneWhenBullets(plan), ['node --test x.test.mjs', 'a `b` c', 'echo plain', 'on the key line'])
})

// ---------------------------------------------------------------------------
// Command shapes (#2674, #2675), the dispatch-shape line (#2677), the Done-when compare (#2717)
// ---------------------------------------------------------------------------

test('check-shape: an unparsable End state check command exits 1 naming the row', () => {
  const a = COMPLETE()
  a.phase.endState = [{ condition: 'c1', check: "grep -q 'unterminated f && echo PASS-E1" }, { condition: 'c2', check: "grep -q 'ok' f && echo PASS-E2" }, 'a bare string row']
  const r = runCli([], JSON.stringify(a))
  assert.equal(r.status, 1, `exit 1 on an unparsable check — stderr: ${r.stderr}`)
  assert.match(r.stderr, /phase\.endState\[1\]\.check does not parse as shell: /, 'stderr names the row by its 1-based index')
  assert.doesNotMatch(r.stderr, /phase\.endState\[[23]\]/, 'the well-formed sibling and the bare-string row are not named')
  a.phase.endState.shift()
  assert.equal(runCli([], JSON.stringify(a)).status, 0, 'a launch whose checks all parse exits 0')
})

test('check-shape: a prose doneWhen exits 1 naming the task and the null remedy', () => {
  const a = COMPLETE()
  a.tasks = [{ ...a.tasks[0], doneWhen: 'None — release slot files' }, { id: 't2', title: 'Task two', planSlice: 's', doneWhen: null }]
  const r = runCli([], JSON.stringify(a))
  assert.equal(r.status, 1, `exit 1 on a prose doneWhen — stderr: ${r.stderr}`)
  assert.match(r.stderr, /tasks\[t1\]\.doneWhen is the plan's no-command arm/, 'stderr names the task')
  assert.match(r.stderr, /stage doneWhen: null, never the prose/, 'stderr names the null remedy')
  assert.doesNotMatch(r.stderr, /tasks\[t2\]/, 'the null sibling passes')
})

test('CLI exit 0: the dispatch-complete line names the two dispatch shapes', () => {
  const r = runCli([], JSON.stringify(COMPLETE()))
  assert.equal(r.status, 0, `exit 0 — stderr: ${r.stderr}`)
  const line = r.stdout.split('\n').find((l) => /dispatch-complete/.test(l))
  assert.ok(line, 'one stdout line certifies the launch')
  assert.match(line, /parsed object as the Workflow args/, 'the first shape')
  assert.match(line, /no args over an --args staged script/, 'the second shape')
  assert.match(line, /never a file path string/, 'the file path string is forbidden')
  assert.match(line, /file path/)
})

test('check-shape: a doneWhen one space off its plan Done when bullet exits 1 naming the task', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-donewhen-'))
  try {
    const wrapped = 'node --test a.test.mjs && echo PASS-1'
    const spaced = "grep -c -E '^  (a|b)' f"
    writeFileSync(join(dir, 'plan.md'), [
      '### Task t1 — first',
      '- Files: `a.mjs`',
      '- Done when: `node --test a.test.mjs &&',
      '  echo PASS-1` (the `PASS-1` token proves it)',
      '- deps: []',
      '',
      '### Task t2 — second',
      "- Done when: `grep -c -E '^  (a|b)' f`",
      '',
    ].join('\n'))
    assert.deepEqual(aac.planDoneWhenBullets(readFileSync(join(dir, 'plan.md'), 'utf8')), [wrapped, spaced], 'the intake rule joins soft wraps and keeps the code span body only')
    const a = COMPLETE()
    a.plan.file = 'plan.md'
    a.mainCheckout = dir
    a.tasks = [{ ...a.tasks[0], doneWhen: wrapped }, { id: 't2', title: 'Task two', planSlice: 's', doneWhen: "grep -c -E '^ (a|b)' f" }]
    const r = runCli([], JSON.stringify(a))
    assert.equal(r.status, 1, `exit 1 on the one-space form — stderr: ${r.stderr}`)
    assert.match(r.stderr, /tasks\[t2\]\.doneWhen equals no Done when bullet of plan\.md byte for byte — differs at byte 14 /, 'stderr names the task and the first differing byte')
    assert.match(r.stderr, /re-extract the command with its whitespace kept, never hand-edit the staged string/, 'stderr names the remedy')
    assert.doesNotMatch(r.stderr, /tasks\[t1\]/, 'the verbatim sibling is not named')
    a.tasks[1].doneWhen = spaced
    const ok = runCli([], JSON.stringify(a))
    assert.equal(ok.status, 0, `exit 0 once both strings equal their bullets — stderr: ${ok.stderr}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI refusal: a staged doneWhen string with plan.file absent exits 2', () => {
  const a = COMPLETE()
  delete a.plan.file
  a.tasks[0].doneWhen = 'true'
  const r = runCli([], JSON.stringify(a))
  assert.equal(r.status, 2, `exit 2 when plan.file is absent — stderr: ${r.stderr}`)
  assert.match(r.stderr, /plan\.file is absent/)
})

test('CLI refusal: an unparsable doneWhen outside the None arm exits 1 naming the task', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-dwparse-'))
  try {
    writeFileSync(join(dir, 'plan.md'), "- Done when: `echo 'open`\n")
    const a = COMPLETE()
    a.plan.file = 'plan.md'
    a.mainCheckout = dir
    a.tasks[0].doneWhen = "echo 'open"
    const r = runCli([], JSON.stringify(a))
    assert.equal(r.status, 1, `exit 1 on an unparsable doneWhen — stderr: ${r.stderr}`)
    assert.match(r.stderr, /tasks\[t1\]\.doneWhen does not parse as shell: /)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('CLI refusal: a plan with no Done when bullet exits 1 saying so', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-nobullet-'))
  try {
    writeFileSync(join(dir, 'plan.md'), '### Task t1 — first\n- Files: `a.mjs`\n')
    const a = COMPLETE()
    a.plan.file = 'plan.md'
    a.mainCheckout = dir
    a.tasks[0].doneWhen = 'true'
    const r = runCli([], JSON.stringify(a))
    assert.equal(r.status, 1, `exit 1 when the plan has no bullet — stderr: ${r.stderr}`)
    assert.match(r.stderr, /the plan has no Done when bullet/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('check-shape: a staged doneWhen with an unreadable plan file exits 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-noplan-'))
  try {
    const a = COMPLETE()
    a.plan.file = 'docs/plans/missing.md'
    a.mainCheckout = dir
    a.tasks[0].doneWhen = 'true'
    const r = runCli([], JSON.stringify(a))
    assert.equal(r.status, 2, `exit 2 on an unreadable plan — stderr: ${r.stderr}`)
    assert.ok(r.stderr.includes(join(dir, 'docs/plans/missing.md')), `stderr names the resolved path — got ${r.stderr}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// ---------------------------------------------------------------------------
// Plugin identity floor (#2495, D10): --prior-manifest on a sanctioned recovery relaunch
// ---------------------------------------------------------------------------
// The running plugin root is the CLI's own location, three directories up from skills/war/assets/,
// realpath'd; its version is that root's .claude-plugin/plugin.json version. Both are computed here
// from this test file's own path, independently of the CLI's code.
const RUNNING_ROOT = realpathSync(join(here, '..', '..', '..'))
const RUNNING_VERSION = JSON.parse(readFileSync(join(RUNNING_ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version
const RECOVERY = () => ({ ...COMPLETE(), recovery: { sanctioned: true } })
const withManifest = (manifest, fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'aac-manifest-'))
  try {
    const p = join(dir, 'manifest.json')
    writeFileSync(p, JSON.stringify(manifest))
    return fn(p, dir)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('prior-manifest (#2495): a version mismatch exits 1 and prints both versions', () => {
  withManifest({ runId: 'old', pluginRoot: RUNNING_ROOT, pluginVersion: '0.0.1-prior' }, (p) => {
    const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
    assert.equal(r.status, 1, `exit 1 on a version mismatch — stderr: ${r.stderr}`)
    assert.ok(r.stderr.includes('0.0.1-prior') && r.stderr.includes(RUNNING_VERSION), `stderr prints both versions — got ${r.stderr}`)
    assert.match(r.stderr, /--plugin-dir /, 'stderr names the --plugin-dir relaunch form')
    assert.doesNotMatch(r.stdout, /dispatch-complete/, 'a refused launch is never certified')
  })
})

test('prior-manifest (#2495): a root mismatch exits 1 and prints both roots', () => {
  withManifest({}, (_, dir) => {
    const other = realpathSync(mkdtempSync(join(dir, 'other-root-')))
    const p = join(dir, 'm2.json')
    writeFileSync(p, JSON.stringify({ pluginRoot: other, pluginVersion: RUNNING_VERSION }))
    const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
    assert.equal(r.status, 1, `exit 1 on a root mismatch — stderr: ${r.stderr}`)
    assert.ok(r.stderr.includes(other) && r.stderr.includes(RUNNING_ROOT), `stderr prints both roots — got ${r.stderr}`)
    assert.ok(r.stderr.includes(`--plugin-dir ${other}`), 'the --plugin-dir form names the prior root')
  })
  // An empty string is a written value, not an absent one: it compares as written and mismatches.
  for (const manifest of [{ pluginRoot: '', pluginVersion: RUNNING_VERSION }, { pluginRoot: RUNNING_ROOT, pluginVersion: '' }]) {
    withManifest(manifest, (p) => {
      const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
      assert.equal(r.status, 1, `exit 1 on an empty-string identity field ${JSON.stringify(manifest)} — stderr: ${r.stderr}`)
      assert.doesNotMatch(r.stderr, /warning: /, 'an empty-string field is compared, never warned past')
    })
  }
})

test('prior-manifest (#2495): a manifest without the fields warns and exits 0', () => {
  for (const manifest of [{ runId: 'old' }, { runId: 'old', pluginRoot: null, pluginVersion: null }]) {
    withManifest(manifest, (p) => {
      const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
      assert.equal(r.status, 0, `exit 0 when the identity fields are absent or null — stderr: ${r.stderr}`)
      assert.match(r.stderr, /warning: .*pluginRoot/, 'one warning names the absent pluginRoot')
      assert.match(r.stderr, /warning: .*pluginVersion/, 'one warning names the absent pluginVersion')
      assert.match(r.stdout, /dispatch-complete/)
    })
  }
})

test('prior-manifest (#2495): a non-recovery launch never reads the manifest', () => {
  const missing = join(tmpdir(), `aac-no-such-manifest-${process.pid}.json`)
  for (const args of [COMPLETE(), { ...COMPLETE(), recovery: { sanctioned: false } }, { ...COMPLETE(), recovery: { sanctioned: 'true' } }]) {
    const r = runCli(['--prior-manifest', missing], JSON.stringify(args))
    assert.equal(r.status, 0, `a non-recovery launch exits 0 though the manifest path does not exist — stderr: ${r.stderr}`)
    assert.ok(!r.stderr.includes(missing), 'the manifest path is never read or named')
  }
  const sanctioned = runCli(['--prior-manifest', missing], JSON.stringify(RECOVERY()))
  assert.equal(sanctioned.status, 2, 'control: a sanctioned recovery does read it, and an unreadable manifest is a tooling error')
  assert.ok(sanctioned.stderr.includes(missing))
})

test('prior-manifest (#2495): a matching root and version exits 0 with no warning', () => {
  withManifest({ pluginRoot: RUNNING_ROOT, pluginVersion: RUNNING_VERSION }, (p) => {
    const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
    assert.equal(r.status, 0, `exit 0 on a matching identity — stderr: ${r.stderr}`)
    assert.doesNotMatch(r.stderr, /warning|plugin root|plugin version/, 'no identity warning on a matching identity')
    assert.match(r.stdout, /dispatch-complete/)
  })
  // A symlink to the running root (path.join would normalize a `..` form before the CLI sees it).
  withManifest({}, (_, dir) => {
    const link = join(dir, 'root-link')
    symlinkSync(RUNNING_ROOT, link)
    const p = join(dir, 'm-link.json')
    writeFileSync(p, JSON.stringify({ pluginRoot: link, pluginVersion: RUNNING_VERSION }))
    const r = runCli(['--prior-manifest', p], JSON.stringify(RECOVERY()))
    assert.equal(r.status, 0, `the manifest root is realpath'd before the compare — stderr: ${r.stderr}`)
  })
})

test('prior-manifest (#2495): the flag needs a path', () => {
  const r = runCli(['--prior-manifest'], JSON.stringify(RECOVERY()))
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--prior-manifest needs a path/)
})
