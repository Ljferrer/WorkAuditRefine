// steer.test.mjs — the note script (plan 2026-12-30-steer-a-running-phase Task 1.1).
// The End-state checks grep the name prefixes `steer-watch: `, `steer-start: `, `note-receipt: `,
// `note-key: ` and `run-status: `. Keep each test flat, and put no number sign in a name.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, fstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BARRIER_TOKENS } from './land-decision.mjs'
import { EXIT, HOTSPOT_MAJOR_GAIN, HOTSPOT_MINOR_GAIN, LIMITS, NOTE_KINDS, RECEIPT_ENDINGS, RULINGS, STALE_TIP_PHRASE, STATUS_FILE, dispositionOf, endStateItem, gateAuditRoute, hotspotRoute, intakeFloor, isHotspot,
  noFixText, parkFixless, parkedQuestions, pinMismatch, questionId, readRows, signRow, signedText, sweepParks, terminalParks, unnumbered, verifyRow } from './steer.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(HERE, 'steer.mjs')
const ENGINE = readFileSync(join(HERE, 'workflow-template.js'), 'utf8')

// ---- Fixtures ----
const run = (cwd, ...args) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', timeout: 60000 }); return { code: r.status, out: r.stdout, err: r.stderr } }
const ok = (cwd, ...args) => { const r = run(cwd, ...args); assert.equal(r.code, 0, r.err + r.out); return r.out }
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr); return r.stdout.trim()
}
const tempDir = t => { const d = realpathSync(mkdtempSync(join(tmpdir(), 'steer-'))); t.after(() => rmSync(d, { recursive: true, force: true })); return d }
const PLAN = (one, two = 'The gate is green · gate: `x`') => `# Plan\n\n1. not an End state\n\n## Commander's Intent\n\n- **Purpose:** p\n- **End state:**\n  1. ${one}\n  2. ${two}\n\n## Build order\n\n1. nor this\n`
function repo (t) {
  const dir = tempDir(t)
  git(dir, 'init', '-q', '-b', 'work')
  writeFileSync(join(dir, 'plan.md'), PLAN('Old text\n     goes on · check: `a`'))
  git(dir, 'add', 'plan.md'); git(dir, 'commit', '-q', '-m', 'plan')
  const file = (name, text) => { const p = join(dir, name); writeFileSync(p, typeof text === 'string' ? text : JSON.stringify(text)); return p }
  return { dir, file, runDir: join(dir, '.claude', 'war', 'runs', 'r1') }
}
function launched (t) {
  const r = repo(t), init = JSON.parse(ok(r.dir, 'init', '--run', r.runDir, '--phase', '2', '--working', 'work'))
  const transcript = join(r.dir, 'wf_1'); mkdirSync(transcript)
  const at = ['--run', r.runDir, '--launch', init.launch]
  return { ...r, init, transcript, at, journal: join(transcript, 'journal.jsonl'),
    status: () => JSON.parse(readFileSync(join(r.runDir, STATUS_FILE), 'utf8')),
    watch: (...more) => run(r.dir, 'watch', ...at, '--transcript', transcript, '--start-ms', '300', '--poll-ms', '20', ...more),
    note: (kind, text, ...more) => run(r.dir, 'note', ...at, '--kind', kind, '--text-file', r.file('text.txt', text), ...more),
    receipts: (ret, ...more) => run(r.dir, 'receipts', ...at, '--ref', 'work', '--from', r.file('return.json', ret), ...more),
    close: (...more) => run(r.dir, 'close', ...at, ...more) }
}
// The recorded journal shapes: one `launched` row, `started` with the label, `result` without it.
function journal (...steps) {
  const rows = [{ type: 'launched', inputSha256: 'a'.repeat(64) }]
  steps.forEach(([label, result, at], i) => {
    const agentId = 'a' + i, key = 'v2:' + i
    if (at !== 'end') rows.push({ type: 'started', key, agentId, label, phase: 'Audit' })
    if (result === 'failed') rows.push({ type: 'failed', key, agentId })
    else if (result) rows.push({ type: 'result', key, agentId, result, toolsUsed: 3 })
  })
  return rows
}
const lines = rows => rows.map(r => JSON.stringify(r) + '\n').join('')
const seat = (...findings) => ({ seat: 's', lens: 'correctness', audit_sha: 'abcdef1', verdict: 'approve', findings, confidence: 'high' })
const ask = (question, over = {}) => ({ severity: 'Minor', title: 'a title', file: 'a.js', line: 3, rationale: 'because', disposition: 'ask', ask: { question, fork: ['yes', 'no'] }, ...over })
const behavior = over => ({ severity: 'Nit', title: 'wrong at run time', disposition: 'note', findingClass: 'behavior', ...over })
const PIN = ['audit-pin:1.1', { head_sha: 'a'.repeat(40), pins: [] }]
const texts = steps => parkedQuestions(journal(...steps), 'L').map(q => q.task + '|' + q.question)

// ---- steer-watch ----
const slice = (from, to) => {
  const i = ENGINE.indexOf(from), j = ENGINE.indexOf(to, i)
  assert.ok(i >= 0 && j > i, 'the engine slice is locatable: ' + from)
  return ENGINE.slice(i, j + to.length)
}
const engineRules = () => {
  const src = [slice('const blankText = ', '\n'), slice('const NO_FIX_SENTINELS = ', '\n'), slice('const noFixText = ', '\n'), slice('const aceRelPath = ', '\n'),
    slice('const STALE_TIP_PHRASE = ', '\n'), slice('const isSha = ', '\n'), slice('const pinMismatch = ', '\n}\n'), slice('const dispositionOf = ', '\n}\n'), 'const floorSkipLogged = new Set()',
    slice('const intakeFloor = ', '\n}\n'), slice('const parkFixless = ', '\n}\n'), slice('const routeGateAuditRows = ', '\n}\n'),
    'const sweep = rows => { let sweepMinors = rows\n' + slice('sweepMinors = sweepMinors.filter(f => {', '\n      })\n') + '\nreturn sweepMinors }',
    // The real re-mint check and its registries (PIN-9 of the steering plan): a stub here hides the rule that it replaces.
    slice('const contentTextOf = ', '\n'), slice('const FOLLOWUP_LINE_WINDOW = ', '\n'), slice('const normTitle = ', '\n'), slice('const TITLE_STOP_WORDS = ', '\n'), slice('const titleWords = ', '\n'),
    slice('const remintKey = ', " + f.noteId : '')\n"), slice('const frameless = ', '\n'), slice('const keyRegistry = ', '\n}\n'),
    slice('const nearHitOf = ', '\n'), slice('const remintNear = ', '\n}\n'), slice('const remintBlock = ', '\n}\n'),
    'const sweepRest = sweepMinors => {\n' + slice('      for (const f of sweepMinors) {\n', '\n      }\n') + '}',
    slice('const routeTerminalMinors = ', '\n      }\n'),
    slice('const HOTSPOT_MAJOR_GAIN = ', '\n'), slice('const HOTSPOT_MINOR_GAIN = ', '\n'), slice('const isHotspot = ', '\n'), slice('const hotspotRoute = ', '\n}\n'),
    slice('const PHASE_WIDE_MARK = ', '\n'), slice('const STOPPED_MARK = ', '\n'), slice('const normRef = ', '\n'), slice('const unnumbered = ', '\n'), slice('const onStoppedRow = ', '\n'), slice('const judgedOf = ', '\n}\n')].join('\n')
  return new Function('BARRIER_TOKENS', `
    let route = null, gateAuditRows = [], phaseDiffFiles = null, parked = [], acedKeys, revertedKeys, filedKeys, queuedKeys
    const log = () => {}, notes = { push: () => { route = 'note' } }, minorsFiled = { push: () => { route = 'follow-up' } }, ph = { id: 1 }, polishTask = { id: 'p1-polish' }, terminalQueue = []
    let finalPhase = false, endStateClaims = [], stoppedRows = new Map()
    // Each stub stamps the registry that the real function stamps.
    const queued = f => { route = 'absorb'; queuedKeys.add(remintKey(f), f) }
    const parkAsk = f => { route = 'ask'; parked.push(f) }, fileFollowUp = f => { route = 'follow-up'; filedKeys.add(remintKey(f), f) }, routeToSweep = queued, demote = (f, to) => { route = 'absorb'; if (to !== 'note') filedKeys.add(remintKey(f), f) }, carryLate = queued, carryPhaseClose = queued
    const corroborateSurvivor = () => {}, aceEligible = () => true, demoteReleaseSlot = demote, minorsOf = x => x
    ${src}
    const fresh = () => { parked = []; acedKeys = keyRegistry(); revertedKeys = keyRegistry(); filedKeys = keyRegistry(); queuedKeys = keyRegistry() }
    const once = fn => { route = null; fresh(); fn(); return route }
    return { noFixText, dispositionOf, intakeFloor, pinMismatch, STALE_TIP_PHRASE, HOTSPOT_MAJOR_GAIN, HOTSPOT_MINOR_GAIN, isHotspot, hotspotRoute, PHASE_WIDE_MARK, STOPPED_MARK,
      // True when a gate-audit finding stays in the verdict while a stop covers the End state \`claim\`.
      judged: (claim, f) => { endStateClaims = [claim]; stoppedRows = new Map([[1, {}]]); return judgedOf({ findings: [f] }, 'x').findings.length === 1 },
      parkFixless: f => parkFixless(f, 'x'),
      gate: (f, diff) => once(() => { phaseDiffFiles = diff; gateAuditRows = [f]; routeGateAuditRows() }),
      // The sweep panel's rows, then the terminal seat's rows over the same registries: the rows that park.
      polish: (rows, later, final) => { once(() => { finalPhase = final; sweepRest(sweep(rows)) }); const first = parked.splice(0); routeTerminalMinors(later, 'sha'); finalPhase = false; return [first, parked] } }`)(BARRIER_TOKENS)
}
function * everyRow () {
  const pick = (k, ...vs) => vs.map(v => v === undefined ? {} : { [k]: v })
  for (const a of pick('severity', 'Minor', 'Nit')) for (const b of pick('disposition', undefined, 'ask', 'absorb', 'follow-up', 'note'))
    for (const c of pick('barrier', undefined, 'barrier:trade-off', 'barrier:underspecified', 'my own words')) for (const d of pick('ask', undefined, { question: 'q?', fork: ['a', 'b'] }, { question: '' }))
      for (const e of pick('findingClass', undefined, 'behavior', 'cosmetic')) for (const f of pick('file', undefined, '', './in.js', 'out.js'))
        for (const g of pick('suggested_fix', undefined, 'None needed.', 'do x')) for (const h of [{}, { autoFixable: true }, { engineFiled: true }, { rationale: 'Execution evidence unreliable here' }])
          yield { title: 't', task: '1', seat: 's', ...a, ...b, ...c, ...d, ...e, ...f, ...g, ...h }
}
test('steer-watch: both copies of each parking rule agree on every row shape', () => {
  const engine = engineRules(), diffs = [null, new Set(), new Set(['in.js'])]
  const seen = { floor: new Set(), gate: new Set(), fixless: new Set(), sweep: new Set(), terminal: new Set() }
  let n = 0
  for (const row of everyRow()) {
    const at = JSON.stringify(row)
    // The engine stamps phaseClose and floorSkipped on its row, so each call gets its own copy.
    for (const diff of diffs) {
      const mine = intakeFloor(row, dispositionOf(row, diff), diff), copy = { ...row }
      assert.equal(mine, engine.intakeFloor(copy, engine.dispositionOf(copy, diff), diff), `intakeFloor ${at} ${diff && [...diff]}`)
      assert.equal(gateAuditRoute(row, diff), engine.gate({ ...row }, diff), `routeGateAuditRows ${at} ${diff && [...diff]}`)
      seen.floor.add(mine); seen.gate.add(gateAuditRoute(row, diff))
    }
    assert.equal(parkFixless(row), engine.parkFixless({ ...row }), `parkFixless ${at}`)
    const sweep = sweepParks([row]).length, terminal = terminalParks([row]).length
    assert.equal(sweep, engine.polish([{ ...row }], [], false)[0].length, `the sweep filter ${at}`)
    assert.equal(terminal, engine.polish([], [{ ...row }], false)[1].length, `routeTerminalMinors ${at}`)
    seen.fixless.add(parkFixless(row)); seen.sweep.add(sweep); seen.terminal.add(terminal)
    n++
  }
  assert.equal(n, 2 * 5 * 4 * 3 * 3 * 4 * 3 * 4)
  for (const k of ['floor', 'gate']) assert.deepEqual([...seen[k]].sort(), ['absorb', 'ask', 'follow-up', 'note'], `${k}: the rows reach every route`)
  for (const k of ['fixless', 'sweep', 'terminal']) assert.equal(seen[k].size, 2, `${k}: the rows reach both answers`)
  for (const v of [undefined, '', ' ', 'N/A', 'none!', '—', '-', 'No fix needed.', 'none of it']) assert.equal(noFixText(v), engine.noFixText(v), String(v))
  assert.equal(STALE_TIP_PHRASE, engine.STALE_TIP_PHRASE)
  for (const [a, b] of [['abcdef1', 'abcdef12'], ['abcdef1', 'abcdef2'], ['x', 'abcdef1'], [undefined, 'abcdef1']]) assert.equal(pinMismatch(a, b), engine.pinMismatch(a, b))
})

