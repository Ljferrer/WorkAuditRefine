// Background runs of /zero-in: the status file, the launch and the answer of another session.
// Each name starts with `zero-in-status: `. Keep each test flat, and put no number sign in a name.
// The commands and the record come out of SKILL.md, so a wrong one there turns a test red.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assessCard, parseZeroInArgs } from './zero-in-args.mjs'
import { EXIT, RUN_STATES, STATUS_FILE } from '../../war/assets/steer.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const read = path => readFileSync(join(ROOT, path), 'utf8')
const skill = read('skills/zero-in/SKILL.md')
const start = skill.split('## 1. ')[1].split('## 2. ')[0]
const status = skill.split('## Status file and background runs')[1] ?? ''

const sh = (cwd, command) => spawnSync('bash', ['-c', command], { cwd, encoding: 'utf8', timeout: 60000, env: { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT } })
const ok = r => { assert.equal(r.status, 0, r.stderr + r.stdout); return r.stdout.trim() }
const git = (cwd, ...args) => ok(spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }))
// The one command line of SKILL.md that holds `mark`, with each placeholder filled.
function command (mark, fill = {}) {
  const lines = skill.split('\n').filter(l => /^(?:dirname |bash |echo |mkdir |cp |node |claude )/.test(l) && l.includes(mark))
  assert.equal(lines.length, 1, `one command line holds ${mark}`)
  const line = Object.entries(fill).reduce((text, [k, v]) => text.replaceAll(`<${k}>`, () => v), lines[0])
  assert.doesNotMatch(line, /<[a-z ]+>/, 'each placeholder is filled')
  return line
}
// A main checkout with one linked worktree, as a background session has it.
function checkouts (t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'zero in-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const main = join(dir, 'main'), linked = join(dir, 'linked')
  git(dir, 'init', '-q', main)
  git(main, 'commit', '-q', '--allow-empty', '-m', 'base')
  git(main, 'worktree', 'add', '-q', '--detach', linked)
  const file = (name, body) => { const path = join(dir, name); writeFileSync(path, typeof body === 'string' ? body : JSON.stringify(body)); return path }
  return { main, linked, file }
}
// The start lines of section 1, each run as its own call from the linked worktree.
function folder (c) {
  const main = ok(sh(c.linked, command('dirname "')))
  ok(sh(c.linked, command('ensure-exclude', { main })))
  return { main, run: ok(sh(c.linked, command('echo "', { main }))) }
}
function started (t) {
  const c = checkouts(t)
  const { run } = folder(c)
  ok(sh(c.linked, command(' init ', { 'run folder': run })))
  const record = body => sh(c.linked, command(' record ', { 'run folder': run, 'record file': c.file('record.json', body) }))
  const answer = (id, words, source = 'session-9') => sh(c.linked, command(' answer ', { 'run folder': run, 'question id': id, 'words file': c.file('words.txt', words), 'session id': source }))
  return { ...c, run, record, answer, state: () => JSON.parse(readFileSync(join(run, STATUS_FILE), 'utf8')) }
}
// The lines of the first fence of section 1.
const startLines = () => /```\n([\s\S]*?)\n```/.exec(start)[1].split('\n')
const sample = () => JSON.parse(/```json\n([\s\S]*?)\n```/.exec(status)[1])

test('zero-in-status: the start commands make the run folder in the main checkout and keep each checkout clean', t => {
  const r = started(t)
  assert.ok(r.run.startsWith(join(r.main, '.claude', 'war', 'runs', 'zero-in-')), r.run)
  assert.match(r.run, /zero-in-\d{8}T\d{6}Z-\d+$/, 'the run id comes from the start time')
  assert.equal(r.state().skill, 'zero-in')
  for (const tree of [r.main, r.linked]) assert.equal(git(tree, 'status', '--porcelain'), '', tree)
})

