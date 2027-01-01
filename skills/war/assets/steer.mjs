#!/usr/bin/env node
// steer.mjs — the note script (plan 2026-12-30-steer-a-running-phase Task 1.1). Node >= 24, no dependency.
//
// It owns every write to the notes file of a phase launch and to the run's status.json. The engine
// never writes either file: a helper relays the notes file, and the engine returns receipts.
//
// Usage (<run> is the run folder, `.claude/war/runs/<runId>`):
//   init     --run <run> [--phase <id> --working <branch> [--checkout <dir>] [--plan-file <repo path>] [--claimed <1,2|none>] [--afk]] [--skill <name>]
//              Give --afk when the launch has `run.afk`, and --plan-file always. Without them the watcher can
//              show a hot spot question, or a question on a stopped End state, that the engine does not hold.
//              --claimed takes the numbers, in the End-state list of the plan, that the launch claims. Without
//              it the watcher can hide a question that the engine holds: a stop can list an End state that
//              the launch does not claim.
//   record   --run <run> --file <json>       { state?, rounds?, questions?, close? }
//   watch    --run <run> --launch <id> --transcript <dir> [--start-ms <n>] [--poll-ms <n>]
//   note     --run <run> --launch <id> --kind <kind> --text-file <file>, plus by kind:
//              ruling     --question <id> --ruling <fix|file|drop>
//              change     --task <id> and/or --file <repo path>
//              stop       --task <id> --end-states <1,2|none>
//              end-state  --ordinal <n> --plan-file <repo path> --from <commit> --to <commit>
//   answer   --run <run> --question <id> --words-file <file> --source <session>
//   receipts --run <run> --launch <id> --ref <branch> (--from <phase return json> | --died)
//   close    --run <run> --launch <id> [--moves <json>] [--final]
//   status   [--json]
// Free text always comes from a file, so no operator word is ever parsed by a shell.
//
// Files in the run folder: status.json, and per launch <launch>.notes (one JSON row per line, signed)
// and <launch>.key (the run key, mode 0600). A worker's Bash can read the key: an accepted residual.
// The names are short because Windows limits a path to 260 characters.
//
// Signature: HMAC-SHA256, hex, over signedText(row), keyed by the ASCII bytes of the key string.
// signedText is plain ASCII, so the engine can recompute it without a text encoder.
//
// Exit codes: EXIT below. 1 is a refusal, 2 a usage error, 3 a journal that watch cannot read, and
// 4 a watch that ended because the launch ended (start no new one).

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { BARRIER_TOKENS, FINDING_CLASSES } from './land-decision.mjs'

export const NOTE_KINDS = ['ruling', 'change', 'stop', 'end-state']
export const RULINGS = ['fix', 'file', 'drop']
export const RECEIPT_ENDINGS = ['applied', 'refused', 'expired']
export const RUN_STATES = ['running', 'waiting', 'done', 'stopped']
export const STATUS_FILE = 'status.json'
export const NOTE_TRAILER = 'Operator-Note'
export const EXIT = { ok: 0, refused: 1, usage: 2, unreadable: 3, finished: 4 }
export const LIMITS = { noteChars: 2000, openChars: 8000, startMs: 30000, pollMs: 2000, lockMs: 10000 }

class SteerError extends Error { constructor (message, code) { super(message); this.code = code } }
const refuse = message => { throw new SteerError(message, EXIT.refused) }
const usage = message => { throw new SteerError(message, EXIT.usage) }
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v)
const blank = v => typeof v !== 'string' || !v.trim()
const now = () => new Date().toISOString()
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

// ---- The engine's parking rules -----------------------------------------------------------------
// A mirror of workflow-template.js, which cannot export. steer.test.mjs compiles the engine's own
// slices and runs both copies over the same rows, so change both in one commit. These copies return
// the route and change nothing on the row.
export const STALE_TIP_PHRASE = 'execution evidence unreliable'
const NO_FIX = ['none', 'none needed', 'n/a', 'na', 'no fix needed', '—', '-']
export const noFixText = v => blank(v) || NO_FIX.includes(v.trim().toLowerCase().replace(/[.!?,;:]+$/, '').trim())
const relPath = p => typeof p === 'string' ? p.replace(/^(?:\.\/)+/, '') : p
const named = f => typeof f.file === 'string' && f.file.length > 0
const hasAsk = f => !!f.ask && typeof f.ask === 'object' && typeof f.ask.question === 'string' && !!f.ask.question

export function dispositionOf (f, diff) {
  if (['ask', 'absorb', 'follow-up', 'note'].includes(f.disposition)) return f.disposition
  if (f.autoFixable === true) return 'absorb'
  if (diff instanceof Set && !noFixText(f.suggested_fix)) return 'absorb'
  return f.severity === 'Minor' ? 'follow-up' : 'note'
}
// A roster seat. diff null: the diff probe is absent, and the engine keeps its old default.
export function intakeFloor (f, d, diff) {
  if (f.engineFiled === true) return d
  const fix = !noFixText(f.suggested_fix)
  if (d === 'note' && f.findingClass === 'behavior') return named(f) && fix ? 'absorb' : 'ask'
  if (!(diff instanceof Set)) return d
  if (f.disposition === 'follow-up') {
    if (!BARRIER_TOKENS.includes(f.barrier)) return 'absorb'
    return f.barrier === 'barrier:trade-off' && hasAsk(f) ? 'ask' : 'follow-up'
  }
  return f.disposition === 'note' && fix && named(f) && diff.has(relPath(f.file)) ? 'absorb' : d
}
// A gate-audit seat. An absent phase diff reads as an empty Set.
export function gateAuditRoute (f, phaseDiff) {
  const fix = !noFixText(f.suggested_fix)
  let d = dispositionOf(f, new Set())
  if (d === 'ask') return 'ask'
  if ((String(f.title ?? '') + ' ' + String(f.rationale ?? '')).toLowerCase().includes(STALE_TIP_PHRASE)) return 'note'
  if (f.disposition === 'follow-up') {
    if (!BARRIER_TOKENS.includes(f.barrier)) d = 'absorb'
    else if (f.barrier === 'barrier:trade-off' && hasAsk(f)) return 'ask'
  } else if (f.disposition === 'note' && fix && named(f) && (phaseDiff || new Set()).has(relPath(f.file))) d = 'absorb'
  if (d === 'note' && f.findingClass === 'behavior') return fix && named(f) ? 'absorb' : 'ask'
  return d
}
// The sweep and the terminal pass share one label for their seats, but not one order of rules.
export const parkFixless = f => !(named(f) && !noFixText(f.suggested_fix))
// Both take the rows of all their seats in order and return the rows that park. `seen` holds the rows
// that the engine already recorded, and each call adds its own. A row that repeats one parks nothing.
export function sweepParks (rows, seen = []) {
  const late = f => f.findingClass === 'behavior' && f.disposition !== 'ask' && f.disposition !== 'follow-up', parks = new Set()
  for (const f of rows) if (late(f) && !reminted(f, seen)) parkFixless(f) ? parks.add(f) : seen.push(f)
  for (const f of rows) {
    if (late(f)) continue
    const d = dispositionOf(f, null)
    if (d === 'ask') parks.add(f)
    else if (d !== 'note' && !reminted(f, seen)) seen.push(f)
  }
  return rows.filter(f => parks.has(f))
}
export function terminalParks (rows, seen = []) {
  return rows.filter(f => {
    const d = dispositionOf(f, null), late = f.findingClass === 'behavior'
    if (d === 'ask') return true
    // The engine files a follow-up of the terminal seat with no record of its key.
    if (d === 'follow-up' || (d === 'note' && !late) || reminted(f, seen)) return false
    if (late && parkFixless(f)) return true
    seen.push(f)
    return false
  })
}
// The re-mint check (remintKey, frameless, remintNear and remintBlock): the same task, file and title, or the
// same task and file with a near line, or with no line and the same title words. Two rows of one seat at one
// commit are two findings. The engine knows a hot spot by its frame. So it repeats a row only by the first
// rule, and only when that row has its frame or no frame.
const LINE_WINDOW = 10
const STOP_WORDS = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'is', 'are', 'and', 'or', 'with', 'by', 'from', 'that', 'this', 'its', 'as', 'be'])
const titleWords = t => String(t ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !STOP_WORDS.has(w)).join(' ')
const fileOf = f => named(f) ? relPath(f.file) : ''
const rowKey = f => [f.task ?? '', fileOf(f), f.title ?? '', ...(blank(f.file) && blank(f.title)
  ? [JSON.stringify([f.rationale ?? '', f.suggested_fix ?? '', (isObj(f.ask) && f.ask.question) ?? '', f.line ?? null, f.plan_ref ?? ''])] : []),
  ...(f.hotspot && typeof f.hotspot.frame === 'string' ? ['frame ' + f.hotspot.frame.trim()] : [])].join('\0')