test('steer-watch: both copies of the re-mint check agree on every pair of polish rows', () => {
  const engine = engineRules()
  // Row b can repeat row a: by title, by a near line, by title words when no line is there, or not at all.
  const base = { severity: 'Minor', title: 'The guard is missing', file: 'a.js', line: 3, rationale: 'r', task: 'p1-polish', seat: 's1', sha: 'abcdef1' }
  const shapes = [{ findingClass: 'behavior', suggested_fix: 'guard it' }, { findingClass: 'behavior' }, { findingClass: 'behavior', disposition: 'note' }, { findingClass: 'behavior', disposition: 'follow-up' }, { disposition: 'absorb', suggested_fix: 'f' },
    { disposition: 'follow-up' }, { disposition: 'note' }, { disposition: 'ask', ask: { question: 'q?', fork: [] } }]
  const places = [{}, { title: 'reworded', line: 13 }, { title: 'reworded', line: 14 }, { title: 'guard missing', line: undefined }, { file: './a.js' }, { file: undefined }, { file: undefined, title: '' }, { task: 't1' }, { seat: 's1', sha: 'abcdef1', title: 'other' }]
  // A hot spot is known by its frame, so row b as a hot spot repeats row a by its title only. Row a must
  // then have the frame of row b or no frame.
  const frame = name => ({ hotspot: { frame: name, share: 50, ms: 9, gain: 40 } })
  const spots = [{}, frame('parse (a.js:3)')], firsts = [{}, frame(' parse (a.js:3) '), frame('write (a.js:9)')]
  const hits = { sweep: 0, terminal: 0, hot: 0, bare: 0, frame: 0 }
  for (const x of shapes) for (const y of shapes) for (const p of places) for (const spot of spots) for (const one of firsts) for (const lineless of [false, true]) for (const final of [false, true]) {
    const a = { ...base, ...x, ...one, ...(lineless ? { line: undefined } : {}) }, cold = { ...base, seat: 's2', ...y, ...p }, b = { ...cold, ...spot }, at = JSON.stringify([a, b, final])
    if (spot.hotspot && sweepParks([a, b]).includes(b) && !sweepParks([a, cold]).length) hits.hot++
    if (spot.hotspot && !one.hotspot && sweepParks([b]).length && !sweepParks([a, b]).includes(b)) hits.bare++
    if (one === firsts[2] && sweepParks([a, b]).includes(b) && !sweepParks([{ ...a, ...firsts[1] }, b]).includes(b)) hits.frame++
    const copies = () => [{ ...a }, { ...b }], [c, d] = copies(), [e, f] = copies()
    const ids = rows => rows.map(r => r.seat + '|' + r.title).sort()
    assert.deepEqual(ids(sweepParks([a, b])), ids(engine.polish([c, d], [], final)[0]), `the sweep panel ${at}`)
    const seen = [], first = sweepParks([a], seen)
    assert.deepEqual([ids(first), ids(terminalParks([b], seen))], engine.polish([e], [f], final).map(ids), `the terminal seat ${at}`)
    if (sweepParks([b]).length && !sweepParks([a, b]).includes(b)) hits.sweep++
    if (terminalParks([b]).length && !terminalParks([b], seen).length) hits.terminal++
  }
  assert.ok(hits.sweep > 0 && hits.terminal > 0, 'presence guard: the pairs reach the re-mint check at both sites')
  assert.ok(hits.hot > 0, 'presence guard: a hot spot near a recorded row parks where a plain row repeats it')
  assert.ok(hits.bare > 0, 'presence guard: a hot spot repeats a recorded row that has its title and no frame')
  assert.ok(hits.frame > 0, 'presence guard: a hot spot with the title of a recorded hot spot on another frame is no repeat')
})

test('steer-watch: a polish seat that repeats a recorded row raises no question', () => {
  const fixed = seat(behavior({ severity: 'Minor', file: 'a.js', line: 3, suggested_fix: 'guard it' })), bare = { ...seat(behavior({ severity: 'Minor', file: 'a.js', line: 5 })), seat: 's2' }
  const one = 'audit:p2-polish:correctness', two = 'audit:p2-polish:security'
  assert.deepEqual(texts([[two, bare]]), ['p2-polish|wrong at run time'], 'control: alone it is a question')
  assert.deepEqual(texts([[one, fixed], [two, bare]]), [])
  assert.deepEqual(texts([[two, bare], [one, fixed]]), ['p2-polish|wrong at run time'], 'the engine reads the seats in the order that they started')
  assert.deepEqual(texts([[one, null], [two, bare]]), [], 'while an earlier seat runs, the watcher does not guess')
  assert.deepEqual(texts([[one, 'failed'], [two, bare]]), ['p2-polish|wrong at run time'])
  assert.deepEqual(texts([[one, fixed], ['terminal:phase-2', { status: 'implemented' }], [two, bare]]), [], 'the terminal seat repeats a row of the sweep panel')
  // A polish row can name the task of an earlier row. The roster seat of that task raised it first.
  const own = { ...bare, findings: [{ ...bare.findings[0], task: '1.1' }] }
  assert.deepEqual(texts([['diff-probe:1.1', { diff_files: ['a.js'] }], ['audit:1.1:correctness', fixed], [two, own]]), [])
  assert.deepEqual(texts([['gate-audit:1.1:execution-evidence', fixed], [two, own]]), [], 'the gate-audit seat of that task raised it first')
  // The engine files a follow-up and keeps its record, so a repeat of it is no question too.
  const filed = seat({ severity: 'Minor', title: 'the limit has no owner', file: 'a.js', line: 3, rationale: 'because', disposition: 'follow-up', barrier: 'barrier:underspecified' })
  for (const first of ['audit:1.1:correctness', 'gate-audit:1.1:execution-evidence']) assert.deepEqual(texts([['diff-probe:1.1', { diff_files: ['a.js'] }], [first, filed], [two, own]]), [], first + ' filed it first')
  assert.deepEqual(texts([['audit:1.1:correctness', seat()], [two, own]]), ['1.1|wrong at run time'], 'control')
  // An absorb is recorded when it names a file or is a Minor: a Nit with no file becomes a note.
  const plain = (severity, over = {}) => seat({ severity, title: 'no file here', rationale: 'r', disposition: 'absorb', suggested_fix: 'f', ...over })
  const pair = severity => texts([['audit:1.1:correctness', plain(severity)], [two, seat(behavior({ severity, title: 'no file here', task: '1.1' }))]])
  assert.deepEqual(pair('Minor'), [])
  assert.deepEqual(pair('Nit'), ['1.1|no file here'])
  assert.deepEqual(texts([['audit:1.1:correctness', plain('Nit', { file: 'a.js', line: 3 })], [two, own]]), [], 'a Nit that names a file is recorded')
})

// ---- steer-watch: hot spots (Task 5.1) ----
const hot = (over = {}, spot = {}) => ({ severity: 'Major', title: 'slow parse', file: 'a.js', line: 3, rationale: 'r', suggested_fix: 'cache it', disposition: 'ask', ask: { question: 'May I cache?', fork: ['yes', 'no'] }, ...over,
  hotspot: { frame: 'parse (a.js:3)', share: 50, ms: 9, gain: 40, ...spot } })
const PERF = 'audit:1.1:performance'

test('steer-watch: both copies of the hot spot rule agree on every row shape', () => {
  const engine = engineRules()
  assert.deepEqual([HOTSPOT_MAJOR_GAIN, HOTSPOT_MINOR_GAIN], [engine.HOTSPOT_MAJOR_GAIN, engine.HOTSPOT_MINOR_GAIN])
  const ends = new Set()
  for (const severity of ['Critical', 'Major', 'Minor', 'Nit']) for (const disposition of [undefined, 'absorb', 'ask', 'follow-up', 'note']) for (const barrier of [undefined, 'barrier:trade-off', 'barrier:underspecified'])
    for (const suggested_fix of ['cache it', ' ', 'None.']) for (const gain of [0, 9.9, 10, 24.9, 25, 60]) for (const share of [5, 12, 50])
      for (const known of [undefined, hot({ title: 'first', line: 1 }), hot({ title: 'first', disposition: 'absorb' })]) for (const open of [true, false]) for (const afk of [true, false]) {
        const f = hot({ severity, disposition, barrier, suggested_fix, findingClass: 'behavior' }, { gain, share }), mine = hotspotRoute(f, known, open, afk)
        assert.deepEqual(mine, engine.hotspotRoute(f, known, open, afk), JSON.stringify([f, known, open, afk]))
        ends.add(Object.keys(mine)[0] + (mine.row || mine.ask || {}).severity)
      }
  assert.deepEqual([...ends].sort(), ['askMajor', 'askMinor', 'dropundefined', 'rowMajor', 'rowMinor'])
  for (const h of [undefined, null, 'x', [], {}, { frame: 'f', share: 1, gain: 1 }, { frame: ' ', share: 1, gain: 1 }, { frame: 'f', share: '1', gain: 1 }, { frame: 'f', share: 1, gain: -1 }, { frame: 'f', share: 1, gain: NaN }]) {
    assert.equal(isHotspot(h), engine.isHotspot(h), JSON.stringify(h))
  }
})