test('zero-in-status: the start comes before the parse, and the main checkout is found as in red-team', () => {
  assert.ok(start.includes('ensure-exclude "<main>"'))
  assert.ok(start.indexOf('ensure-exclude "<main>"') < start.indexOf(' init --skill zero-in'))
  assert.ok(start.indexOf(' init --skill zero-in') < start.indexOf('zero-in-args.mjs"'))
  const redTeam = /dirname "\$\(git rev-parse [^)]*\)"/.exec(read('skills/red-team/SKILL.md'))[0]
  assert.equal(startLines()[0], redTeam, 'the whole line is the red-team expression')
})

test('zero-in-status: each start line is its own call, and only the dirname line names git', () => {
  const lines = startLines()
  assert.deepEqual(lines.map(l => l.split(' ')[0]), ['dirname', 'bash', 'echo'])
  for (const line of lines) assert.doesNotMatch(line, /&&|;|\|/, line)
  assert.deepEqual(lines.filter(l => /\bgit\b/.test(l)), [lines[0]])
  const rule = 'as its own Bash call, never chained with another command'
  assert.ok(start.includes(rule) && read('skills/red-team/SKILL.md').includes(rule), 'the rule reads as in red-team')
  const stop = start.indexOf('If `<main>` holds a double quote, a backtick, a `$` or a backslash, stop')
  assert.ok(stop > -1 && stop < start.indexOf('ensure-exclude "<main>"'), 'the check comes before a command holds the path')
  assert.match(status, /Run the `dirname`, `ensure-exclude` and `echo` commands of section 1 once, each as its own Bash call/)
})

test('zero-in-status: an answer from another session keeps the stored round count', t => {
  const r = started(t), stop = { ...sample(), rounds: 2 }
  ok(r.record(stop))
  const [question] = r.state().questions
  ok(r.answer(question.id, 'Yes. Keep "both" $(id).\n'))
  ok(sh(r.linked, command(' init ', { 'run folder': r.run })))
  assert.equal(r.state().rounds, 2, 'the answer and a second init keep the count')
  assert.deepEqual(r.state().answers.map(a => [a.question, a.words, a.source]), [[question.id, 'Yes. Keep "both" $(id).', 'session-9']])
  assert.equal(r.record({ state: 'running', rounds: 0 }).status, EXIT.refused, 'no record lowers the count')
  assert.equal(r.record({ state: 'waiting', questions: stop.questions }).status, EXIT.refused, 'an answered question is not listed again')
  ok(r.record({ state: 'done', rounds: 3, questions: [], close: { state: 'settled' } }))
  assert.deepEqual([r.state().rounds, r.state().state, r.state().closeReports[0].report.state], [3, 'done', 'settled'])
})

test('zero-in-status: an answer without the exact words or an open question id changes nothing', t => {
  const r = started(t)
  ok(r.record(sample()))
  const [question] = r.state().questions
  assert.notEqual(r.answer(question.id, ' \n').status, 0)
  assert.notEqual(r.answer('q00000000', 'yes').status, 0)
  assert.notEqual(r.answer(question.id, 'yes', '').status, 0)
  assert.deepEqual([r.state().answers, r.state().questions[0].answeredAt], [[], undefined])
})

test('zero-in-status: the skill writes the record at each stop and names each state', () => {
  assert.ok(status.includes('`' + STATUS_FILE + '`'), 'the doc uses the file name that steer.mjs exports')
  const named = [...status.matchAll(/^- `([a-z]+)`: /gm)].map(m => m[1])
  assert.deepEqual(named.sort(), [...RUN_STATES].sort())
  assert.match(status, /At each stop, and after each audit round that counts, write the record/)
  assert.match(status, /`questions` is the whole list of open questions/)
  assert.deepEqual(Object.keys(sample()).sort(), ['close', 'questions', 'rounds', 'state'])
})