const frameless = f => f.hotspot ? rowKey({ ...f, hotspot: null }) : null
const reminted = (f, seen) => seen.some(r => [rowKey(f), frameless(f)].includes(rowKey(r)) || (!f.hotspot && fileOf(f) && String(r.task ?? '') === String(f.task ?? '') && fileOf(r) === fileOf(f)
  && !(r.seat != null && r.seat === f.seat && r.sha != null && r.sha === f.sha)
  && (Number.isFinite(f.line) ? Number.isFinite(r.line) && Math.abs(r.line - f.line) <= LINE_WINDOW
    : !Number.isFinite(r.line) && titleWords(r.title) === titleWords(f.title) && titleWords(f.title) !== '')))
// A hot spot of the performance seat (hotspotRoute). `known` is the row that an earlier seat of the task
// gave for this frame, and `open` says that the task is in its first audit round.
export const HOTSPOT_MAJOR_GAIN = 25
export const HOTSPOT_MINOR_GAIN = 10
export const isHotspot = h => isObj(h) && !blank(h.frame) && [h.share, h.gain].every(n => Number.isFinite(n) && n >= 0)
export function hotspotRoute (f, known, open, afk) {
  if (!known && !open) return { drop: 'only the first audit round of a task takes a new hot spot' }
  if (noFixText(f.suggested_fix)) return { drop: 'it names no fix, so it is no finding' }
  const gain = Math.min(f.hotspot.gain, f.hotspot.share)
  if (gain < HOTSPOT_MINOR_GAIN) return { drop: 'its gain of ' + gain + ' % is no finding' }
  const { ask, barrier, findingClass, ...rest } = f
  const row = { ...rest, ...(known ? { title: known.title, file: known.file, line: known.line } : {}), hotspot: { ...f.hotspot, gain }, severity: gain >= HOTSPOT_MAJOR_GAIN ? 'Major' : 'Minor', disposition: 'absorb' }
  const asked = !!known && known.disposition === 'ask'
  if (afk || !(asked || (open && (f.disposition === 'ask' || barrier === 'barrier:trade-off')))) return { row }
  return { ask: { ...row, disposition: 'ask', ask: asked ? known.ask : ask } }
}
// The compare of onStoppedRow: the text of an End state without its list numbers, its tag and the marks
// that the gate-audit prompt adds.
const PROMPT_MARKS = ['[phase-wide: judged by the phase seat]', '[not judged: the operator stopped its task]']
const normRef = s => PROMPT_MARKS.reduce((text, mark) => text.split(mark).join(''), String(s || '')).replace(/\s*·\s*(check:|gate:|backstop:|HARD at audit_sha)[\s\S]*$/i, '').replace(/\s*\[(check:|gate:|backstop:|HARD at audit_sha)\]\s*$/i, '').trim().replace(/\s+/g, ' ').toLowerCase()
export const unnumbered = s => normRef(String(s || '').replace(/^(?:\s*\d+[.)]\s+)+/, ''))
export function pinMismatch (a, b) {
  const isSha = s => typeof s === 'string' && /^[0-9a-f]{7,40}$/.test(s)
  return isSha(a) && isSha(b) && !a.startsWith(b) && !b.startsWith(a)
}
// The intake cleanup of a seat's findings (normalizeFinding and normalizeSeat).
function cleanRows (result) {
  const out = []
  for (const raw of Array.isArray(result.findings) ? result.findings : []) {
    if (!isObj(raw)) continue
    const f = { ...raw, ...(typeof raw.file === 'string' ? { file: relPath(raw.file) } : {}) }
    if (!FINDING_CLASSES.includes(f.findingClass)) delete f.findingClass
    const empty = [f.title, f.rationale, f.suggested_fix, isObj(f.ask) ? f.ask.question : null, f.plan_ref].every(blank)
    if (empty && f.disposition !== 'ask' && f.scopeBreach !== true) continue
    out.push(f)
  }
  return out
}
// Minor and Nit only: a blocker has no disposition.
const seatRows = result => cleanRows(result).filter(f => f.severity === 'Minor' || f.severity === 'Nit')

// ---- The journal ---------------------------------------------------------------------------------
// The last line can still be in the middle of its write: a tail that does not parse is not a row yet.
export function readRows (text) {
  const lines = text.split('\n')
  const tail = lines.pop()
  const rows = []
  let bad = 0
  const add = (line, whole) => {
    if (!line.trim()) return
    let row = null
    try { row = JSON.parse(line) } catch { /* counted below */ }
    if (isObj(row) && typeof row.type === 'string') rows.push(row)
    else if (whole) { bad++; if (!rows.length) rows.push(null) }
  }
  for (const line of lines) add(line, true)
  add(tail, false)
  return { rows, bad }
}
// Why the journal cannot be read, or null. rows[0] is null when the first complete line is no row.
export function journalFault (rows) {
  if (!rows.length) return 'the journal has no complete line yet'
  if (rows[0] === null) return 'the first journal line is not a JSON row with a type'
  if (rows.some(r => r && r.type === 'started' && typeof r.label !== 'string')) return 'a started row has no label, so no result names its seat'
  return null
}

const sha256 = s => createHash('sha256').update(s).digest('hex')
// The engine keys an ask by task and question text (askContentKey). The launch joins the id here, so
// a question that comes back in a relaunch is a new question of that launch.
export const questionId = (launch, task, question) => 'q' + sha256([launch ?? '', task ?? '', question].join('\0')).slice(0, 8)
const isConflict = a => (isObj(a.finding) && !!a.finding.seatConflict) || /^Seat conflict on /.test(a.question)
const questionRow = (launch, task, seat, f) => {
  const question = String((isObj(f.ask) && f.ask.question) || f.title || '(question unrecorded)')
  return { id: questionId(launch, task, question), launch, task: task ?? null, seat: seat ?? null, question,
    fork: isObj(f.ask) && Array.isArray(f.ask.fork) ? f.ask.fork : [], severity: f.severity ?? null, title: f.title ?? null,
    file: f.file ?? null, line: f.line ?? null, rationale: f.rationale ?? null, conflict: isConflict({ question }), shownAt: null }
}