test('steer-watch: a hot spot question shows at each severity, and no later round withdraws it', () => {
  const fix = ['fix:1.1:r1', { status: 'implemented' }], kept = ['1.1|May I cache?']
  assert.deepEqual(texts([[PERF, seat(hot())]]), kept, 'a Major asks')
  assert.deepEqual(texts([[PERF, seat(hot({}, { gain: 12 }))]]), kept, 'a Minor asks')
  assert.deepEqual(texts([[PERF, seat(hot({}, { gain: 9 }))]]), [], 'a small gain is no finding')
  assert.deepEqual(texts([[PERF, seat(hot({ suggested_fix: '' }))]]), [], 'no fix is no finding')
  assert.deepEqual(texts([[PERF, seat(hot({ disposition: 'absorb' }))]]), [], 'a rewrite is no question')
  assert.deepEqual(texts([[PERF, seat(hot())], PIN, fix, [PERF, seat()], PIN]), kept, 'the engine parked it at once')
  assert.deepEqual(texts([[PERF, seat(hot({ severity: 'Minor' }))], PIN, [PERF + ':rebut', seat()], PIN]), kept)
  assert.deepEqual(texts([[PERF, seat(hot())], PIN, fix, [PERF, seat(hot({ ask: { question: 'reworded?', fork: [] } }))]]), kept, 'a repeat is the same question')
  assert.equal(parkedQuestions(journal([PERF, seat(hot({ severity: 'Nit' }))]), 'L')[0].severity, 'Major', 'the severity comes from the gain')
  assert.deepEqual(parkedQuestions(journal([PERF, seat(hot())]), 'L', false, { afk: true }), [], 'an unattended run has no question')
  assert.deepEqual(texts([['audit:1.1:correctness', seat(hot())]]), [], 'a Major of another lens is a blocker')
})

test('steer-watch: a new hot spot question comes only from the first audit round of a task', () => {
  const fix = ['fix:1.1:r1', { status: 'implemented' }], quiet = [PERF, seat()], row = [PERF, seat(hot())]
  assert.deepEqual(texts([quiet, PIN, fix, row]), [], 'after a fix')
  assert.deepEqual(texts([quiet, PIN, ['ace:polish:1.1:a1', { status: 'implemented' }], row]), [], 'after an ace commit')
  assert.deepEqual(texts([quiet, PIN, ['fix:1.2:r1', { status: 'implemented' }], [PERF + ':rebut', seat(hot())]]), ['1.1|May I cache?'], 'the rebuttal is a part of the first round')
  assert.deepEqual(texts([['audit:p2-polish:performance', seat(hot({ severity: 'Minor' }))]]), [], 'the sweep takes no new one')
  const late = [['late-fix:1.1:r1', { status: 'implemented' }], ['audit:p2-latefix-1:performance', seat(hot({ severity: 'Minor' }))]]
  assert.deepEqual(texts(late), [], 'a late fix takes no new one')
  assert.deepEqual(texts([row, PIN, ...late]), ['1.1|May I cache?'], 'a late fix adds no second question')
  // The first round raised it as a rewrite, so a later round cannot make it a question.
  assert.deepEqual(texts([[PERF, seat(hot({ disposition: 'absorb' }))], PIN, fix, row]), [])
  // Two performance seats of one round: the seat that started first names the question.
  const second = [PERF + ':opus', seat(hot({ ask: { question: 'second?', fork: [] } }))]
  assert.deepEqual(texts([row, second]), ['1.1|May I cache?'])
  assert.deepEqual(texts([[PERF], second]), [], 'the earlier seat still runs')
  assert.deepEqual(texts([[PERF, 'failed'], second]), ['1.1|second?'])
})

test('steer-watch: a late fix knows the hot spots of its origin task, so a polish seat that repeats one raises no question', () => {
  // The first round raised a Major, and no record takes a Major. The late fix raises the same frame again
  // as a Minor. The engine queues that row for the sweep, so the polish row near it is a repeat.
  const probe = ['diff-probe:1.1', { diff_files: ['a.js'] }], first = [PERF, seat(hot({ disposition: 'absorb' }))]
  const late = [['late-fix:1.1:r1', { status: 'implemented' }], ['audit:p2-latefix-1:performance', seat(hot({ disposition: 'absorb' }, { gain: 12 }))]]
  const near = ['audit:p2-polish:correctness', { ...seat(behavior({ severity: 'Minor', task: '1.1', file: 'a.js', line: 5 })), seat: 's2' }], SHOWS = ['1.1|wrong at run time']
  assert.deepEqual(texts([probe, first, PIN, ...late, near]), [])
  assert.deepEqual(texts([probe, first, PIN, near]), SHOWS, 'control: the Major of the first round is no record')
  assert.deepEqual(texts([probe, [PERF, seat()], PIN, ...late, near]), SHOWS, 'control: the origin task has no such hot spot, so the late fix takes none')
})

// ---- steer-watch: a stopped End state (Task 5.1) ----
test('steer-watch: both copies of the stopped End state compare agree', () => {
  const engine = engineRules(), claims = ['beta holds', '2. beta holds', 'beta  holds · check: `x`', '  3) Beta holds [gate:]']
  const refs = [undefined, '', 'beta holds', '1. 2. beta holds', '2) beta holds [check:]', 'beta holds ' + engine.PHASE_WIDE_MARK, 'beta holds ' + engine.STOPPED_MARK, 'alpha holds', 'beta holds [other]', 'beta holds · backstop: later']
  const seen = new Set()
  for (const claim of claims) for (const plan_ref of refs) {
    const stays = unnumbered(claim) !== unnumbered(plan_ref)
    assert.equal(stays, engine.judged(claim, { plan_ref }), JSON.stringify([claim, plan_ref]))
    seen.add(stays)
  }
  assert.equal(seen.size, 2)
})

test('steer-watch: a gate-audit question on a stopped End state does not show', () => {
  const key = 'k'.repeat(64), more = { key, endStates: [{ n: 1, text: 'alpha holds · gate: x' }, { n: 2, text: 'beta holds · check: `y`' }] }
  const signed = (fields, k = key) => signRow({ id: 'n0000000' + fields.kind.length, launch: 'L', kind: 'stop', at: 'now', text: 'stop it', ...fields }, k)
  const stop = (over = {}, k) => signed({ kind: 'stop', task: '1.3', endStates: [2], ...over }, k)
  const provision = ['provision:phase-2', { ok: true, absorbCharges: { '1.1': 0, '1.3': 0 } }], read = (...rows) => ['notes-read:p2-1', { added: rows.length, lines: rows.map(r => '+' + JSON.stringify(r)) }]
  const gate = plan_ref => ['gate-audit:phase-2:end-state', seat(ask('which?', { plan_ref }))]
  const shown = (steps, m = more) => parkedQuestions(journal(...steps), 'L', false, m).map(q => q.question), SHOWS = ['which?']
  assert.deepEqual(shown([provision, read(stop()), gate('1. 2. beta holds')]), [], 'the stop covers it, with the list numbers')
  assert.deepEqual(shown([provision, read(stop()), ['gate-audit:1.1:execution-evidence', seat(ask('which?', { plan_ref: 'beta holds' }))]]), [], 'the seat of a task too')
  assert.deepEqual(shown([provision, read(stop()), gate('1. alpha holds')]), SHOWS, 'control: another End state')
  assert.deepEqual(shown([provision, read(stop()), gate(undefined)]), SHOWS, 'no End state named')
  // Only a stop that the engine applied counts.
  assert.deepEqual(shown([provision, gate('beta holds')]), SHOWS, 'no stop')
  assert.deepEqual(shown([provision, ['work:1.3', { status: 'implemented' }], read(stop()), gate('beta holds')]), SHOWS, 'the task had started')
  assert.deepEqual(shown([provision, read(stop()), ['merge:1.1', { status: 'merged' }], gate('beta holds')]), [])
  assert.deepEqual(shown([provision, read(stop({ task: '9.9' })), gate('beta holds')]), SHOWS, 'no such task')
  assert.deepEqual(shown([provision, read(stop({}, 'other')), gate('beta holds')]), SHOWS, 'a wrong signature')
  assert.deepEqual(shown([provision, read(stop({ launch: 'M' })), gate('beta holds')]), SHOWS, 'another launch')
  // A note counts at its first read: the engine refused this one, because its task had started.
  assert.deepEqual(shown([provision, ['work:1.3'], read(stop()), ['notes-read:p2-2', { lines: [JSON.stringify(stop())] }], gate('beta holds')]), SHOWS)
  // An End-state note changes the text that the seat copies.
  const change = signed({ kind: 'end-state', ordinal: 2, oldText: 'beta holds ·  check: `y`', newText: 'beta holds well · check: `y`' })
  assert.deepEqual(shown([provision, read(change, stop()), gate('beta holds well')]), [])
  assert.deepEqual(shown([provision, read(change, stop()), gate('beta holds')]), SHOWS, 'the old text is no End state now')
  // Each read carries every row again. A second change that restores the old text stays the last one.
  const undo = signed({ kind: 'end-state', id: 'n00000099', ordinal: 2, oldText: change.newText, newText: 'beta holds · check: `y`' })
  assert.deepEqual(shown([provision, read(change, undo, stop()), ['notes-read:p2-2', { lines: [change, undo].map(r => JSON.stringify(r)) }], gate('beta holds')]), [])
  assert.deepEqual(shown([provision, read(change, undo, stop()), ['notes-read:p2-2', { lines: [JSON.stringify(change)] }], gate('beta holds')]), [], 'a note counts at its first read')
  assert.deepEqual(shown([provision, read(stop()), gate('beta holds')], { endStates: more.endStates }), SHOWS, 'with no key no note counts')
  assert.deepEqual(shown([provision, read(stop()), gate('beta holds')], { key }), SHOWS, 'with no plan the question shows')
})

test('steer-watch: a stop hides a question only on an End state that the launch claims', t => {
  const r = repo(t), start = (...more) => run(r.dir, 'init', '--run', r.runDir, '--phase', '2', '--working', 'work', '--plan-file', 'plan.md', ...more)
  r.file('plan.md', "## Commander's Intent\n\nEnd state:\n1. alpha holds\n2. beta holds\n")
  for (const bad of ['', '0', '1,0', '01', '1,', '1, 2', '1.5', '-1', 'x', 'none,1']) {
    const refused = start('--claimed=' + bad)
    assert.equal(refused.code, EXIT.usage, JSON.stringify(bad))
    assert.match(refused.err, /--claimed takes/)
  }
  assert.ok(!existsSync(join(r.runDir, STATUS_FILE)), 'a refused init writes nothing')
  const transcript = join(r.dir, 'wf_3'); mkdirSync(transcript)
  const status = () => JSON.parse(readFileSync(join(r.runDir, STATUS_FILE), 'utf8'))
  // The stop lists both End states, and a seat asks about each one. The question on no End state always shows.
  for (const [flags, want] of [[['--claimed', '2,2'], ['alpha?', 'open?']], [['--claimed', '1,2'], ['open?']], [['--claimed', 'none'], ['alpha?', 'beta?', 'open?']], [[], ['open?']]]) {
    const s = start(...flags), name = flags.join(' ') || 'no flag'
    assert.equal(s.code, 0, s.err)
    const i = JSON.parse(s.out), asked = () => status().questions.filter(q => q.launch === i.launch && !q.withdrawnAt).map(q => q.question)
    writeFileSync(join(transcript, 'journal.jsonl'), lines(journal(['provision:phase-2', { ok: true, absorbCharges: { '1.3': 0 } }],
      ['notes-read:p2-1', { lines: [JSON.stringify(signRow({ id: 'n00000001', launch: i.launch, kind: 'stop', at: 'now', text: 's', task: '1.3', endStates: [1, 2] }, i.noteKey))] }],
      ['gate-audit:phase-2:end-state', seat(ask('alpha?', { plan_ref: '1. alpha holds' }), ask('beta?', { plan_ref: '2. beta holds' }), ask('open?'))])))
    const w = run(r.dir, 'watch', '--run', r.runDir, '--launch', i.launch, '--transcript', transcript, '--start-ms', '300', '--poll-ms', '20')
    assert.equal(w.code, EXIT.ok, w.err)
    assert.deepEqual(asked(), want, name)
    run(r.dir, 'close', '--run', r.runDir, '--launch', i.launch)
    assert.deepEqual(asked(), want, name + ': close reads the journal with the same facts')
  }
})