test('zero-in-status: a launch passes only the path of the brief file', () => {
  const line = command('claude --bg', { model: 'opus', effort: 'high', mode: 'auto', 'run id': 'zero-in-1', 'run folder': '/r/.claude/war/runs/zero-in-1' })
  assert.equal(line, 'claude --bg --model opus --effort high --permission-mode auto -n "zero-in-1" "/work-audit-refine:zero-in /r/.claude/war/runs/zero-in-1.txt"')
  assert.match(start, /If the whole argument is one absolute path that ends in `\/\.claude\/war\/runs\/zero-in-<time>-<number>\.txt`, a background launch started this run/)
  assert.match(start, /that file is the `<args file>`, and the path without `\.txt` is the `<run folder>`/)
})

test('zero-in-status: a launch writes the brief to a scratch file and copies it under the main checkout', t => {
  const c = checkouts(t), { main, run } = folder(c), brief = c.file('brief.txt', 'fix #12\nOperator request: `fix 12`\n')
  assert.equal(main, c.main)
  assert.ok(!existsSync(join(main, '.claude', 'war', 'runs')), 'no init ran, so the launch makes the folder')
  for (const line of [command('mkdir ', { main }), command('cp "', { 'brief file': brief, 'run folder': run })]) {
    assert.doesNotMatch(line, /&&|;|\||\bgit\b/, line)
    ok(sh(c.linked, line))
  }
  assert.equal(readFileSync(`${run}.txt`, 'utf8'), readFileSync(brief, 'utf8'))
  assert.ok(!existsSync(run), 'the launch starts no status file')
  for (const tree of [c.main, c.linked]) assert.equal(git(tree, 'status', '--porcelain'), '', tree)
  assert.match(status, /Write the brief to a scratch file with the Write tool/)
  assert.match(status, /A session in a linked worktree cannot Write under `<main>`/)
  assert.ok(status.indexOf('Write the brief to a scratch file') < status.indexOf('mkdir -p'), 'the write comes before the folder')
  assert.ok(status.indexOf('mkdir -p') < status.indexOf('cp "<brief file>"'), 'the folder comes before the copy')
  assert.doesNotMatch(skill, /Write `<[^>]*>[^`]*` with the Write tool/, 'no step writes a placeholder path with the Write tool')
})

test('zero-in-status: the parse line reads a copied brief under a path that holds a space', t => {
  const c = checkouts(t), { main, run } = folder(c), brief = c.file('brief.txt', 'fix #12 --rounds 2\nOperator request: `fix 12`\n')
  assert.match(run, / /, 'the fixture path holds a space')
  ok(sh(c.linked, command('mkdir ', { main })))
  ok(sh(c.linked, command('cp "', { 'brief file': brief, 'run folder': run })))
  const p = JSON.parse(ok(sh(c.linked, command('zero-in-args.mjs" --config', { 'args file': `${run}.txt` }))))
  assert.deepEqual([p.brief, p.rounds, p.errors], ['fix #12 Operator request: `fix 12`', 2, []])
})

test('zero-in-status: each decision is one question, and an open ask is not counted twice', () => {
  const waiting = status.split('\n').find(l => l.startsWith('- `waiting`: '))
  assert.match(waiting, /each finding only the operator can decide is one question/)
  const loop = skill.split('## 4. Audit and fix')[1].split('## 5. Report')[0]
  assert.match(loop, /Stop the loop on an `ask` finding, a seat `escalate`, or a finding only the operator can decide/)
  // The prefix comes from the guard, so a new spelling there turns this red.
  const prefix = assessCard({ asks: ['a or b?'] }).reasons.find(r => r.endsWith('a or b?')).replace(' a or b?', '')
  assert.ok(waiting.includes(`Each \`asks\` row, each \`hold\` reason other than an \`${prefix}\` one,`), prefix)
})

test('zero-in-status: a resumed audit round counts the work of an answer before it can settle', () => {
  assert.match(status, /After an audit round, count the work that an answer asks for as an open Minor of that round, then go on with step 5 of that round\./)
  const loop = skill.split('## 4. Audit and fix')[1].split('## 5. Report')[0]
  assert.match(loop, /^5\. If no Critical, Major or Minor survives,.* closes as `settled`\.$/m, 'step 5 is the settle step, and an open Minor stops it')
})