const PENDING = Symbol('the engine has not run this probe yet')
const auditTask = label => /^audit:(.+):[^:]+$/.exec(label.replace(/:rebut$/, '').replace(/:opus$/, ''))?.[1]
// The questions that the engine parks for the audit agents that ended, in journal order, once each.
// The list can lose a question: in the audit loop of a task the engine keeps the seats of the last
// round only, so a question that a rebuttal or a re-audit after a fix does not repeat is never parked.
// A later round replaces the earlier one only when it is complete. Until then the earlier questions
// stay parked, so a ruling that arrives while the re-audit runs is accepted.
// A question of a hot spot is different: the engine parks it when it reads the seat, and no later round
// removes it.
// `ended`: the launch is over, so no later row can end a wait and nothing is held back.
// `more` comes from the launch row: `afk` (run.afk), and `key`, `endStates` and `claimed` for stoppedEndStates.
export function parkedQuestions (rows, launch, ended = false, more = {}) {
  const stopped = stoppedEndStates(rows, launch, more)
  const agents = new Map(), probes = new Map(), gated = new Map(), lateFixes = [], results = [], tasks = new Map()
  let phaseDiff = null, observed = new Map(), terminalAt = Infinity
  const taskOf = id => tasks.get(id) || tasks.set(id, { fixes: 0, rounds: [], firstRound: true, spots: new Map() }).get(id)
  // A round is a run of audit seats of a task with no fix and no change to or from `:rebut` seats in it.
  const roundOf = label => {
    const id = auditTask(label)
    if (!id) return null
    const t = taskOf(id), rebut = label.endsWith(':rebut')
    let round = t.rounds.at(-1)
    if (!round || round.fixes !== t.fixes || round.rebut !== rebut) t.rounds.push(round = { task: t, fixes: t.fixes, rebut, open: 0, returned: false, complete: false })
    return round
  }
  rows.forEach((row, at) => {
    if (!row) return
    if (row.type === 'started') {
      const label = String(row.label ?? ''), round = roundOf(label)
      // The first audit round of a task ends when the engine starts any step for it but an audit or its pin.
      if (!/^audit(-pin)?:/.test(label)) for (const id of label.split(':')) if (tasks.has(id)) tasks.get(id).firstRound = false
      agents.set(row.agentId, { label, at, round, firstRound: !!round && round.task.firstRound })
      if (round) round.open++
      // The journal names no roster, and a seat can start after another seat of its round ended. So a
      // round is complete only when the engine starts another step for its task (a fix, a rebuttal, a
      // pin or a merge) while a seat has returned and no seat runs. The engine has then read every
      // seat, the ones that it ran again too. A round stays complete: the re-audit seats of an ace
      // commit join it and replace nothing.
      for (const id of label.split(':')) for (const r of tasks.get(id)?.rounds ?? []) if (!r.open && r.returned) r.complete = true
      const fix = /^fix:(.+):r\d+$/.exec(label)
      if (fix) taskOf(fix[1]).fixes++
      // The late fix of a note carries the note id between the origin task and the round.
      const late = /^late-fix:(.+?)(?::n[0-9a-f]{8})?:r\d+$/.exec(label)
      if (late) lateFixes.push({ at, origin: late[1] })
      if (label.startsWith('terminal:phase-')) terminalAt = Math.min(terminalAt, at)
      return
    }
    const agent = agents.get(row.agentId)
    if (!agent || (row.type !== 'result' && row.type !== 'failed')) return
    agent.ended = true
    const { label, round } = agent, result = row.type === 'result' && isObj(row.result) ? row.result : null
    if (round) { round.open--; if (result) round.returned = true }
    if (label.startsWith('diff-probe:')) {
      const id = label.slice('diff-probe:'.length), probe = probeOf(result)
      probes.set(id, [...(probes.get(id) || []), { at, ...probe }])
    } else if (!result) return
    else if (label.startsWith('merge:') && result.status === 'merged') gated.set(label.split(':')[1], result.gate_sha)
    else if (label.startsWith('evidence:')) {
      if (Array.isArray(result.phase_diff_files)) phaseDiff = new Set(result.phase_diff_files.map(relPath))
      observed = new Map((Array.isArray(result.perTask) ? result.perTask : []).filter(isObj).map(t => [t.taskId, t.observedHead]))
    } else if (/^(gate-)?audit:/.test(label)) results.push({ label, startedAt: agent.at, result, round, firstRound: agent.firstRound })
  })
  // judgeHotspots of the engine, for each performance seat in start order: the rows of an earlier seat
  // decide a later one, so a seat waits while an earlier one of its round runs. It rewrites the result of
  // the seat (severity by gain, a dropped row gone) and puts each question of a hot spot on `asks`.
  // A late fix reads the hot spots of its origin task, and the polish task has none.
  const fastSeat = label => /:performance$/.test(label.replace(/:rebut$/, '').replace(/:opus$/, ''))
  for (const r of results.filter(r => r.round && fastSeat(r.label)).sort((a, b) => a.startedAt - b.startedAt)) {
    const late = /:p[^:]+-latefix-\d+:/.test(r.label) ? lateFixes.findLast(l => l.at < r.startedAt) : null
    const { spots } = late ? taskOf(late.origin) : r.round.task
    const waits = !ended && [...agents.values()].some(a => !a.ended && a.round === r.round && a.at < r.startedAt && fastSeat(a.label))
    const findings = []
    r.asks = []
    for (const f of cleanRows(r.result)) {
      if (!isHotspot(f.hotspot)) { findings.push(f); continue }
      if (waits) continue
      const frame = f.hotspot.frame.trim(), route = hotspotRoute(f, spots.get(frame), r.firstRound && !/:p[^:]+-polish:/.test(r.label) && !late, more.afk === true)
      if (route.drop) continue
      spots.set(frame, route.ask || route.row)
      if (route.ask) r.asks.push(route.ask); else findings.push(route.row)
    }
    r.result = { ...r.result, findings }
  }
  const lastProbe = id => (probes.get(id) || []).at(-1)?.files ?? null
  // A late fix is judged by the probe of its origin task joined with its own probe, which runs after
  // its audit. Only the presence of a probe decides an ask, never its files, so an origin probe is
  // enough. A worker that says "already fixed" is probed before the audit, and that probe is not used.
  const lateDiff = (id, round, startedAt) => {
    const own = lastProbe(round.origin)
    if (own) return own
    const next = lateFixes.find(l => l.at > round.at)?.at ?? Infinity
    const mine = (probes.get(id) || []).filter(p => p.at > round.at && p.at < next)
    if (mine.some(p => p.at < startedAt)) return null
    if (!ended && (!mine.length || (mine.length === 1 && mine[0].retry))) return PENDING
    return mine.at(-1)?.files ?? null
  }
  // A fix alone replaces nothing: when its worker is blocked, the engine parks the round before it.
  // A round that still runs replaces nothing either, and neither does a round where no seat returned.
  // The re-audits of an ace commit, a floor fix and a late fix each park their own rows.
  const replaced = round => round.task.rounds.slice(round.task.rounds.indexOf(round) + 1).some(r => r.complete && (r.fixes > round.fixes || (r.rebut && !round.rebut)))
  const out = new Map()
  const park = q => { if (!out.has(q.id)) out.set(q.id, q) }
  // Each row that the engine fixes, queues or files: a polish seat that repeats one parks nothing. Two
  // kinds of record are not in the journal, so their repeats still show as questions here: the rows that
  // the launch arguments carried in, and the text that an operator note added.
  const seen = [], polish = []
  const record = (f, route, task, label, result) => { if (route === 'follow-up' || (route === 'absorb' && (named(f) || f.severity === 'Minor'))) seen.push(stamped(f, task, label, result)) }
  for (const { label, startedAt, result, round: seats, asks } of results) {
    const gate = /^gate-audit:(.+):(execution-evidence|integrated-tip|end-state)$/.exec(label)
    if (gate) {
      const perTask = gate[2] === 'execution-evidence', task = perTask ? gate[1] : gate[1] + '-' + gate[2]
      if (perTask && pinMismatch(result.audit_sha, observed.get(task) || gated.get(task))) continue
      for (const f of seatRows(result)) {
        // judgedOf of the engine: a stop note took this End state out of the phase.
        if (stopped.has(unnumbered(f.plan_ref))) continue
        const route = gateAuditRoute(f, phaseDiff)
        if (route === 'ask') park(questionRow(launch, task, label, f)); else record({ ...f, task }, route, task, label, result)
      }
      continue
    }
    let task = auditTask(label)
    if (!task) continue
    const round = /^p.+-latefix-\d+$/.test(task) ? lateFixes.findLast(l => l.at < startedAt) : null
    for (const f of asks ?? []) park(questionRow(launch, 'task' in f ? f.task : round ? round.origin : task, label.slice('audit:'.length), f))
    if (replaced(seats)) continue
    if (/^p.+-polish$/.test(task)) { polish.push({ task, label, startedAt, result }); continue }
    const diff = round ? lateDiff(task, round, startedAt) : lastProbe(task)
    if (round) task = round.origin
    for (const f of seatRows(result)) {
      const route = diff === PENDING ? (f.disposition === 'ask' ? 'ask' : null) : intakeFloor(f, dispositionOf(f, diff), diff)
      if (route === 'ask') park(questionRow(launch, 'task' in f ? f.task : task, label.slice('audit:'.length), f)); else record(f, route, task, label, result)
    }
  }
  // The engine reads the polish seats in the order that they started, and a row of an earlier seat
  // decides a later one. So the rows of a seat wait here while an earlier polish seat runs.
  const waits = ended ? [] : [...agents.values()].filter(a => !a.ended && /^p.+-polish$/.test(auditTask(a.label) ?? '')).map(a => a.at)
  const ready = polish.filter(p => !waits.some(at => at < p.startedAt)).sort((a, b) => a.startedAt - b.startedAt)
  for (const [parks, mine] of [[sweepParks, ready.filter(p => p.startedAt <= terminalAt)], [terminalParks, ready.filter(p => p.startedAt > terminalAt)]]) {
    const from = new Map(mine.flatMap(p => seatRows(p.result).map(f => [stamped(f, p.task, p.label, p.result), p.label])))
    for (const f of parks([...from.keys()], seen)) park(questionRow(launch, f.task, from.get(f).slice('audit:'.length), f))
  }
  return [...out.values()]
}
// The End-state texts that an applied stop note took out of the phase, as `unnumbered` reads them. The
// helper's `notes-read:` results carry the signed rows, and no row says what the engine did with them. So
// this function applies the test of applyStop: a task of the phase (the provision result has a charge for
// each) that no step named before the read. `endStates` are the numbered items of the plan, and an
// End-state note replaces one. Without a key or a plan nothing is stopped, and the question shows.
// `claimed` holds the numbers that the launch claims. As in applyStop, a stop takes out only those. Without
// the list (no --claimed at init) each number of the stop counts.
// Two residuals: a stop on a task whose dep failed counts here although the engine refuses it, and a stop
// whose End state the plan words in another way than the launch arguments hides nothing.
function stoppedEndStates (rows, launch, { key, endStates = [], claimed }) {
  const labels = new Map(), begun = new Set(), phaseTasks = new Set(), read = new Set(), stopped = new Set(), text = new Map(endStates.map(i => [i.n, i.text]))
  for (const row of rows) {
    if (!row) continue
    if (row.type === 'started') {
      const label = String(row.label ?? '')
      labels.set(row.agentId, label)
      for (const id of label.split(':').slice(1)) begun.add(id)
      continue
    }
    const label = labels.get(row.agentId) ?? '', result = row.type === 'result' && isObj(row.result) ? row.result : {}
    if (label.startsWith('provision:') && isObj(result.absorbCharges)) for (const id of Object.keys(result.absorbCharges)) phaseTasks.add(id)
    if (!label.startsWith('notes-read:') || !Array.isArray(result.lines)) continue
    for (const line of result.lines) {
      let note = line
      if (typeof line === 'string') try { note = JSON.parse(line.replace(/^\+/, '')) } catch { continue }
      if (!verifyRow(note, key, launch) || read.has(note.id)) continue
      read.add(note.id)
      if (note.kind === 'end-state' && flat(text.get(note.ordinal) ?? '') === flat(note.oldText)) text.set(note.ordinal, note.newText)
      if (note.kind === 'stop' && phaseTasks.has(note.task) && !begun.has(note.task) && Array.isArray(note.endStates)) for (const n of note.endStates) if (!claimed || claimed.includes(n)) stopped.add(n)
    }
  }
  return new Set([...stopped].map(n => unnumbered(text.get(n))).filter(Boolean))
}
// A finding with the task, the seat and the commit that the engine stamps on it (minorsOf).
const stamped = (f, task, label, result) => ({ task, seat: result.seat ?? label, sha: result.audit_sha ?? null, ...f })
// The engine asks once more when a probe reply puts the list in `detail` (probeShapeOf).
function probeOf (r) {
  const list = r && Array.isArray(r.diff_files) ? r.diff_files : null
  const files = list && new Set(list.map(relPath).filter(p => typeof p === 'string' && p.length > 0))
  if (!r || blank(r.detail) || (list && list.length)) return { files, retry: false }
  const lines = r.detail.split('\n').map(s => s.trim()).filter(Boolean)
  const retry = !!list || lines.every(s => !/\s/.test(s) && /[/.]/.test(s))
  return { files: null, retry }
}