test('steer-watch: init records the plan and the unattended mode, and the watcher and close use them', t => {
  const r = repo(t), start = (...more) => run(r.dir, 'init', '--run', r.runDir, '--phase', '2', '--working', 'work', ...more)
  r.file('plan.md', "## Commander's Intent\n\nEnd state:\n1. alpha holds\n2. beta holds\n")
  for (const [path, why] of [['missing.md', /cannot read the plan/], ['../plan.md', /--plan-file must be a path inside the repository/]]) {
    const refused = start('--plan-file', path)
    assert.equal(refused.code, EXIT.usage, path)
    assert.match(refused.err, why)
  }
  const transcript = join(r.dir, 'wf_2'); mkdirSync(transcript)
  const launch = (...more) => { const s = start('--plan-file', 'plan.md', ...more); assert.equal(s.code, 0, s.err); return JSON.parse(s.out) }
  const steps = i => [['provision:phase-2', { ok: true, absorbCharges: { '1.3': 0 } }],
    ['notes-read:p2-1', { lines: [JSON.stringify(signRow({ id: 'n00000001', launch: i.launch, kind: 'stop', at: 'now', text: 's', task: '1.3', endStates: [2] }, i.noteKey))] }],
    [PERF, seat(hot())], ['gate-audit:phase-2:end-state', seat(ask('stopped?', { plan_ref: '2. beta holds' }), ask('open?', { plan_ref: '1. alpha holds' }))]]
  const asked = i => JSON.parse(readFileSync(join(r.runDir, STATUS_FILE), 'utf8')).questions.filter(q => q.launch === i.launch && !q.withdrawnAt).map(q => q.question)
  const attended = launch(), unattended = launch('--afk')
  for (const [i, want] of [[attended, ['May I cache?', 'open?']], [unattended, ['open?']]]) {
    writeFileSync(join(transcript, 'journal.jsonl'), lines(journal(...steps(i))))
    const w = run(r.dir, 'watch', '--run', r.runDir, '--launch', i.launch, '--transcript', transcript, '--start-ms', '300', '--poll-ms', '20')
    assert.equal(w.code, EXIT.ok, w.err)
    assert.deepEqual(asked(i), want)
    run(r.dir, 'close', '--run', r.runDir, '--launch', i.launch)
    assert.deepEqual(asked(i), want, 'close reads the journal with the same facts')
  }
})

test('steer-watch: a roster seat is judged with the diff probe of its task, and without one by the old default', () => {
  const tradeOff = ask('which?', { disposition: 'follow-up', barrier: 'barrier:trade-off' })
  assert.deepEqual(texts([['diff-probe:1.1', { diff_files: ['a.js'] }], ['audit:1.1:correctness', seat(tradeOff)]]), ['1.1|which?'])
  assert.deepEqual(texts([['diff-probe:1.1', 'failed'], ['audit:1.1:correctness', seat(tradeOff)]]), [], 'no probe: the row stays a follow-up')
  assert.deepEqual(texts([['diff-probe:1.1', { diff_files: [], detail: 'a.js' }], ['diff-probe:1.1', { diff_files: ['a.js'] }], ['audit:1.1:correctness', seat(tradeOff)]]), ['1.1|which?'], 'the second probe reply counts')
  assert.deepEqual(texts([['audit:1.1:correctness:opus', seat(ask('one?'))], ['audit:1.1:security', seat(ask('two?'), behavior({}))]]), ['1.1|one?', '1.1|two?', '1.1|wrong at run time'])
  assert.deepEqual(texts([['audit:1.1:correctness', seat(ask('x?', { severity: 'Major' }), null, 'text', { severity: 'Nit' }, behavior({ findingClass: 'odd' }))]]), [], 'a blocker, a broken row, an empty row and an unknown class park nothing')
  assert.deepEqual(texts([['pre-ace-probe:1.1:1', seat(ask('x?'))], ['work:1.1', seat(ask('x?'))]]), [], 'only audit seats raise questions')
})

test('steer-watch: a gate-audit seat is judged by its own rules and skipped when it judged another tree', () => {
  const gate = 'gate-audit:1.1:execution-evidence', evidence = tip => ['evidence:phase-2', { perTask: [{ taskId: '1.1', observedHead: tip }], phase_diff_files: ['a.js'] }]
  const fork = seat(ask('which?', { disposition: 'follow-up', barrier: 'barrier:trade-off' }))
  assert.deepEqual(texts([evidence('abcdef1234'), [gate, fork]]), ['1.1|which?'], 'no diff probe is needed here')
  assert.deepEqual(texts([evidence('1234567'), [gate, fork]]), [])
  assert.deepEqual(texts([['merge:1.1', { status: 'merged', gate_sha: '1234567' }], [gate, fork]]), [], 'the gated tip stands in for an absent evidence reply')
  assert.deepEqual(texts([['gate-audit:phase-2:integrated-tip', fork], ['gate-audit:phase-2:end-state', fork]]), ['phase-2-integrated-tip|which?', 'phase-2-end-state|which?'])
  assert.deepEqual(texts([[gate, seat(behavior({ rationale: 'execution evidence unreliable' }))]]), [], 'an environment note stays a note')
})

test('steer-watch: the sweep and the terminal pass share a label but not their rules', () => {
  const row = seat({ severity: 'Minor', title: 'no fix here', findingClass: 'behavior' })
  assert.deepEqual(texts([['audit:p2-polish:correctness', row]]), ['p2-polish|no fix here'])
  assert.deepEqual(texts([['terminal:phase-2', { status: 'implemented' }], ['audit:p2-polish:correctness', row]]), [], 'the terminal pass files a defaulted Minor')
  assert.deepEqual(texts([['terminal:phase-2', { status: 'implemented' }], ['audit:p2-polish:correctness', seat(behavior({}))]]), ['p2-polish|wrong at run time'])
})

test('steer-watch: a question of a late fix goes to its origin task, and waits for the probe that decides it', () => {
  const tradeOff = seat(ask('which?', { disposition: 'follow-up', barrier: 'barrier:trade-off' }), ask('plain?'))
  const audit = ['audit:p2-latefix-1:correctness', tradeOff], probe = files => ['diff-probe:p2-latefix-1', files], fix = n => [`late-fix:1.1:r${n}`, { status: 'implemented' }]
  assert.deepEqual(texts([fix(1), audit]), ['1.1|plain?'], 'the probe did not run yet')
  assert.deepEqual(texts([fix(1), audit, probe({ diff_files: ['a.js'] })]), ['1.1|which?', '1.1|plain?'])
  assert.deepEqual(texts([fix(1), audit, probe('failed')]), ['1.1|plain?'])
  // This row is an ask only when no probe exists, so before the probe ends the watcher must not guess.
  const fileless = ['audit:p2-latefix-1:security', seat({ severity: 'Nit', title: 'fileless', findingClass: 'behavior', suggested_fix: 'guard it' })]
  assert.deepEqual(texts([fix(1), fileless]), [])
  assert.deepEqual(texts([fix(1), fileless, probe('failed')]), ['1.1|fileless'])
  assert.deepEqual(texts([fix(1), fileless, probe({ diff_files: ['a.js'] })]), [])
  assert.deepEqual(texts([fix(1), probe({ diff_files: [] }), audit]), ['1.1|plain?'], 'an "already fixed" probe is not the fix probe')
  assert.deepEqual(texts([['diff-probe:1.1', { diff_files: [] }], fix(1), audit]), ['1.1|which?', '1.1|plain?'], 'the probe of the origin task is enough')
  const noteFix = ['late-fix:1.1:n0a1b2c3d:r1', { status: 'implemented' }]
  assert.deepEqual(texts([['diff-probe:1.1', { diff_files: [] }], noteFix, audit]), ['1.1|which?', '1.1|plain?'], 'the late fix of a note names the same origin task')
})

test('steer-watch: only the last audit round of a task parks, as in the engine', () => {
  // PIN is the step that the engine runs for a task when it has read every seat of an audit round.
  const one = ['audit:1.1:correctness', seat(ask('one?'))], quiet = l => [l, seat()], fix = r => ['fix:1.1:r1', r]
  assert.deepEqual(texts([one, PIN, fix({ status: 'implemented' }), quiet('audit:1.1:correctness'), PIN]), [], 'not repeated after the fix')
  assert.deepEqual(texts([one, PIN, fix({ status: 'implemented' }), one, PIN]), ['1.1|one?'], 'repeated after the fix')
  assert.deepEqual(texts([one, PIN, fix({ status: 'blocked' })]), ['1.1|one?'], 'a blocked fix worker leaves the last round standing')
  assert.deepEqual(texts([one, PIN, ['fix:1.2:r1', { status: 'implemented' }], quiet('audit:1.2:correctness'), ['audit-pin:1.2', {}], quiet('audit:1.2:correctness:rebut'), ['audit-pin:1.2', {}]]), ['1.1|one?'], 'another task changes nothing')
  assert.deepEqual(texts([one, PIN, quiet('audit:1.1:correctness:rebut'), PIN]), [], 'a rebuttal replaces the round')
  assert.deepEqual(texts([one, PIN, ['audit:1.1:correctness:rebut', seat(ask('two?'))], ['audit:1.1:security:opus:rebut', seat(ask('three?'))], PIN]), ['1.1|two?', '1.1|three?'], 'rebuttal seats run side by side')
  assert.deepEqual(texts([one, PIN, ['ace:polish:1.1:a1', { status: 'implemented' }], quiet('audit:1.1:correctness'), PIN]), ['1.1|one?'], 'an ace re-audit adds to the round before it')
  const rebuttal = ['audit:1.1:correctness:rebut', seat(ask('two?'))], ace = ['ace:polish:1.1:a1', { status: 'implemented' }]
  assert.deepEqual(texts([one, PIN, rebuttal, PIN, ace, ['audit:1.1:correctness', seat(ask('three?'))], PIN]), ['1.1|two?', '1.1|three?'], 'an ace re-audit after a rebuttal parks its own rows beside it')
  assert.deepEqual(texts([one, PIN, rebuttal, PIN, ace, quiet('audit:1.1:correctness'), PIN, quiet('audit:1.1:correctness:rebut'), PIN]), ['1.1|two?'], 'a second rebuttal of one fix round does not replace the one before it')
})