test('zero-in-status: a launched run never launches, and the launching session stops after the launch', () => {
  const launch = status.split('### Launch a background run')[1]
  assert.match(launch, /^5\. .*The launching session runs no later section of this skill\.$/m)
  assert.match(launch, /^In the launched run, the brief file is the operator's invocation\. A launched run never launches again\./m)
})

test('zero-in-status: the launch takes the model, the effort and the mode from the operator', () => {
  assert.match(status, /Take the model, the effort and the permission mode from the operator's request/)
  assert.match(status, /Never pick a permission mode that is wider than the mode of this session/)
})

test('zero-in-status: the brief of a launch counts only when the operator asked, and it quotes the request', () => {
  assert.match(status, /Launch only when the operator asked for it/)
  assert.match(status, /The brief then counts as the operator's invocation/)
  assert.match(status, /If the brief file quotes no request, close as `held`/)
  // The form that the skill gives: a quote in backticks sets no flag.
  const p = parseZeroInArgs('fix #12 --rounds 2\nOperator request: `run zero-in on #12 in the background, --rounds 2`\n', 6)
  assert.deepEqual([p.rounds, p.issues, p.errors], [2, ['12'], []])
  assert.match(p.brief, /`run zero-in on #12 in the background, --rounds 2`/)
})

test('zero-in-status: a launched brief writes an issue number with its number sign', () => {
  const issues = brief => parseZeroInArgs(`${brief}\nOperator request: \`run zero-in on that issue in the background\`\n`, 6).issues
  assert.deepEqual([issues('1234'), issues('#1234')], [[], ['1234']], 'a bare number beside the quote names no issue')
  assert.match(status, /Write an issue number as `#1234`, never as a bare number/)
})

test('zero-in-status: a session that launches starts no status file of its own', () => {
  const route = start.indexOf('If the operator asked for a background run, follow `Launch a background run` with this folder, and start no status file here')
  assert.ok(route > start.indexOf('ensure-exclude "<main>"'), 'the route uses the printed folder')
  assert.ok(route < start.indexOf(' init --skill zero-in'), 'the route comes before the status file')
})

test('zero-in-status: the path check runs before the shell of the launch reads the path', () => {
  const check = status.indexOf('If the path holds a double quote, a backtick, a `$` or a backslash, do not launch')
  assert.ok(check > -1 && check < status.indexOf('claude --bg'))
})

test('zero-in-status: an answer needs the exact words and the question id, and has limits', () => {
  assert.match(status, /counts only if it holds the operator's exact words and the question id/)
  assert.match(status, /An answer never resets the round count/)
  assert.match(status, /It never approves a permission, a merge or a push/)
  assert.match(status, /Read `rounds` from the status file, and count on from it/)
})

test('zero-in-status: snipe accepts the goal of a recorded answer and of a launched brief', () => {
  const goal = read('skills/snipe/SKILL.md').split('## 5. Inside an operator goal')[1].split('## Non-goals')[0]
  assert.match(goal, /A goal also counts if the operator set it through an answer that a `\/zero-in` run recorded with the operator's exact words and the question id/)
  assert.match(goal, /The brief file of a background `\/zero-in` launch counts too, if it quotes the operator's request/)
})

test('zero-in-status: snipe never makes a flame graph', () => {
  assert.match(read('skills/snipe/SKILL.md'), /A `\/snipe` run never makes a flame graph: the target can be a stranger's pull request, and a profiler would run its code/)
})

test('zero-in-status: the help card names the status file and links to its section', () => {
  const row = read('skills/war-help/SKILL.md').split('\n').find(l => l.startsWith('| `/zero-in` |'))
  assert.ok(row.includes('`' + STATUS_FILE + '`'))
  assert.ok(row.includes('(../zero-in/SKILL.md#status-file-and-background-runs)'))
  assert.match(skill, /^## Status file and background runs$/m, 'the link target exists')
})