// ---- Signed rows ---------------------------------------------------------------------------------
const sorted = v => Array.isArray(v) ? v.map(sorted)
  : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v
// Every field but `sig`, keys sorted at each level, each character outside ASCII as a \uXXXX escape.
export function signedText (row) {
  const { sig, ...rest } = row
  return JSON.stringify(sorted(rest)).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
}
export const signRow = (row, key) => ({ ...row, sig: createHmac('sha256', key).update(signedText(row)).digest('hex') })
// `launch` is a signed field, and a row of another launch is no note of this one.
export function verifyRow (row, key, launch) {
  if (!isObj(row) || blank(key) || row.launch !== launch || typeof row.sig !== 'string' || !/^[0-9a-f]{64}$/.test(row.sig)) return false
  return timingSafeEqual(Buffer.from(row.sig, 'hex'), Buffer.from(signRow(row, key).sig, 'hex'))
}

// ---- Files ---------------------------------------------------------------------------------------
function writeWhole (path, text, mode = 0o600) {
  const tmp = join(dirname(path), '.t' + process.pid)
  writeFileSync(tmp, text, { mode })
  for (let i = 0; ; i++) {
    // Windows refuses a rename while a reader holds the target open.
    try { renameSync(tmp, path); return } catch (e) {
      if (i > 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) { rmSync(tmp, { force: true }); throw e }
      sleep(50)
    }
  }
}
// The watcher and a note can write at the same time, so each read-change-write holds one lock file.
function withLock (run, fn) {
  const lock = join(run, 'lock'), until = Date.now() + LIMITS.lockMs
  for (;;) {
    try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); break } catch (e) {
      if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code)) throw e
      if (Date.now() > until) refuse(`${lock} stayed locked (${e.code}). If no steer.mjs process runs, delete that file.`)
      sleep(25)
    }
  }
  try { return fn() } finally { rmSync(lock, { force: true }) }
}
const readText = (path, what) => { try { return readFileSync(path, 'utf8') } catch (e) { usage(`cannot read ${what} ${path}: ${e.code || e.message}`) } }
function readJson (path, what) {
  const text = readText(path, what)
  try { return JSON.parse(text) } catch (e) { refuse(`${what} ${path} is not JSON: ${e.message}`) }
}
function loadStatus (run) {
  const path = join(run, STATUS_FILE)
  if (!existsSync(path)) usage(`${path} does not exist: run init first`)
  const s = readJson(path, 'the status file')
  if (!isObj(s) || !['launches', 'questions', 'answers', 'receipts', 'closeReports'].every(k => Array.isArray(s[k]))) refuse(`${path} is not a status file of steer.mjs`)
  return s
}
const saveStatus = (run, s) => { s.updatedAt = now(); writeWhole(join(run, STATUS_FILE), JSON.stringify(s, null, 2) + '\n') }
const editStatus = (run, fn) => withLock(run, () => { const s = loadStatus(run), out = fn(s); saveStatus(run, s); return out })
const launchOf = (s, id) => s.launches.find(l => l.id === id) || usage(`no launch ${id} in this run`)
export const notesPath = (run, launch) => join(run, launch + '.notes')
const saveNotes = (run, book) => writeWhole(notesPath(run, book.launch), book.lines.map(l => l + '\n').join(''))
// Only signed rows count. A bad row stays in the file as evidence, and the close report counts it.
function loadNotes (run, launch) {
  const keyFile = join(run, launch + '.key')
  const key = existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : ''
  if (!key) refuse(`${keyFile} holds no run key, so no note of this launch counts`)
  const lines = readText(notesPath(run, launch), 'the notes file').split('\n').filter(l => l.trim())
  const book = { launch, key, lines, notes: new Map(), receipts: new Map(), bad: 0 }
  for (const line of lines) {
    let row = null
    try { row = JSON.parse(line) } catch { /* a bad row */ }
    if (!verifyRow(row, key, launch)) book.bad++
    else if (row.kind !== 'receipt') book.notes.set(row.id, row)
    // The newest receipt counts, so a copy of an older signed row changes nothing.
    else if (!(book.receipts.get(row.note)?.at > row.at)) book.receipts.set(row.note, row)
  }
  return book
}
function setReceipt (book, receipt) {
  const old = book.receipts.get(receipt.note)
  if (old) book.lines.splice(book.lines.findIndex(l => l.includes(old.sig)), 1)
  const row = signRow({ ...receipt, kind: 'receipt', launch: book.launch }, book.key)
  book.receipts.set(row.note, row)
  book.lines.push(JSON.stringify(row))
}
// status.json repeats the signed rows for a reader that has no WAR code.
function mirrorNotes (s, book) {
  s.receipts = s.receipts.filter(r => r.launch !== book.launch)
  for (const n of book.notes.values()) {
    const { sig, kind, ...receipt } = book.receipts.get(n.id) || {}
    if (receipt.ending) s.receipts.push({ ...receipt, noteKind: n.kind, text: n.text })
  }
  for (const q of s.questions) {
    if (q.launch !== book.launch) continue
    const n = rulingOf(book, q)
    q.ruling = n ? { note: n.id, ruling: n.ruling, at: n.at } : null
  }
}
const rulingOf = (book, q) => [...book.notes.values()].find(n => n.kind === 'ruling' && n.question === q.id && book.receipts.get(n.id)?.ending !== 'refused')
export const isOpen = q => !q.answeredAt && !q.ruling && !q.withdrawnAt
// `parked` is every question that the engine holds for this launch. A question that is no longer in
// it is withdrawn, so no ruling goes to an ask that does not exist. Returns the ones not shown yet.
function syncParked (s, launch, parked) {
  for (const q of parked) if (!s.questions.some(x => x.id === q.id)) s.questions.push(q)
  const mine = s.questions.filter(q => q.launch === launch)
  for (const q of mine) if (parked.some(x => x.id === q.id)) delete q.withdrawnAt; else q.withdrawnAt ||= now()
  return mine.filter(q => !q.shownAt && !q.withdrawnAt)
}