test('steer-watch: an audit round replaces nothing before the engine has read it', () => {
  const one = ['audit:1.1:correctness', seat(ask('one?'))], quiet = l => [l, seat()], fix = n => [`fix:1.1:r${n}`, { status: 'implemented' }], kept = ['1.1|one?']
  const again = 'audit:1.1:correctness', second = 'audit:1.1:security', rebut = again + ':rebut', ace = ['ace:polish:1.1:a1', { status: 'implemented' }]
  // The seats of one round start side by side: every `started` row of `pair` comes before its first end row.
  const pair = (a, b) => ({ pair: [a, b] })
  const sideBySide = items => {
    const rows = [{ type: 'launched', inputSha256: 'a'.repeat(64) }]
    let n = 0
    for (const item of items) {
      const ends = []
      for (const [label, result] of item.pair || [item]) {
        const agentId = 'a' + n, key = 'v2:' + n++
        rows.push({ type: 'started', key, agentId, label, phase: 'Audit' })
        if (result) ends.push(result === 'failed' ? { type: 'failed', key, agentId } : { type: 'result', key, agentId, result, toolsUsed: 3 })
      }
      rows.push(...ends)
    }
    return parkedQuestions(rows, 'L').map(q => q.task + '|' + q.question)
  }
  // A round that still runs.
  assert.deepEqual(texts([one, PIN, [rebut]]), kept, 'a rebuttal that runs')
  assert.deepEqual(texts([one, PIN, fix(1), [again]]), kept, 'a re-audit that runs')
  assert.deepEqual(sideBySide([one, PIN, pair(quiet(rebut), ['audit:1.1:security:opus:rebut'])]), kept, 'one rebuttal seat returned and one runs')
  assert.deepEqual(sideBySide([one, PIN, fix(1), pair(quiet(again), [second])]), kept, 'one re-audit seat returned and one runs')
  assert.deepEqual(sideBySide([one, PIN, fix(1), [second], quiet(again), PIN]), kept, 'a step for the task starts while a seat runs')
  assert.deepEqual(sideBySide([one, PIN, fix(1), pair([again, seat(ask('two?'))], [second])]), ['1.1|one?', '1.1|two?'], 'a question of the running round is listed beside the earlier one')
  // A round whose seats ended, before the engine starts its next step for the task. The dispatch limit can
  // delay the start of a seat until another seat of its round ended, and the engine runs a dropped seat again.
  assert.deepEqual(texts([one, PIN, fix(1), quiet(again)]), kept, 'every started seat ended')
  assert.deepEqual(texts([one, PIN, fix(1), quiet(again), ['audit-pin:1.2', {}], ['fix:1.2:r1', { status: 'implemented' }]]), kept, 'a step for another task is no sign')
  const late = [one, PIN, fix(1), quiet(again), [second, seat(ask('one?'))], PIN], lateRows = journal(...late)
  assert.deepEqual(texts(late), kept, 'a seat that starts late repeats the question')
  for (let n = 3; n <= lateRows.length; n++) assert.deepEqual(parkedQuestions(lateRows.slice(0, n), 'L').map(q => q.question), ['one?'], `the question never leaves the list (row ${n})`)
  assert.deepEqual(sideBySide([one, PIN, fix(1), pair(quiet(again), [second, 'failed']), [second, 'failed'], [second]]), kept, 'the engine runs a dropped seat again')
  assert.deepEqual(sideBySide([one, PIN, fix(1), pair(quiet(again), [second, 'failed']), [second, 'failed'], [second, 'failed']]), kept, 'a round with a missing seat gets no pin')
  assert.deepEqual(sideBySide([one, PIN, fix(1), pair(quiet(again), [second, 'failed']), [second, 'failed'], quiet(second), PIN]), [], 'a dropped seat returned on its retry')
  // A round where no seat returned.
  assert.deepEqual(texts([one, PIN, fix(1), [again, 'failed'], PIN]), kept, 'the re-audit seat failed')
  assert.deepEqual(texts([one, PIN, [rebut, 'failed'], PIN]), kept, 'the rebuttal seat failed')
  const empty = journal(one, PIN, fix(1), [again, 'none'], PIN).map(r => r.result === 'none' ? { ...r, result: null } : r)
  assert.equal(empty.filter(r => r.type === 'result' && r.result === null).length, 1)
  assert.deepEqual(parkedQuestions(empty, 'L').map(q => q.question), ['one?'], 'a result row that holds no result is no returned seat')
  // Each next step of the engine for the task is the sign, at its start.
  for (const next of [PIN, ['fix:1.1:r2'], [rebut], ['merge:1.1'], ['ace:polish:1.1:a1'], ['pin-transfer:1.1']]) assert.deepEqual(texts([one, PIN, fix(1), quiet(again), next]), [], next[0])
  // A complete round stays complete, whatever starts after it.
  assert.deepEqual(texts([one, PIN, fix(1), quiet(again), PIN, fix(2), [again]]), [], 'the next re-audit runs')
  assert.deepEqual(sideBySide([one, PIN, fix(1), quiet(again), PIN, ace, pair(quiet(again), [second])]), [], 'one seat of an ace re-audit returned and one runs')
  assert.deepEqual(texts([one, PIN, fix(1), quiet(again), PIN, ace, [again], ['diff-probe:1.1', { diff_files: ['a.js'] }]]), [], 'a step for the task starts while an ace re-audit runs')
  assert.deepEqual(texts([one, PIN, fix(1), [again, seat(ask('two?'))], PIN, fix(2), [again]]), ['1.1|two?'], 'the round before the running one is the one that stands')
  assert.deepEqual(texts([one, PIN, ['fix:1.2:r1', { status: 'implemented' }], ['audit:1.2:correctness']]), kept, 'a running re-audit of another task')
})

test('steer-watch: the engine starts the audit pin of a task after it has read every seat of the round', () => {
  // The round rule reads this order from the journal: the seats, the retry passes, then the pin step.
  const round = slice('let results = await parallel(roster.map(seat => () => runSeat(seat)))', "label: 'audit-pin:' + task.id,")
  const order = ['await parallel(roster.map(', 'const retried = await parallel(dropped.map(', 'resolved = await dispatchSite(', "label: 'audit-pin:' + task.id,"].map(s => round.indexOf(s))
  assert.ok(order.every(i => i >= 0), 'each step is in the audit round: ' + order)
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
})

test('steer-watch: a ruling on a shown question is accepted while its re-audit runs, and the question is withdrawn when the engine has read the re-audit without it', t => {
  // The watcher exits when it shows a new question, so each journal adds one of another task.
  const p = launched(t), one = ['audit:1.1:correctness', seat(ask('one?'))], redo = ['fix:1.1:r1', { status: 'implemented' }], other = q => ['audit:1.2:security', seat(ask(q))]
  const see = (...steps) => { writeFileSync(p.journal, lines(journal(...steps))); const r = p.watch(); assert.equal(r.code, EXIT.ok, r.err); return r.out }
  const first = () => p.status().questions.find(q => q.question === 'one?'), rule = ruling => p.note('ruling', 'do it', '--question', first().id, '--ruling', ruling)
  assert.match(see(one, PIN), /one\?/)
  assert.doesNotMatch(see(one, PIN, redo, ['audit:1.1:correctness'], other('two?')), /one\?/, 'it is not printed twice')
  assert.equal(first().withdrawnAt, undefined, 'the question stays open while the re-audit runs')
  const during = rule('fix')
  assert.equal(during.code, 0, during.err)
  see(one, PIN, redo, ['audit:1.1:correctness', seat()], other('two?'), other('three?'))
  assert.equal(first().withdrawnAt, undefined, 'the seat ended, and the engine has not read the round yet')
  see(one, PIN, redo, ['audit:1.1:correctness', seat()], PIN, other('two?'), other('three?'), other('four?'))
  assert.ok(first().withdrawnAt, 'the re-audit ended without the question')
  assert.match(rule('drop').err, /not open/)
  // The ruling that was accepted still gets an ending.
  const end = p.receipts({ operatorNotes: [], asks: [] })
  assert.equal(end.code, 0, end.err)
  assert.match(end.out, new RegExp(`^${during.out.trim()}  ruling  expired  `, 'm'))
})

test('steer-watch: a ruling on a shown question is accepted while its rebuttal runs', t => {
  const p = launched(t), one = ['audit:1.1:correctness', seat(ask('one?'))], other = q => ['audit:1.2:security', seat(ask(q))]
  const see = (...steps) => { writeFileSync(p.journal, lines(journal(...steps))); const r = p.watch(); assert.equal(r.code, EXIT.ok, r.err) }
  const first = () => p.status().questions.find(q => q.question === 'one?'), rule = () => p.note('ruling', 'do it', '--question', first().id, '--ruling', 'drop')
  see(one, PIN)
  see(one, PIN, ['audit:1.1:correctness:rebut'], other('two?'))
  assert.equal(first().withdrawnAt, undefined)
  const during = rule()
  assert.equal(during.code, 0, during.err)
  see(one, PIN, ['audit:1.1:correctness:rebut', seat()], PIN, other('two?'), other('three?'))
  assert.ok(first().withdrawnAt)
})

test('steer-watch: a shown question that the engine did not park is withdrawn, and comes back when it is raised again', t => {
  const p = launched(t), one = ['audit:1.1:correctness', seat(ask('one?'))], other = q => ['audit:1.2:security', seat(ask(q))], redo = ['fix:1.1:r1', { status: 'implemented' }]
  const see = (...steps) => { writeFileSync(p.journal, lines(journal(...steps))); const r = p.watch(); assert.equal(r.code, EXIT.ok, r.err); return r.out }
  const first = () => p.status().questions.find(q => q.question === 'one?'), rule = () => p.note('ruling', 'do it', '--question', first().id, '--ruling', 'fix')
  see(one, PIN)
  see(one, PIN, redo, ['audit:1.1:correctness', seat()], PIN, other('two?'))
  assert.ok(first().withdrawnAt)
  assert.match(rule().err, /not open/)
  assert.doesNotMatch(see(one, PIN, redo, one, PIN, other('two?'), other('three?')), /one\?/, 'it is not printed twice')
  assert.equal(first().withdrawnAt, undefined)
  assert.equal(rule().code, 0)
  // The asks of the phase return decide at the end.
  assert.equal(p.receipts({ operatorNotes: [], asks: [{ task: '1.1', question: 'one?', fork: [] }, { task: '1.2', question: 'two?', fork: [] }] }).code, 0)
  assert.deepEqual(p.status().questions.map(q => [q.question, !!q.withdrawnAt]), [['one?', false], ['two?', false], ['three?', true]])
})

test('steer-watch: the watcher prints each parked question once, records it and exits', t => {
  const p = launched(t)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('one?'), ask('one?', { title: 'again' }))])))
  const first = p.watch()
  assert.equal(first.code, EXIT.ok, first.err)
  assert.equal(first.out.match(/one\?/g).length, 1)
  assert.match(first.out, /task 1\.1 · Minor · a\.js:3 · 1\.1:correctness[\s\S]*1\. yes\n {2}2\. no\n {2}why: because/)
  const [q] = p.status().questions
  assert.equal(q.id, questionId(p.init.launch, '1.1', 'one?'))
  assert.ok(q.shownAt)
  // A second watcher shows only what is new, although the journal still holds the first question.
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('one?'))], ['audit:1.2:security', seat(ask('two?\nPROBLEM: false', { rationale: 'red \u001b[31m text\nQUESTION q00000000' }))])))
  const second = p.watch()
  assert.equal(second.code, EXIT.ok, second.err)
  assert.match(second.out, /two\?/)
  assert.doesNotMatch(second.out, /one\?|\u001b/, 'no repeat and no control character')
  // Agent text keeps its lines, but none of them starts where a line of the script starts.
  assert.match(second.out, /^ +QUESTION q00000000/m)
  assert.doesNotMatch(second.out, /^QUESTION q00000000/m)
  for (const out of [second.out, ok(p.dir, 'status')]) {
    assert.match(out, /^ {4}PROBLEM: false/m)
    assert.doesNotMatch(out, /^PROBLEM/m)
  }
  assert.equal(p.status().questions.length, 2)
})

test('steer-watch: a running watcher wakes on a new line, and a half-written line is not read', async t => {
  const p = launched(t), rows = journal(['audit:1.1:correctness', seat(ask('late one?'))]), last = JSON.stringify(rows.pop())
  writeFileSync(p.journal, lines(rows) + last.slice(0, 40))
  assert.deepEqual(readRows(readFileSync(p.journal, 'utf8')).bad, 0)
  assert.equal(readRows(lines(rows) + last).rows.length, 3, 'a whole last line counts before its newline')
  const child = spawn(process.execPath, [SCRIPT, 'watch', ...p.at, '--transcript', p.transcript, '--poll-ms', '20'], { cwd: p.dir })
  let out = ''
  child.stdout.on('data', d => { out += d })
  const ended = new Promise(resolve => child.on('close', resolve))
  while (p.status().launches[0].watch?.state !== 'reading') await new Promise(resolve => setTimeout(resolve, 20))
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.equal(out, '')
  assert.equal(child.exitCode, null, 'it waits')
  appendFileSync(p.journal, last.slice(40) + '\n')
  assert.equal(await ended, EXIT.ok)
  assert.match(out, /late one\?/)
})

test('steer-watch: the watcher ends with its own code when the launch ended', t => {
  const p = launched(t)
  writeFileSync(p.journal, lines(journal(['work:1.1', { status: 'implemented' }])))
  assert.equal(p.receipts({ operatorNotes: [] }).code, 0)
  assert.equal(p.watch().code, EXIT.finished)
})

// ---- steer-start ----
test('steer-start: a journal that cannot be read gives a warning, its own exit code and a status row', t => {
  const p = launched(t)
  const cases = [[null, /ENOENT/], ['', /no complete line/], ['not json\n', /first journal line/], ['{"type":"launched"', /no complete line/],
    ['{"type":"launched"}\n{"type":"started","agentId":"a"}\n', /no label/]]
  for (const [text, why] of cases) {
    if (text !== null) writeFileSync(p.journal, text)
    const r = p.watch()
    assert.equal(r.code, EXIT.unreadable, String(text))
    assert.match(r.out, /^WARNING: .*The phase runs on/)
    assert.match(r.out, why)
    assert.equal(p.status().launches[0].watch.state, 'unreadable')
  }
  assert.equal(p.status().state, 'running', 'the run goes on')
})

test('steer-start: the watcher waits for a journal that appears within the limit', async t => {
  const p = launched(t)
  const child = spawn(process.execPath, [SCRIPT, 'watch', ...p.at, '--transcript', p.transcript, '--start-ms', '20000', '--poll-ms', '20'], { cwd: p.dir })
  const ended = new Promise(resolve => child.on('close', resolve))
  await new Promise(resolve => setTimeout(resolve, 200))
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('one?'))])))
  assert.equal(await ended, EXIT.ok)
})

test('steer-start: the close report lists each question that was not shown', t => {
  const p = launched(t)
  assert.equal(p.watch().code, EXIT.unreadable)
  const conflict = { task: '1.1', seat: 's', question: 'who is right?', fork: ['a', 'b'], finding: { severity: 'Major', file: 'a.js', seatConflict: { blocking: {} } } }
  assert.equal(p.receipts({ operatorNotes: [], asks: [conflict], handoff: { asks: [{ task: '1.1', question: 'who is right?', fork: ['a', 'b'] }] } }).code, 0)
  const r = p.close()
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /not shown q\w{8}: who is right\?/)
  assert.deepEqual(p.status().closeReports[0].notShown.map(q => q.question), ['who is right?'])
  assert.equal(p.status().questions[0].conflict, true)
})

test('steer-start: a watcher that starts after receipts changes no question', t => {
  const p = launched(t)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('dropped by the return?'))])))
  const conflict = { task: '1.1', seat: 's', question: 'who is right?', fork: ['a', 'b'], finding: { severity: 'Major', file: 'a.js', seatConflict: { blocking: {} } } }
  assert.equal(p.receipts({ operatorNotes: [], asks: [conflict] }).code, 0)
  const late = p.watch()
  assert.equal(late.code, EXIT.finished, late.err)
  assert.doesNotMatch(late.out, /QUESTION/)
  assert.equal(p.close().code, 0)
  assert.deepEqual(p.status().closeReports[0].notShown.map(q => q.question), ['who is right?'])
})

test('steer-start: a watcher that starts after a launch died leaves the journal questions to close', t => {
  const p = launched(t)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('only in the journal?'))])))
  ok(p.dir, 'receipts', ...p.at, '--ref', 'work', '--died')
  const late = p.watch()
  assert.equal(late.code, EXIT.finished, late.err)
  assert.doesNotMatch(late.out, /QUESTION/)
  assert.match(p.close().out, /not shown q\w{8}: only in the journal\?/)
})

// The oracle is the exit code and the printed text of the script, never a helper of steer.mjs.
test('steer-start: a watcher that starts on an ended launch with an unreadable journal says that the launch ended', t => {
  const ends = { died: p => ok(p.dir, 'receipts', ...p.at, '--ref', 'work', '--died'), returned: p => assert.equal(p.receipts({ operatorNotes: [] }).code, 0) }
  const faults = { missing: null, empty: '', 'not JSON': 'not json\n', 'no label': '{"type":"launched"}\n{"type":"started","agentId":"a"}\n' }
  for (const [how, end] of Object.entries(ends)) {
    for (const [fault, text] of Object.entries(faults)) {
      const p = launched(t), name = `${how}, journal ${fault}`
      // The same journal on a live launch is the control: it is unreadable, and the phase runs on.
      if (text !== null) writeFileSync(p.journal, text)
      const live = p.watch()
      assert.equal(live.code, EXIT.unreadable, name)
      assert.match(live.out, /The phase runs on/, name)
      end(p)
      const late = p.watch()
      assert.equal(late.code, EXIT.finished, name + late.err)
      assert.equal(late.out, 'The launch ended, so the watcher stops.\n', name)
      assert.match(late.err, /cannot read the journal/, name)
      assert.equal(p.status().launches[0].watch.state, 'unreadable', name)
    }
  }
})

test('steer-start: close reads the journal of a launch that returned nothing', t => {
  const p = launched(t)
  assert.equal(p.watch().code, EXIT.unreadable)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('only in the journal?'))])))
  ok(p.dir, 'receipts', ...p.at, '--ref', 'work', '--died')
  assert.match(p.close().out, /not shown q\w{8}: only in the journal\?/)
})

test('steer-start: close lists a question that waits for a seat or a probe that a killed launch never ended', t => {
  const fix = ['late-fix:1.1:r1', { status: 'implemented' }], fileless = ['audit:p2-latefix-1:security', seat(behavior({ title: 'fileless', suggested_fix: 'guard it' }))]
  const cases = {
    'an earlier polish seat has no end row': [[['audit:p2-polish:correctness', null], ['audit:p2-polish:security', seat(behavior({}))]], 'wrong at run time'],
    'the probe of a late fix did not start': [[fix, fileless], 'fileless'],
    'the probe of a late fix was not asked again': [[fix, fileless, ['diff-probe:p2-latefix-1', { diff_files: [], detail: 'a.js' }]], 'fileless'],
  }
  for (const [name, [steps, question]] of Object.entries(cases)) {
    const rows = journal(...steps), p = launched(t)
    assert.deepEqual(parkedQuestions(rows, 'L'), [], name + ': the watcher waits')
    assert.deepEqual(parkedQuestions(rows, 'L', true).map(q => q.question), [question], name)
    // The watcher records where the journal is.
    assert.equal(p.watch().code, EXIT.unreadable, name)
    writeFileSync(p.journal, lines(rows))
    ok(p.dir, 'receipts', ...p.at, '--ref', 'work', '--died')
    assert.equal(p.close().code, 0, name)
    const [report] = p.status().closeReports
    assert.deepEqual([report.notShown, report.unanswered].map(l => l.map(q => q.question)), [[question], [question]], name)
  }
})

test('steer-start: a question that was shown is not in that list', t => {
  const p = launched(t)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('one?'))])))
  p.watch()
  assert.equal(p.receipts({ operatorNotes: [], asks: [{ task: '1.1', question: 'one?', fork: [] }] }).code, 0)
  assert.equal(p.close().code, 0)
  const [report] = p.status().closeReports
  assert.deepEqual(report.notShown, [])
  assert.deepEqual(report.unanswered.map(q => q.question), ['one?'])
})

// ---- note-receipt ----
const change = (p, text = 'add a flag', ...more) => { const r = p.note('change', text, '--task', '1.2', ...more); assert.equal(r.code, 0, r.err); return r.out.trim() }

test('note-receipt: close fails until every note has an ending and every expired note moves on', t => {
  const p = launched(t), a = change(p), b = change(p), c = change(p), d = change(p)
  const open = p.close()
  assert.equal(open.code, EXIT.refused)
  assert.match(open.out, new RegExp(`PROBLEM: note ${a} has no ending`))
  const r = p.receipts({ operatorNotes: [{ id: a, ending: 'applied', sha: 'abcdef1' }, { id: b, ending: 'refused', reason: 'a seat escalated' }, { id: c, ending: 'expired', reason: 'budget' }] })
  assert.equal(r.code, 0, r.err)
  assert.match(r.out, new RegExp(`${d} {2}change {2}expired {2}the phase read no note`))
  assert.equal(p.close().code, EXIT.refused)
  const bad = [[{ note: c }], [{ note: c, returned: ' ' }], [{ note: c, nextTask: '3.1', dispatch: 'x' }], [{ note: a, nextTask: '3.1' }], [{ note: 'n0', nextTask: '3.1' }], {}]
  for (const moves of bad) assert.equal(p.close('--moves', p.file('moves.json', moves)).code, EXIT.refused, JSON.stringify(moves))
  assert.match(p.close('--moves', p.file('moves.json', [{ note: c, nextTask: '3.1' }])).out, new RegExp(`PROBLEM: note ${d} expired`))
  const done = p.close('--moves', p.file('moves.json', [{ note: d, returned: 'too large for one dispatch' }]), '--final')
  assert.equal(done.code, 0, done.out)
  const s = p.status(), [report] = s.closeReports
  assert.deepEqual(report.openNotes, [{ id: d, text: 'add a flag', reason: 'too large for one dispatch' }])
  assert.deepEqual(report.notes.map(n => n.ending), ['applied', 'refused', 'expired', 'expired'])
  assert.equal(s.closeReports.length, 1, 'a second close replaces the report')
  assert.equal(s.state, 'done')
  assert.deepEqual(s.receipts.map(x => [x.note, x.ending, x.text]), [a, b, c, d].map((n, i) => [n, report.notes[i].ending, 'add a flag']))
})