function git (cwd, ...args) {
  try { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }) } catch (e) {
    refuse(`git ${args.join(' ')} failed in ${cwd}: ${String(e.stderr || e.message).trim()}`)
  }
}
const quietly = fn => { try { return fn() } catch (e) { if (e instanceof SteerError) return null; throw e } }

// The numbered End-state items of a plan, continuation lines joined, as the engine reads them.
function endStateItems (planText) {
  const lines = planText.split(/\r?\n/)
  const from = lines.findIndex(l => /^##\s+(?:AI-)?Commander's Intent/.test(l))
  if (from < 0) return []
  const end = lines.findIndex((l, i) => i > from && /^##\s/.test(l))
  const intent = lines.slice(from + 1, end < 0 ? undefined : end)
  const items = []
  let open = false
  for (const line of intent.slice(intent.findIndex(l => /^[\s#*-]*End state\b/i.test(l)) + 1)) {
    const m = /^\s*(\d+)[.)]\s+(.*)$/.exec(line)
    if (m) { items.push({ n: Number(m[1]), text: m[2].trim() }); open = true } else if (open && /^\s+\S/.test(line)) items.at(-1).text += ' ' + line.trim()
    else open = false
  }
  return items
}
export function endStateItem (planText, ordinal) {
  const hits = endStateItems(planText).filter(i => i.n === ordinal)
  return hits.length === 1 ? hits[0].text : null
}
// What parkedQuestions needs of a launch beside its journal. Each part can be absent.
function launchFacts (run, launch) {
  const keyFile = join(run, launch.id + '.key'), plan = launch.planFile && quietly(() => readText(join(launch.checkout, launch.planFile), 'the plan'))
  return { afk: launch.afk === true, claimed: launch.claimed, key: existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : '', endStates: plan ? endStateItems(plan) : [] }
}
const flat = s => String(s).replace(/\s+/g, ' ').trim()

// ---- Commands ------------------------------------------------------------------------------------
const print = text => writeSync(1, text + '\n')
// Agent text goes to a terminal: drop every control character but the newline, and indent each
// continuation line, so no agent text looks like a line of this script.
const clean = v => String(v).replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ' ').replace(/\n/g, '\n    ')
const need = (o, ...keys) => { for (const k of keys) if (blank(o[k])) usage(`--${k} is required`) }

function cmdInit (o) {
  need(o, 'run')
  const run = resolve(o.run)
  if (!/[\\/]\.claude[\\/]war[\\/]runs$/.test(dirname(run)) || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(basename(run))) usage(`--run must be <checkout>/.claude/war/runs/<runId>, or status cannot find it: ${run}`)
  const phase = o.phase !== undefined
  if (phase) need(o, 'phase', 'working')
  const checkout = phase ? resolve(git(resolve(o.checkout || '.'), 'rev-parse', '--show-toplevel').trim()) : null
  const planFile = phase && o['plan-file'] !== undefined ? repoPath(o['plan-file'], 'plan-file') : null
  if (planFile) readText(join(checkout, planFile), 'the plan')
  const claimed = phase && o.claimed !== undefined ? ordinals(o.claimed, '--claimed takes the numbers of the End states that the launch claims') : null
  mkdirSync(run, { recursive: true })
  return withLock(run, () => {
    const fresh = !existsSync(join(run, STATUS_FILE))
    const s = fresh ? { v: 1, runId: basename(run), skill: o.skill || (phase ? 'war' : null), state: 'running', startedAt: now(), updatedAt: null,
      rounds: 0, launches: [], questions: [], answers: [], receipts: [], closeReports: [] } : loadStatus(run)
    const out = { run, statusFile: join(run, STATUS_FILE) }
    if (phase) {
      const launch = randomBytes(4).toString('hex'), noteKey = randomBytes(32).toString('hex'), notesFile = notesPath(run, launch)
      writeWhole(join(run, launch + '.key'), noteKey + '\n')
      writeWhole(notesFile, '')
      s.launches.push({ id: launch, phase: o.phase, startedAt: now(), endedAt: null, checkout, working: o.working, planFile, claimed, afk: !!o.afk, notesFile, transcript: null, watch: null })
      s.state = 'running'
      Object.assign(out, { launch, notesFile, noteKey })
    }
    // A run with no launch keeps its file on a second init, so a resumed run keeps its round count.
    if (fresh || phase) saveStatus(run, s)
    print(JSON.stringify(out, null, 2))
    return EXIT.ok
  })
}

function cmdRecord (o) {
  need(o, 'run', 'file')
  const r = readJson(o.file, 'the record file')
  if (!isObj(r)) refuse('the record file must hold one JSON object')
  const extra = Object.keys(r).filter(k => !['state', 'rounds', 'questions', 'close'].includes(k))
  if (extra.length) refuse(`the record file has unknown keys: ${extra.join(', ')}`)
  if (r.state !== undefined && !RUN_STATES.includes(r.state)) refuse(`state must be one of ${RUN_STATES.join(', ')}`)
  if (r.rounds !== undefined && !(Number.isInteger(r.rounds) && r.rounds >= 0)) refuse('rounds must be a whole number, 0 or more')
  if (r.questions !== undefined && !(Array.isArray(r.questions) && r.questions.every(q => isObj(q) && !blank(q.question)))) refuse('questions must be a list, and each row needs a question text')
  return editStatus(resolve(o.run), s => {
    if (s.launches.length) refuse('this run has a phase launch: watch, note, receipts and close write its status')
    if (r.rounds !== undefined && r.rounds < s.rounds) refuse(`the round count is ${s.rounds}, and it never goes down`)
    if (r.state !== undefined) s.state = r.state
    if (r.rounds !== undefined) s.rounds = r.rounds
    if (r.questions) {
      // The list is the whole set of open questions, so an open one that is not in it is withdrawn.
      const listed = r.questions.map(q => ({ ...questionRow(null, q.task, q.seat, { ...q, ask: { question: q.question, fork: q.fork } }), shownAt: now() }))
      for (const q of listed) {
        const old = s.questions.find(x => x.id === q.id)
        if (!old) s.questions.push(q)
        else if (old.answeredAt) refuse(`question ${q.id} already has an answer. Reword the question if the answer settles it only in part.`)
        else delete old.withdrawnAt
        print(`${q.id}  ${clean(q.question)}`)
      }
      for (const q of s.questions) if (isOpen(q) && !listed.some(x => x.id === q.id)) q.withdrawnAt = now()
    }
    if (r.close !== undefined) s.closeReports = [{ launch: null, at: now(), report: r.close }]
    return EXIT.ok
  })
}

const showQuestion = q => print([`QUESTION ${q.id}`, q.task && 'task ' + q.task, q.severity, q.file && q.file + (q.line ? ':' + q.line : ''), q.seat].filter(Boolean).map(clean).join(' · ')
  + '\n  ' + clean(q.question) + q.fork.map((x, i) => `\n  ${i + 1}. ${clean(typeof x === 'string' ? x : JSON.stringify(x))}`).join('')
  + (blank(q.rationale) ? '' : '\n  why: ' + clean(q.rationale)))

const millis = (v, fallback) => v === undefined ? fallback : /^\d+$/.test(v) ? Number(v) : usage(`${v} is not a number of milliseconds`)
function cmdWatch (o) {
  need(o, 'run', 'launch', 'transcript')
  const run = resolve(o.run), journal = join(resolve(o.transcript), 'journal.jsonl')
  const startMs = millis(o['start-ms'], LIMITS.startMs), pollMs = millis(o['poll-ms'], LIMITS.pollMs)
  const setWatch = (state, fault) => editStatus(run, s => { Object.assign(launchOf(s, o.launch), { transcript: resolve(o.transcript), watch: { state, fault, at: now() } }) })
  const read = () => { try { return readRows(readFileSync(journal, 'utf8')) } catch (e) { return { rows: [], bad: 0, gone: `cannot read ${journal}: ${e.code || e.message}` } } }
  const finished = () => { print('The launch ended, so the watcher stops.'); return EXIT.finished }
  const ended = () => launchOf(loadStatus(run), o.launch).endedAt
  const unreadable = fault => {
    setWatch('unreadable', fault)
    // An ended launch has no phase that runs on. close reads the same journal, so it can miss a question too.
    if (ended()) {
      process.stderr.write(`steer: cannot read the journal of this launch (${fault}), so close can miss questions of it\n`)
      return finished()
    }
    print(`WARNING: the watcher cannot read the journal (${fault}). The phase runs on. Its questions appear in the close report.`)
    return EXIT.unreadable
  }
  launchOf(loadStatus(run), o.launch)
  const until = Date.now() + startMs
  let j, fault
  while ((fault = (j = read()).gone || journalFault(j.rows))) {
    if (Date.now() >= until) return unreadable(fault)
    sleep(Math.min(pollMs, 250))
  }
  setWatch('reading', null)
  let size = -1, bad = 0
  for (;;) {
    let next = -1
    try { next = statSync(journal).size } catch { /* read() names the fault */ }
    if (next !== size || next < 0) {
      size = next
      j = read()
      if ((fault = j.gone || journalFault(j.rows))) return unreadable(fault)
      if (j.bad > bad) { bad = j.bad; process.stderr.write(`steer: ${bad} journal line(s) are not JSON rows and were skipped\n`) }
      // Print first, then record: a crash between the two shows a question twice, never zero times.
      const shown = editStatus(run, s => {
        // `receipts` ended the launch and may have read the asks of its return, which the journal lacks.
        const launch = launchOf(s, o.launch)
        if (launch.endedAt) return 0
        const fresh = syncParked(s, o.launch, parkedQuestions(j.rows, o.launch, false, launchFacts(run, launch)))
        for (const q of fresh) { showQuestion(q); q.shownAt = now() }
        return fresh.length
      })
      if (shown) return EXIT.ok
    }
    if (ended()) return finished()
    sleep(pollMs)
  }
}

const noteSize = n => n.text.length + (n.oldText || '').length + (n.newText || '').length
const repoPath = (p, flag) => /^(?:[\\/]|[A-Za-z]:)|(?:^|[\\/])\.\.(?:[\\/]|$)/.test(p) ? usage(`--${flag} must be a path inside the repository: ${p}`) : relPath(p)
// A list of End-state numbers, `none` for the empty list.
const ordinals = (v, rule) => !/^(none|[1-9]\d*(,[1-9]\d*)*)$/.test(v) ? usage(rule + ', as 1,2, or none') : v === 'none' ? [] : [...new Set(v.split(',').map(Number))]
function noteFields (o, launch) {
  if (o.kind === 'ruling') {
    need(o, 'question', 'ruling')
    if (!RULINGS.includes(o.ruling)) usage(`--ruling must be one of ${RULINGS.join(', ')}`)
    return { question: o.question, ruling: o.ruling }
  }
  if (o.kind === 'change') {
    if (blank(o.task) && blank(o.file)) usage('a change needs --task, --file or both, so the engine knows where it goes')
    return { ...(o.task ? { task: o.task } : {}), ...(o.file ? { file: repoPath(o.file, 'file') } : {}) }
  }
  if (o.kind === 'stop') {
    need(o, 'task', 'end-states')
    return { task: o.task, endStates: ordinals(o['end-states'], '--end-states takes the numbers that only this task and its dependents satisfy') }
  }
  need(o, 'ordinal', 'plan-file', 'from', 'to')
  if (!/^[1-9]\d*$/.test(o.ordinal)) usage('--ordinal must be the number of an End state')
  const planFile = repoPath(o['plan-file'], 'plan-file'), ordinal = Number(o.ordinal)
  const at = ref => {
    const sha = git(launch.checkout, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
    const text = endStateItem(git(launch.checkout, 'show', `${sha}:${planFile}`), ordinal)
    return text ? { sha, text } : refuse(`${planFile} at ${sha} has no single End state ${ordinal}`)
  }
  const old = at(o.from), next = at(o.to)
  if (flat(old.text) === flat(next.text)) refuse(`End state ${ordinal} is the same at both commits`)
  return { ordinal, oldText: old.text, newText: next.text, planCommit: next.sha, planFile }
}
function cmdNote (o) {
  need(o, 'run', 'launch', 'kind', 'text-file')
  if (!NOTE_KINDS.includes(o.kind)) usage(`--kind must be one of ${NOTE_KINDS.join(', ')}`)
  const run = resolve(o.run), text = readText(o['text-file'], 'the text file').trim()
  if (!text) refuse('the note has no text')
  // The limit counts the operator's words. An End-state note also carries two item texts out of the
  // plan. They count toward the total only, because one long End state fills the limit alone.
  if (text.length > LIMITS.noteChars) refuse(`the note has ${text.length} characters, and the limit is ${LIMITS.noteChars}`)
  const fields = noteFields(o, launchOf(loadStatus(run), o.launch))
  return editStatus(run, s => {
    if (launchOf(s, o.launch).endedAt) refuse(`launch ${o.launch} ended, so no read of the phase is left`)
    const book = loadNotes(run, o.launch)
    if (o.kind === 'ruling') {
      const q = s.questions.find(x => x.id === fields.question && x.launch === o.launch)
      if (!q || q.withdrawnAt) refuse(`question ${fields.question} is not open in launch ${o.launch}`)
      if (q.conflict) refuse(`question ${q.id} is a seat conflict: it needs a new audit, so it is ruled at the Checkpoint`)
      // An answer without a ruling leaves the ask open for the engine: this note is how it takes effect.
      const ruled = rulingOf(book, q)
      if (ruled) refuse(`question ${q.id} is not open: note ${ruled.id} already rules it (${ruled.ruling})`)
      // The engine finds its ask by these two fields.
      fields.ask = { task: q.task, question: q.question }
    }
    const note = signRow({ id: 'n' + randomBytes(4).toString('hex'), launch: o.launch, kind: o.kind, at: now(), text, ...fields }, book.key)
    const open = [...book.notes.values()].filter(n => !book.receipts.has(n.id)).reduce((sum, n) => sum + noteSize(n), 0) + noteSize(note)
    if (open > LIMITS.openChars) refuse(`the open notes would have ${open} characters, and the limit is ${LIMITS.openChars}`)
    book.notes.set(note.id, note)
    book.lines.push(JSON.stringify(note))
    saveNotes(run, book)
    mirrorNotes(s, book)
    print(note.id)
    return EXIT.ok
  })
}

function cmdAnswer (o) {
  const missing = ['run', 'question', 'words-file', 'source'].filter(k => blank(o[k]))
  if (missing.length) usage(`--${missing.join(', --')} missing: the question stays open`)
  const words = readText(o['words-file'], 'the words file').trim()
  if (!words) refuse("the operator's exact words are missing: the question stays open")
  return editStatus(resolve(o.run), s => {
    const q = s.questions.find(x => x.id === o.question)
    if (!q || !isOpen(q)) refuse(`question ${o.question} is not open in this run`)
    q.answeredAt = now()
    s.answers.push({ question: q.id, words, source: o.source, at: q.answeredAt })
    print(`${q.id} is answered`)
    return EXIT.ok
  })
}

// A commit on `ref` with the real trailer, not only the words, and with no later commit that reverts it.
function noteCommit (checkout, ref, id) {
  const log = grep => git(checkout, 'log', '--fixed-strings', `--grep=${grep}`, `--format=%H%x00%(trailers:key=${NOTE_TRAILER},valueonly,separator=%x2C)`, '--end-of-options', ref, '--').split('\n').filter(Boolean).map(l => l.split('\0'))
  const live = log(`${NOTE_TRAILER}: ${id}`).filter(([, ids]) => (ids || '').split(',').map(s => s.trim()).includes(id))
    .filter(([sha]) => !log(`This reverts commit ${sha}`).length)
  return live.length ? live[0][0] : null
}
function cmdReceipts (o) {
  need(o, 'run', 'launch', 'ref')
  if (!!o.died === !blank(o.from)) usage('give --from <phase return>, or --died for a launch that returned nothing')
  const run = resolve(o.run)
  let ret = o.died ? {} : readJson(o.from, 'the phase return')
  if (isObj(ret) && isObj(ret.result)) ret = ret.result
  if (!isObj(ret)) refuse('the phase return is not a JSON object')
  return editStatus(run, s => {
    const launch = launchOf(s, o.launch), book = loadNotes(run, o.launch)
    if (book.notes.size && !o.died && !Array.isArray(ret.operatorNotes)) refuse('the phase return has no operatorNotes list, so it says nothing about the notes. Is it the right file?')
    const given = new Map()
    for (const r of ret.operatorNotes || []) {
      const id = isObj(r) ? r.id : null
      if (!book.notes.has(id)) { print(`skipped a receipt for ${clean(id)}: no signed note of this launch has that id`); continue }
      if (!RECEIPT_ENDINGS.includes(r.ending)) refuse(`the receipt of note ${id} has no known ending: ${r.ending}`)
      if (given.has(id)) refuse(`note ${id} has two receipts in the phase return`)
      given.set(id, r)
    }
    for (const id of book.notes.keys()) {
      const old = book.receipts.get(id)
      if (old && old.ending !== 'expired') continue
      const r = given.get(id) || old || { ending: 'expired', reason: o.died ? 'the launch ended with no return' : 'the phase read no note after this one arrived' }
      let { ending, reason, sha } = r
      if (ending === 'expired') {
        const found = noteCommit(launch.checkout, o.ref, id)
        if (found) { ending = 'applied'; sha = found; reason = `a commit on ${o.ref} carries the trailer of this note` }
      }
      if (old && old.ending === ending) continue
      setReceipt(book, { note: id, ending, reason: reason ?? null, ...(sha ? { sha } : {}), at: now() })
    }
    saveNotes(run, book)
    // The top-level asks keep the full finding, so a seat conflict is known there. The handoff drops it.
    const asks = [ret.asks, isObj(ret.handoff) ? ret.handoff.asks : null].find(Array.isArray)
    if (asks) {
      const parked = asks.filter(a => isObj(a) && !blank(a.question)).map(a => ({ ...questionRow(o.launch, a.task, a.seat,
        { ...(isObj(a.finding) ? a.finding : {}), ask: { question: a.question, fork: a.fork } }), conflict: isConflict(a) }))
      syncParked(s, o.launch, parked)
      for (const q of s.questions) if (parked.some(p => p.id === q.id && p.conflict)) q.conflict = true
      launch.asksRead = true
    }
    launch.endedAt ||= now()
    mirrorNotes(s, book)
    for (const n of book.notes.values()) print(`${n.id}  ${n.kind}  ${book.receipts.get(n.id).ending}  ${clean(book.receipts.get(n.id).reason ?? '')}`)
    return EXIT.ok
  })
}

function applyMoves (book, moves) {
  if (!Array.isArray(moves)) refuse('the moves file must hold a list')
  for (const m of moves) {
    const receipt = isObj(m) ? book.receipts.get(m.note) : null
    if (!receipt || receipt.ending !== 'expired') refuse(`a move names ${isObj(m) ? m.note : m}, which is not an expired note of this launch`)
    const ways = ['nextTask', 'dispatch', 'returned'].filter(k => !blank(m[k]))
    if (ways.length !== 1) refuse(`the move of note ${m.note} needs exactly one of nextTask, dispatch and returned (the reason), as text`)
    const { sig, ...rest } = receipt
    setReceipt(book, { ...rest, at: now(), moved: { [ways[0]]: m[ways[0]] } })
  }
}
function planProblems (launch, book) {
  // The last applied change of each End state is the text that both plans must hold.
  const last = new Map()
  for (const n of book.notes.values()) if (n.kind === 'end-state' && book.receipts.get(n.id)?.ending === 'applied') last.set(n.planFile + '\0' + n.ordinal, n)
  const out = []
  for (const n of last.values()) {
    const plans = [[`origin/${launch.working}`, () => git(launch.checkout, 'show', `origin/${launch.working}:${n.planFile}`)],
      [`the launch checkout ${launch.checkout}`, () => readText(join(launch.checkout, n.planFile), 'the plan')]]
    for (const [where, read] of plans) {
      const plan = quietly(read)
      if (plan === null || flat(endStateItem(plan, n.ordinal) ?? '') !== flat(n.newText)) out.push(`the plan on ${where} lacks the new text of End state ${n.ordinal} (note ${n.id})`)
    }
  }
  return out
}
function cmdClose (o) {
  need(o, 'run', 'launch')
  const run = resolve(o.run), moves = o.moves === undefined ? null : readJson(o.moves, 'the moves file')
  return editStatus(run, s => {
    const launch = launchOf(s, o.launch), book = loadNotes(run, o.launch)
    if (moves) { applyMoves(book, moves); saveNotes(run, book) }
    // The asks of the phase return are the truth. A launch that returned none still has its journal.
    if (launch.transcript && !launch.asksRead) {
      try {
        const { rows } = readRows(readFileSync(join(launch.transcript, 'journal.jsonl'), 'utf8'))
        if (!journalFault(rows)) syncParked(s, launch.id, parkedQuestions(rows, launch.id, true, launchFacts(run, launch)))
      } catch { /* the watcher already warned about this journal */ }
    }
    mirrorNotes(s, book)
    const problems = []
    const notes = [...book.notes.values()].map(n => {
      const r = book.receipts.get(n.id)
      if (!r) problems.push(`note ${n.id} has no ending: run receipts`)
      else if (r.ending === 'expired' && !r.moved) problems.push(`note ${n.id} expired and names no next task, no dispatch and no return to the operator`)
      const { sig, launch: _, ...fields } = n
      return { ...fields, ending: r?.ending ?? null, reason: r?.reason ?? null, ...(r?.sha ? { sha: r.sha } : {}), ...(r?.moved ? { moved: r.moved } : {}) }
    })
    problems.push(...planProblems(launch, book))
    const mine = s.questions.filter(q => q.launch === launch.id), brief = q => ({ id: q.id, task: q.task, question: q.question })
    const report = { launch: launch.id, phase: launch.phase, at: now(), ok: !problems.length, problems, notes,
      openNotes: notes.filter(n => n.moved?.returned).map(n => ({ id: n.id, text: n.text, reason: n.moved.returned })),
      notShown: mine.filter(q => !q.shownAt && !q.withdrawnAt).map(brief), unanswered: mine.filter(isOpen).map(brief), badRows: book.bad }
    s.closeReports = [...s.closeReports.filter(r => r.launch !== launch.id), report]
    if (o.final && report.ok) s.state = 'done'
    for (const n of notes) print(`note ${n.id} (${n.kind}) ${n.ending ?? 'NO ENDING'}${n.moved ? ' ' + clean(JSON.stringify(n.moved)) : ''}: ${clean(n.text)}`)
    for (const n of report.openNotes) print(`open note ${n.id}: ${clean(n.reason)}`)
    for (const q of report.notShown) print(`not shown ${q.id}: ${clean(q.question)}`)
    if (book.bad) print(`${book.bad} row(s) of the notes file have no valid signature and do not count`)
    for (const p of problems) print(`PROBLEM: ${p}`)
    return report.ok ? EXIT.ok : EXIT.refused
  })
}

function cmdStatus (o) {
  const trees = git('.', 'worktree', 'list', '--porcelain').split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice('worktree '.length))
  const runs = []
  for (const tree of trees) {
    const dir = join(tree, '.claude', 'war', 'runs')
    let names = []
    try { names = readdirSync(dir) } catch { /* no run folder in this worktree */ }
    for (const name of names.sort()) {
      if (!existsSync(join(dir, name, STATUS_FILE))) continue
      const run = join(dir, name)
      try { runs.push({ run, ...loadStatus(run) }) } catch (e) { runs.push({ run, runId: name, error: e.message }) }
    }
  }
  if (o.json) { print(JSON.stringify(runs, null, 2)); return EXIT.ok }
  for (const r of runs) {
    if (r.error) { print(`${r.runId}  UNREADABLE: ${clean(r.error)}`); continue }
    const open = r.questions.filter(isOpen)
    print(`${r.runId}  ${r.skill ?? '-'}  ${r.state}  phase ${r.launches.at(-1)?.phase ?? '-'}  rounds ${r.rounds}  last update ${r.updatedAt}  ${r.run}`)
    for (const q of open) print(`  open ${q.id}: ${clean(q.question)}`)
  }
  if (!runs.length) print('no run has a status file')
  return EXIT.ok
}

const FLAGS = {
  init: ['run', 'phase', 'working', 'checkout', 'plan-file', 'claimed', 'afk', 'skill'],
  record: ['run', 'file'],
  watch: ['run', 'launch', 'transcript', 'start-ms', 'poll-ms'],
  note: ['run', 'launch', 'kind', 'text-file', 'question', 'ruling', 'task', 'file', 'end-states', 'ordinal', 'plan-file', 'from', 'to'],
  answer: ['run', 'question', 'words-file', 'source'],
  receipts: ['run', 'launch', 'ref', 'from', 'died'],
  close: ['run', 'launch', 'moves', 'final'],
  status: ['json'],
}
const BOOLEAN_FLAGS = ['afk', 'died', 'final', 'json']
function main (argv) {
  const [cmd, ...rest] = argv
  if (!Object.hasOwn(FLAGS, cmd ?? '')) usage(`the command must be one of ${Object.keys(FLAGS).join(', ')}`)
  let o
  try { o = parseArgs({ args: rest, options: Object.fromEntries(FLAGS[cmd].map(f => [f, { type: BOOLEAN_FLAGS.includes(f) ? 'boolean' : 'string' }])) }).values } catch (e) { usage(e.message) }
  switch (cmd) {
    case 'init': return cmdInit(o)
    case 'record': return cmdRecord(o)
    case 'watch': return cmdWatch(o)
    case 'note': return cmdNote(o)
    case 'answer': return cmdAnswer(o)
    case 'receipts': return cmdReceipts(o)
    case 'close': return cmdClose(o)
    case 'status': return cmdStatus(o)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (e) {
    if (!(e instanceof SteerError)) throw e
    process.stderr.write(`steer: ${e.message}\n`)
    process.exitCode = e.code
  }
}