test('note-receipt: a merged commit with the trailer turns an expired note into an applied one', t => {
  const p = launched(t), [trailer, prose, reverted, elsewhere] = [change(p), change(p), change(p), change(p)]
  const commit = (id, body) => { git(p.dir, 'commit', '-q', '--allow-empty', '-m', `work\n\n${body ?? 'Late-Fix: 1.2:0\nOperator-Note: ' + id}`); return git(p.dir, 'rev-parse', 'HEAD') }
  const sha = commit(trailer)
  commit(prose, `The line Operator-Note: ${prose} is only text here.\n\nmore words`)
  commit(null, `This reverts commit ${commit(reverted)}.`)
  git(p.dir, 'checkout', '-q', '-b', 'side'); commit(elsewhere); git(p.dir, 'checkout', '-q', 'work')
  assert.equal(p.receipts({ operatorNotes: [{ id: trailer, ending: 'expired', reason: 'the reply was lost' }] }).code, 0)
  const by = id => p.status().receipts.find(r => r.note === id)
  assert.equal(by(trailer).ending, 'applied')
  assert.equal(by(trailer).sha, sha)
  for (const id of [prose, reverted, elsewhere]) assert.equal(by(id).ending, 'expired', id)
  // A later look finds the merge. An applied receipt never goes back.
  git(p.dir, 'merge', '-q', 'side')
  assert.equal(p.receipts({ operatorNotes: [{ id: trailer, ending: 'refused' }] }).code, 0)
  assert.equal(by(elsewhere).ending, 'applied')
  assert.equal(by(trailer).ending, 'applied')
  const rows = readFileSync(p.init.notesFile, 'utf8').trim().split('\n').map(l => JSON.parse(l))
  assert.equal(rows.filter(r => r.kind === 'receipt').length, 4, 'one receipt for each note')
})

test('note-receipt: a git error or a wrong return file ends no note', t => {
  const p = launched(t), id = change(p), before = readFileSync(p.init.notesFile, 'utf8')
  const from = p.file('return.json', { operatorNotes: [] })
  assert.equal(run(p.dir, 'receipts', ...p.at, '--ref', 'no-such-branch', '--from', from).code, EXIT.refused)
  for (const ret of [{ landed: [] }, [], { operatorNotes: [{ id, ending: 'done' }] }, { operatorNotes: [{ id, ending: 'applied' }, { id, ending: 'refused' }] }]) assert.equal(p.receipts(ret).code, EXIT.refused, JSON.stringify(ret))
  assert.equal(readFileSync(p.init.notesFile, 'utf8'), before)
  assert.equal(p.status().launches[0].endedAt, null)
  assert.equal(run(p.dir, 'receipts', ...p.at, '--ref', 'work').code, EXIT.usage)
  assert.equal(run(p.dir, 'receipts', ...p.at, '--ref', 'work', '--died').code, 0)
  assert.equal(p.status().receipts[0].ending, 'expired')
  assert.equal(p.note('change', 'too late', '--task', '1.2').code, EXIT.refused, 'no read is left')
})

test('note-receipt: close fails while a plan lacks the text of an applied End-state note', t => {
  const p = launched(t), from = git(p.dir, 'rev-parse', 'HEAD'), planFile = join(p.dir, 'plan.md')
  git(p.dir, 'checkout', '-q', '--detach')
  writeFileSync(planFile, PLAN('New text · check: `b`')); git(p.dir, 'commit', '-q', '-am', 'plan change')
  const to = git(p.dir, 'rev-parse', 'HEAD')
  git(p.dir, 'checkout', '-q', 'work'); git(p.dir, 'update-ref', 'refs/remotes/origin/work', from)
  const args = ['--ordinal', '1', '--plan-file', 'plan.md', '--from', from]
  const id = p.note('end-state', 'use b', ...args, '--to', to.slice(0, 12)).out.trim()
  const row = JSON.parse(readFileSync(p.init.notesFile, 'utf8'))
  assert.deepEqual([row.ordinal, row.oldText, row.newText, row.planCommit, row.planFile], [1, 'Old text goes on · check: `a`', 'New text · check: `b`', to, 'plan.md'])
  assert.equal(p.note('end-state', 'same', ...args, '--to', from).code, EXIT.refused)
  assert.equal(p.note('end-state', 'none', '--ordinal', '9', ...args.slice(2), '--to', to).code, EXIT.refused)
  assert.equal(p.note('end-state', 'out', '--ordinal', '1', '--plan-file', '../plan.md', '--from', from, '--to', to).code, EXIT.usage)
  p.receipts({ operatorNotes: [{ id, ending: 'applied' }] })
  const both = p.close()
  assert.equal(both.code, EXIT.refused)
  assert.match(both.out, /PROBLEM: the plan on origin\/work lacks/)
  assert.match(both.out, /PROBLEM: the plan on the launch checkout .* lacks/)
  git(p.dir, 'update-ref', 'refs/remotes/origin/work', to)
  const local = p.close()
  assert.equal(local.code, EXIT.refused)
  assert.doesNotMatch(local.out, /origin\/work/)
  git(p.dir, 'merge', '-q', '--ff-only', to)
  assert.equal(p.close().code, 0)
})

test('note-receipt: the note limits hold', t => {
  const p = launched(t)
  assert.equal(p.note('change', 'x'.repeat(LIMITS.noteChars + 1), '--task', '1.2').code, EXIT.refused)
  assert.equal(p.note('change', ' \n', '--task', '1.2').code, EXIT.refused)
  for (let i = 0; i < LIMITS.openChars / LIMITS.noteChars; i++) change(p, 'x'.repeat(LIMITS.noteChars))
  const full = p.note('change', 'x', '--task', '1.2')
  assert.equal(full.code, EXIT.refused)
  assert.match(full.err, /open notes would have 8001 characters/)
  assert.equal(p.note('change', 'x').code, EXIT.usage, 'a change names a task or a file')
  assert.equal(p.note('stop', 'x', '--task', '1.2').code, EXIT.usage, 'a stop names its End states')
  assert.equal(p.note('stop', 'x', '--task', '1.2', '--end-states', '1,x').code, EXIT.usage)
  assert.equal(p.note('waive', 'x').code, EXIT.usage)
})

test('note-receipt: a stop note carries its task and End states, and a change note its file', t => {
  const p = launched(t), wrote = (kind, ...more) => { const r = p.note(kind, 'x', ...more); assert.equal(r.code, 0, r.err) }
  wrote('stop', '--task', '1.2', '--end-states', '3,1,3')
  wrote('stop', '--task', '1.3', '--end-states', 'none')
  wrote('change', '--file', './a/b.js')
  wrote('change', '--task', '1.2', '--file', 'a/c.js')
  // The row holds the kind, the text and the fields of its kind, and no other field.
  const rows = readFileSync(p.init.notesFile, 'utf8').trim().split('\n').map(l => { const { id, launch, at, sig, ...row } = JSON.parse(l); return row })
  assert.deepEqual(rows, [
    { kind: 'stop', text: 'x', task: '1.2', endStates: [3, 1] },
    { kind: 'stop', text: 'x', task: '1.3', endStates: [] },
    { kind: 'change', text: 'x', file: 'a/b.js' },
    { kind: 'change', text: 'x', task: '1.2', file: 'a/c.js' }
  ])
  const refusedArgs = [['stop', '--end-states', '1'], ['stop', '--task', '1.2', '--end-states', '0'], ['stop', '--task', '1.2', '--end-states', '1,'], ['stop', '--task', '1.2', '--end-states', 'none,1'],
    ['change', '--file', '../a.js'], ['change', '--file', 'a/../b.js'], ['change', '--file', '/a.js'], ['change', '--file', 'C:\\a.js'], ['change', '--task', '1.2', '--file', '../a.js']]
  for (const [kind, ...more] of refusedArgs) assert.equal(p.note(kind, 'x', ...more).code, EXIT.usage, more.join(' '))
  assert.equal(readFileSync(p.init.notesFile, 'utf8').trim().split('\n').length, rows.length, 'a refused note writes no row')
})

test('note-receipt: a ruling needs an open question that is no seat conflict', t => {
  const p = launched(t), id = q => questionId(p.init.launch, '1.1', q), rule = (q, ruling = 'fix') => p.note('ruling', 'do it', '--question', id(q), '--ruling', ruling)
  writeFileSync(p.journal, lines(journal(['audit:1.1:correctness', seat(ask('one?'), ask('two?'), ask('Seat conflict on a.js: who?'))])))
  assert.equal(rule('one?').code, EXIT.refused, 'the question is not known yet')
  p.watch()
  assert.equal(rule('one?', 'maybe').code, EXIT.usage)
  const r = rule('one?')
  assert.equal(r.code, 0, r.err)
  const row = JSON.parse(readFileSync(p.init.notesFile, 'utf8'))
  assert.deepEqual([row.kind, row.ruling, row.ask], ['ruling', 'fix', { task: '1.1', question: 'one?' }])
  assert.match(rule('one?', 'drop').err, /already rules it/)
  assert.match(rule('Seat conflict on a.js: who?').err, /seat conflict/)
  // An answer alone changes no ask of the engine, so the ruling note can still follow it.
  ok(p.dir, 'answer', '--run', p.runDir, '--question', id('two?'), '--words-file', p.file('w.txt', 'yes, drop it'), '--source', 'session-2')
  assert.equal(rule('two?', 'drop').code, 0)
  assert.deepEqual(p.status().questions.map(q => q.ruling?.ruling ?? null), ['fix', 'drop', null])
})

// ---- note-key ----
test('note-key: the signature covers every field and the launch', () => {
  const key = 'k'.repeat(64), row = signRow({ id: 'n1', launch: 'L1', kind: 'end-state', at: 't', text: 'é "x"\n😀', ordinal: 1, oldText: 'a', newText: 'b', planCommit: 'c', planFile: 'p', ask: { task: '1', question: 'q' } }, key)
  assert.ok(verifyRow(row, key, 'L1'))
  assert.ok(verifyRow(JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(row).reverse()))), key, 'L1'), 'the order of the keys does not count')
  for (const k of Object.keys(row).filter(k => k !== 'sig')) {
    assert.ok(!verifyRow({ ...row, [k]: k === 'ask' ? { task: '1', question: 'other' } : row[k] + 'x' }, key, k === 'launch' ? 'L1x' : 'L1'), `a changed ${k} is refused`)
    const { [k]: _, ...less } = row
    assert.ok(!verifyRow(less, key, 'L1'), `a missing ${k} is refused`)
  }
  assert.ok(!verifyRow({ ...row, extra: 1 }, key, 'L1'), 'an added field is refused')
  assert.ok(!verifyRow(row, key, 'L2'), 'a note of another launch is refused')
  assert.ok(!verifyRow(row, 'K'.repeat(64), 'L1'))
  assert.ok(!verifyRow(row, '', 'L1'))
  for (const sig of [undefined, null, '', 'zz', row.sig.slice(1), row.sig + '0']) assert.ok(!verifyRow({ ...row, sig }, key, 'L1'), String(sig))
  assert.match(signedText(row), /^[\x20-\x7e]*$/, 'the signed text is ASCII, so the engine needs no text encoder')
  assert.equal(signedText({ b: 'é', a: { d: 1, c: [2] }, sig: 'x' }), '{"a":{"c":[2],"d":1},"b":"\\u00e9"}')
  // printf '{"a":1}' | openssl dgst -sha256 -hmac key
  assert.equal(signRow({ a: 1 }, 'key').sig, '88a67f24bbcdaed0e6c997404bb79a743baf44c6bab2f4c27328e3009d22e342')
})

test('note-key: each launch gets its own random key, in a file that only the owner reads', t => {
  const p = launched(t), second = JSON.parse(ok(p.dir, 'init', '--run', p.runDir, '--phase', '3', '--working', 'work'))
  assert.match(p.init.noteKey, /^[0-9a-f]{64}$/)
  assert.notEqual(p.init.noteKey, second.noteKey)
  assert.notEqual(p.init.notesFile, second.notesFile)
  assert.doesNotMatch(readFileSync(join(p.runDir, STATUS_FILE), 'utf8'), new RegExp(p.init.noteKey), 'the status file never holds the key')
  if (process.platform !== 'win32') assert.equal(statSync(join(p.runDir, p.init.launch + '.key')).mode & 0o077, 0)
  change(p)
  assert.ok(verifyRow(JSON.parse(readFileSync(p.init.notesFile, 'utf8')), p.init.noteKey, p.init.launch), 'the printed key checks the note')
})

test('note-key: a row with no valid signature counts nowhere and is reported', t => {
  const p = launched(t), id = change(p), good = JSON.parse(readFileSync(p.init.notesFile, 'utf8'))
  const { sig, ...unsigned } = good
  const forged = [{ ...good, text: 'changed' }, { ...unsigned, id: 'nforged' }, signRow({ note: id, kind: 'receipt', launch: p.init.launch, ending: 'applied', at: '9' }, 'wrong')]
  appendFileSync(p.init.notesFile, forged.map(r => JSON.stringify(r) + '\n').join('') + 'not json\n')
  const r = p.close()
  assert.match(r.out, new RegExp(`PROBLEM: note ${id} has no ending`), 'a forged receipt is no ending')
  assert.doesNotMatch(r.out, /nforged|changed/)
  assert.equal(p.status().closeReports[0].badRows, 4)
  assert.match(p.receipts({ operatorNotes: [{ id, ending: 'applied' }, { id: 'nforged', ending: 'refused' }] }).out, /skipped a receipt for nforged/)
  assert.equal(p.close().code, 0)
  assert.match(readFileSync(p.init.notesFile, 'utf8'), /nforged/, 'the forged rows stay as evidence')
})

test('note-key: a copy of an older signed receipt does not replace the newer one', t => {
  const p = launched(t), id = change(p)
  p.receipts({ operatorNotes: [] })
  const old = readFileSync(p.init.notesFile, 'utf8').trim().split('\n').find(l => l.includes('"receipt"'))
  assert.equal(p.close('--moves', p.file('moves.json', [{ note: id, nextTask: '3.1' }])).code, 0)
  appendFileSync(p.init.notesFile, old + '\n')
  assert.equal(p.close().code, 0)
})

test('note-key: a launch without its key takes no note', t => {
  const p = launched(t)
  for (const text of ['', null]) {
    if (text === null) rmSync(join(p.runDir, p.init.launch + '.key')); else writeFileSync(join(p.runDir, p.init.launch + '.key'), text)
    const r = p.note('change', 'x', '--task', '1.2')
    assert.equal(r.code, EXIT.refused)
    assert.match(r.err, /no run key/)
  }
})

// ---- run-status ----
test('run-status: a run with no launch keeps its questions, rounds and close report', t => {
  const r = repo(t), at = ['--run', r.runDir], record = body => run(r.dir, 'record', ...at, '--file', r.file('rec.json', body))
  const status = () => JSON.parse(readFileSync(join(r.runDir, STATUS_FILE), 'utf8'))
  ok(r.dir, 'init', ...at, '--skill', 'zero-in')
  assert.deepEqual(readdirSync(r.runDir), [STATUS_FILE], 'no notes file and no key')
  assert.equal(record({ state: 'waiting', rounds: 2, questions: [{ question: 'one?' }, { question: 'two?', fork: ['a', 'b'] }] }).code, 0)
  const [one, two] = status().questions
  ok(r.dir, 'answer', ...at, '--question', one.id, '--words-file', r.file('w.txt', 'Yes. Do "one".\n'), '--source', 'session-9')
  let s = status()
  assert.deepEqual([s.rounds, s.state, s.skill], [2, 'waiting', 'zero-in'], 'an answer never changes the round count')
  assert.deepEqual(s.answers.map(a => [a.question, a.words, a.source]), [[one.id, 'Yes. Do "one".', 'session-9']])
  ok(r.dir, 'init', ...at, '--skill', 'zero-in')
  assert.equal(status().rounds, 2, 'a second init keeps the file')
  for (const bad of [{ rounds: 1 }, { rounds: -1 }, { rounds: '3' }, { state: 'odd' }, { questions: [{}] }, { questions: [{ question: 'one?' }] }, { round: 3 }, []]) assert.equal(record(bad).code, EXIT.refused, JSON.stringify(bad))
  assert.equal(record({ state: 'done', rounds: 3, questions: [], close: { verdict: 'clean' } }).code, 0)
  s = status()
  assert.ok(s.questions.find(q => q.id === two.id).withdrawnAt, 'an open question that is not listed is withdrawn')
  assert.ok(!s.questions.find(q => q.id === one.id).withdrawnAt)
  assert.deepEqual(s.closeReports.map(c => c.report), [{ verdict: 'clean' }])
})

test('run-status: an answer without the words, the question id or the source leaves the question open', t => {
  const r = repo(t), at = ['--run', r.runDir]
  ok(r.dir, 'init', ...at)
  ok(r.dir, 'record', ...at, '--file', r.file('rec.json', { questions: [{ question: 'one?' }] }))
  const status = () => JSON.parse(readFileSync(join(r.runDir, STATUS_FILE), 'utf8')), id = status().questions[0].id
  const full = { question: id, 'words-file': r.file('w.txt', 'yes'), source: 'session-2' }
  const answer = o => run(r.dir, 'answer', ...at, ...Object.entries(o).filter(([, v]) => v !== undefined).flatMap(([k, v]) => ['--' + k, v])).code
  for (const k of Object.keys(full)) for (const v of [undefined, '']) assert.notEqual(answer({ ...full, [k]: v }), 0, `${k}=${v}`)
  assert.notEqual(answer({ ...full, 'words-file': r.file('e.txt', ' \n') }), 0)
  assert.notEqual(answer({ ...full, question: 'q00000000' }), 0)
  assert.deepEqual([status().answers, status().questions[0].answeredAt], [[], undefined])
  assert.equal(answer(full), 0)
  assert.notEqual(answer(full), 0, 'one answer for one question')
})

test('run-status: two writers at once lose no row, and no temporary file stays', async t => {
  const p = launched(t), text = p.file('text.txt', 'x'), n = 8
  const codes = await Promise.all(Array.from({ length: n }, () => new Promise(resolve => spawn(process.execPath, [SCRIPT, 'note', ...p.at, '--kind', 'change', '--task', '1.2', '--text-file', text]).on('close', resolve))))
  assert.deepEqual(codes, Array(n).fill(0))
  assert.equal(readFileSync(p.init.notesFile, 'utf8').trim().split('\n').length, n)
  const files = readdirSync(p.runDir)
  assert.deepEqual(files.sort(), [p.init.launch + '.key', p.init.launch + '.notes', STATUS_FILE].sort())
  assert.ok(files.every(f => f.length <= 16), 'the names stay short for Windows')
})

// A write in place keeps the file and its `ino`. A rename puts another file under the name.
test('run-status: a note replaces the status file and the notes file whole', { skip: process.platform === 'win32' && 'win32 reports no stable ino, and it refuses a rename under an open reader' }, t => {
  const p = launched(t)
  assert.equal(p.note('change', 'first', '--task', '1.2').code, 0)
  for (const path of [join(p.runDir, STATUS_FILE), p.init.notesFile]) {
    const before = statSync(path).ino, old = readFileSync(path, 'utf8'), fd = openSync(path, 'r')
    t.after(() => closeSync(fd))
    assert.equal(p.note('change', 'next', '--task', '1.2').code, 0)
    assert.notEqual(readFileSync(path, 'utf8'), old, 'the note changed the file')
    assert.notEqual(statSync(path).ino, before, `${path} is another file after the write`)
    assert.equal(fstatSync(fd).ino, before)
    assert.equal(readFileSync(fd, 'utf8'), old, 'a reader that opened the old file still reads its old text')
  }
})

test('run-status: status lists the runs of every worktree and survives a broken file', t => {
  const p = launched(t), other = join(tempDir(t), 'wt')
  git(p.dir, 'worktree', 'add', '-q', '--detach', other)
  const runs = join(other, '.claude', 'war', 'runs')
  ok(other, 'init', '--run', join(runs, 'z1'), '--skill', 'zero-in')
  ok(other, 'record', '--run', join(runs, 'z1'), '--file', p.file('rec.json', { rounds: 4, questions: [{ question: 'which way?' }] }))
  mkdirSync(join(runs, 'broken')); writeFileSync(join(runs, 'broken', STATUS_FILE), '{')
  const out = ok(p.dir, 'status')
  assert.match(out, /^r1 {2}war {2}running {2}phase 2 /m)
  assert.match(out, /^z1 {2}zero-in {2}running {2}phase - {2}rounds 4 /m)
  assert.match(out, /open q\w{8}: which way\?/)
  assert.match(out, /^broken {2}UNREADABLE/m)
  assert.equal(JSON.parse(ok(p.dir, 'status', '--json')).length, 3)
})

test('run-status: init takes only a run folder that status can find', t => {
  const r = repo(t)
  for (const bad of [join(r.dir, 'r1'), join(r.dir, '.claude', 'war', 'runs'), join(r.dir, '.claude', 'war', 'runs', '-x')]) assert.equal(run(r.dir, 'init', '--run', bad).code, EXIT.usage, bad)
  assert.equal(run(r.dir, 'init', '--run', r.runDir, '--phase', '1').code, EXIT.usage, 'a phase launch names its working branch')
  assert.ok(!existsSync(r.runDir))
  assert.equal(run(r.dir, 'frobnicate').code, EXIT.usage)
  assert.equal(run(r.dir, 'status', '--odd').code, EXIT.usage)
})

test('run-status: the End-state reader takes the numbered item of the intent section only', () => {
  const plan = PLAN('Old text\n     goes on')
  assert.equal(endStateItem(plan, 1), 'Old text goes on')
  assert.equal(endStateItem(plan.replaceAll('\n', '\r\n'), 2), 'The gate is green · gate: `x`')
  assert.equal(endStateItem(plan.replace("## Commander's", "## AI-Commander's"), 1), 'Old text goes on')
  assert.equal(endStateItem(plan, 3), null)
  assert.equal(endStateItem('# no intent\n1. x\n', 1), null)
  assert.deepEqual([NOTE_KINDS, RULINGS, RECEIPT_ENDINGS], [['ruling', 'change', 'stop', 'end-state'], ['fix', 'file', 'drop'], ['applied', 'refused', 'expired']])
})
