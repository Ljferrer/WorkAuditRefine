// Tests for plan-difficulty.mjs: the parser, the score from facts, the refusals, and the steps that run it.
// End state 1 of the usage leaderboard plan counts five of these titles, so each is a top-level test.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FORMULA, parsePlan, ratePlan, scoreFacts, taskKey } from './plan-difficulty.mjs'
import { extractFiles } from '../../war-campaign/assets/campaign-ledger.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../..')
const CLI = join(HERE, 'plan-difficulty.mjs')
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))

const TMP = mkdtempSync(join(tmpdir(), 'plan-difficulty-'))
after(() => rmSync(TMP, { recursive: true, force: true }))

const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid',
  '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
function repo(name, files) {
  const dir = join(TMP, name)
  mkdirSync(dir)
  git(dir, 'init', '-q')
  put(dir, files)
  return dir
}
function put(dir, files) {
  for (const f of files) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    writeFileSync(join(dir, f), 'x\n')
  }
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'files')
}
const task = (id, { files = ['a.js'], deps = '[]', requiresTest = false, repo: target = 'superproject', rating } = {}) => [
  `### Task ${id}: the ${id} task`,
  `- Files: ${files.map(f => `\`${f}\``).join(', ')}`,
  '- Plan slice: change `some/other.js` too',
  `- requiresTest: ${requiresTest}`,
  `- deps: ${deps}`,
  `- target repo: ${target}`,
  ...(rating === undefined ? [] : [rating]),
  '',
].join('\n')
const plan = (...tasks) => `# A plan\n\n## Phase 1 — One\n\n${tasks.join('\n')}\n## Open decisions\n\nNone.\n`
let n = 0
function run(dir, text, ...args) {
  const file = join(TMP, `plan-${n++}.md`)
  writeFileSync(file, text)
  const r = spawnSync(process.execPath, [CLI, file, '--repo', dir, ...args], { encoding: 'utf8', env })
  return { status: r.status, out: r.stdout + r.stderr }
}
const noFiles = () => new Set()
const rate = (text, tree = noFiles) => ratePlan(parsePlan(text), tree)

// ---- the facts -----------------------------------------------------------------------------------

test('difficulty: facts give the score, the mean and the total', () => {
  const dir = repo('facts', ['a.js', 'b.js', 'c.js'])
  const text = plan(
    task('1.1', { files: ['a.js', 'b.js', 'new.js'], requiresTest: true, rating: '- Difficulty: 3 — as the facts say' }),
    task('1.2', { files: ['only-new.js'], deps: '[1.1]', rating: '- Difficulty: 1' }),
  )
  const r = run(dir, text)
  assert.equal(r.status, 0, r.out)
  assert.match(r.out, /Phase 1, Task 1\.1: 3 files, 2 exist, 0 deps, 1 dependent, test yes: score 3, rated 3/)
  assert.match(r.out, /Phase 1, Task 1\.2: 1 file, 0 exist, 1 dep, 0 dependents, test no: score 1, rated 1/)
  assert.match(r.out, /mean 2\.00, total 4, 2 tasks/)
  assert.match(r.out, new RegExp(`formula ${FORMULA}\\b`))
})

test('difficulty: each fact moves the score, which stays from 1 to 5', () => {
  const base = { files: 1, existing: 0, deps: 0, dependents: 0, requiresTest: false }
  const score = facts => scoreFacts({ ...base, ...facts })
  assert.deepEqual([0, 1, 2, 3, 4, 6, 7, 50].map(files => score({ files })), [1, 1, 2, 2, 3, 3, 4, 4])
  // Each of the other four facts is half a step, so each is proved beside one partner.
  const half = { requiresTest: true }
  assert.equal(score(half), 1)
  assert.deepEqual([1, 2].map(existing => score({ ...half, existing })), [1, 2])
  assert.equal(score({ ...half, deps: 1 }), 2)
  assert.equal(score({ ...half, dependents: 1 }), 2)
  assert.equal(score({ deps: 1 }), 1)
  assert.equal(score({ files: 50, existing: 50, deps: 9, dependents: 9, requiresTest: true }), 5)
  assert.ok(Number.isInteger(FORMULA) && FORMULA >= 1)
})

test('difficulty: existence is read at the commit of --base, never in the working tree', () => {
  const dir = repo('base', ['a.js'])
  const first = git(dir, 'rev-parse', 'HEAD')
  put(dir, ['b.js'])
  writeFileSync(join(dir, 'c.js'), 'not committed\n')
  const text = plan(task('1.1', { files: ['a.js', 'b.js', 'c.js'] }))
  assert.match(run(dir, text).out, /3 files, 2 exist/)
  assert.match(run(dir, text, '--base', first).out, /3 files, 1 exist/)
  const bad = run(dir, text, '--base', 'no-such-commit')
  assert.equal(bad.status, 2)
  assert.match(bad.out, /no commit no-such-commit in /)
  // The steps pass no --repo, so the default must be the current folder.
  const file = join(TMP, 'no-repo-flag.md')
  writeFileSync(file, text)
  const here = spawnSync(process.execPath, [CLI, file], { cwd: dir, encoding: 'utf8', env })
  assert.equal(here.status, 0, here.stderr)
  assert.match(here.stdout, /3 files, 2 exist/)
})

test('difficulty: a submodule task is checked in its submodule at the base gitlink', () => {
  const sub = repo('sub-source', ['in/x.js'])
  const dir = repo('super', ['a.js'])
  git(dir, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', sub, 'vendor/lib')
  git(dir, 'commit', '-q', '-m', 'add the submodule')
  put(join(dir, 'vendor/lib'), ['in/later.js']) // after the gitlink, so the base does not have it
  const files = ['in/x.js', 'vendor/lib/in/x.js', 'in/later.js', 'a.js']
  const text = plan(task('1.1', { files, repo: '`vendor/lib`' }), task('1.2', { files: ['vendor/lib', 'a.js'] }))
  const r = run(dir, text)
  assert.match(r.out, /Task 1\.1: 4 files, 2 exist/)
  assert.match(r.out, /Task 1\.2: 2 files, 2 exist/, 'a gitlink path counts as existing')

  // A trailing slash or a leading ./ on the value changes nothing: the parser drops it, so a prefixed path still strips.
  for (const slashed of ['vendor/lib/', '`vendor/lib/`', 'vendor/lib//', './vendor/lib']) {
    assert.equal(parsePlan(plan(task('1.1', { files, repo: slashed }))).tasks[0].targetRepo, 'vendor/lib', slashed)
    assert.match(run(dir, plan(task('1.1', { files, repo: slashed }))).out, /Task 1\.1: 4 files, 2 exist/, slashed)
  }
  // A leading ./ on a listed file changes nothing either, with the submodule prefix or without it.
  const dotted = plan(task('1.1', { files: ['./vendor/lib/in/x.js', './in/x.js'], repo: 'vendor/lib' }))
  assert.match(run(dir, dotted).out, /Task 1\.1: 2 files, 2 exist/)

  // A repository that cannot be read gives no number. It never counts the files as new.
  const gone = rating => plan(task('1.1', { files, repo: 'vendor/gone', rating }))
  const old = run(dir, gone())
  assert.equal(old.status, 0, old.out)
  assert.match(old.out, /Task 1\.1: 4 files, n\/a exist.*score n\/a/)
  const rated = run(dir, gone('- Difficulty: 3 — guess'))
  assert.equal(rated.status, 2, rated.out)
  assert.match(rated.out, /Task 1\.1.*vendor\/gone/)
  assert.match(rated.out, /NOT READ .*it is no submodule there/)

  // The gitlink is read at --base too, not only at HEAD.
  const first = git(dir, 'rev-parse', 'HEAD')
  git(dir, 'add', 'vendor/lib')
  git(dir, 'commit', '-q', '-m', 'move the gitlink')
  assert.match(run(dir, text).out, /Task 1\.1: 4 files, 3 exist/)
  assert.match(run(dir, text, '--base', first).out, /Task 1\.1: 4 files, 2 exist/)
})

test('difficulty: a call with no plan path, with two, or with a plan that cannot be read exits 2', () => {
  const unread = spawnSync(process.execPath, [CLI, join(TMP, 'no-such-plan.md'), '--repo', ROOT], { encoding: 'utf8', env })
  assert.equal(unread.status, 2)
  assert.match(unread.stderr, /^plan-difficulty: .*no-such-plan\.md/)
  for (const args of [[], ['a.md', 'b.md']]) {
    const u = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env })
    assert.equal(u.status, 2)
    assert.match(u.stderr, /usage: plan-difficulty\.mjs <plan\.md>/)
  }
})

// ---- the refusals --------------------------------------------------------------------------------

test('difficulty: one step from the facts passes with a reason, two steps never do', () => {
  const dir = repo('steps', ['a.js'])
  // 4 files, nothing else: the facts give 3.
  const files = ['p.js', 'q.js', 'r.js', 's.js']
  const at = d => run(dir, plan(task('1.1', { files, rating: `- Difficulty: ${d} — the protocol is hard` })))
  assert.deepEqual([1, 2, 3, 4, 5].map(d => at(d).status), [1, 0, 0, 0, 1])
  assert.match(at(1).out, /REFUSED Phase 1, Task 1\.1: rated 1, but the facts give 3/)
  assert.match(at(5).out, /Phase 1, Task 1\.1: rated 5, but the facts give 3/)
})

test('difficulty: reason is required when the rating differs from the facts', () => {
  const dir = repo('reasons', ['a.js'])
  const at = rating => run(dir, plan(task('1.1', { rating })))
  assert.equal(at('- Difficulty: 1').status, 0)
  for (const bare of ['- Difficulty: 2', '- Difficulty: 2 —', '- Difficulty: 2 — <reason>', '- Difficulty: 2 — ...']) {
    const r = at(bare)
    assert.equal(r.status, 1, bare)
    assert.match(r.out, /Phase 1, Task 1\.1: .*no reason/)
  }
  assert.equal(at('- Difficulty: 2 — one file, but a hard one').status, 0)
  assert.equal(at('- Difficulty: 2 —\n  the reason is on the next line').status, 0)
  // The reason ends at the next bullet and at a line of only spaces, so neither text below is a reason.
  for (const next of ['- Done when: `true`', '  \n  an indented paragraph']) {
    const followed = at(`- Difficulty: 2\n${next}`)
    assert.equal(followed.status, 1, next)
    assert.match(followed.out, /Phase 1, Task 1\.1: .*no reason/)
  }
})

test('difficulty: partly rated plans and lines that do not parse are refused', () => {
  const dir = repo('partly', ['a.js'])
  const r = run(dir, plan(task('1.1', { rating: '- Difficulty: 1 — small' }), task('1.2')))
  assert.equal(r.status, 1)
  assert.match(r.out, /Phase 1, Task 1\.2: no Difficulty line/)
  assert.match(r.out, /mean n\/a, total n\/a/)
  for (const line of ['- Difficulty: 0 — x', '- Difficulty: 6 — x', '- Difficulty: 3.5 — x', '- Difficulty: 1/5 — x',
    '- Difficulty: high — x', '- Difficulty: 1 small', '- Difficulty:', '- Difficulty 1 — x', 'Difficulty: 1 — x',
    '  - Difficulty: 1 — x', '* Difficulty: 1 — x', '- Difficulty: 1 — x\n- Difficulty: 2 — y']) {
    // The only task with a field, so a silent miss would read as an old plan and exit 0.
    const bad = run(dir, plan(task('1.1', { rating: line })))
    assert.equal(bad.status, 1, `${line}\n${bad.out}`)
    assert.match(bad.out, /Phase 1, Task 1\.1: .*does not parse/, line)
  }
  assert.match(run(dir, plan(task('1.1', { rating: '- Difficulty: 1 — x\n- Difficulty: 2 — y' }))).out,
    /more than one Difficulty line does not parse/)
})

test('difficulty: a rating that belongs to no readable task is refused', () => {
  const dir = repo('lost', ['a.js'])
  const rating = '- Difficulty: 1 — x'
  assert.match(run(dir, `## Phase 1 — One\n\n### First work\n${rating}\n`).out, /line 4: .*no task/)
  assert.equal(run(dir, `## Phase 1 — One\n\n### First work\n${rating}\n`).status, 1)
  const twice = run(dir, plan(task('1.1', { rating }), task('1.1', { rating })))
  assert.equal(twice.status, 1)
  assert.match(twice.out, /Task 1\.1: .*twice/)
  const noPhase = run(dir, task('1.1', { rating }))
  assert.equal(noPhase.status, 1)
  assert.match(noPhase.out, /Task 1\.1: .*no phase/)
  const unread = run(dir, plan(task('1.1', { rating }).replace('`a.js`', '`TODO`')))
  assert.equal(unread.status, 1)
  assert.match(unread.out, /Task 1\.1: .*Files/)
  assert.equal(run(dir, plan(task('1.1', { rating }).replace('`a.js`', 'None — a check only'))).status, 0)
})

test('difficulty: an old plan gives n/a and exits 0', () => {
  const dir = repo('old', ['a.js'])
  const r = run(dir, plan(task('1.1'), task('1.2')))
  assert.equal(r.status, 0, r.out)
  assert.match(r.out, /mean n\/a, total n\/a/)
  assert.match(r.out, /score 1, rated n\/a/)
  assert.equal(run(dir, '# Only prose\n').status, 0)
  // A bullet about the term is prose before the first phase and after the last one.
  const term = '- Difficulty: 1 to 5 per task\n'
  for (const text of [plan(task('1.1')).replace('## Phase 1', `${term}\n## Phase 1`), plan(task('1.1')) + term]) {
    assert.ok(text.includes(term))
    const prose = run(dir, text)
    assert.equal(prose.status, 0, prose.out)
    assert.match(prose.out, /mean n\/a, total n\/a/)
  }
})

// ---- the parser ----------------------------------------------------------------------------------

test('difficulty: the parser keys a task by phase and task id', () => {
  const rating = d => `- **Difficulty:** ${d} – why`
  const text = `- **Difficulty:** the 1 to 5 score of a task\n## Phase 1 — One\n${task('1', { rating: rating(1) })}`
    // A code span opens no fence. A tilde fence opens one, also with a backtick in its info string.
    + '```x``` is a code span\n~~~ `x`\n### Task 8: a fenced example\n~~~\n'
    + `## Phase 2: Two\n${task('T1', { rating: rating(2) })}\n\`\`\`\`\n### Task 9: a fenced example\n\`\`\`\n${rating(5)}\n\`\`\`\`\n`
  const { tasks, problems } = parsePlan(text)
  assert.deepEqual(problems, [])
  assert.deepEqual(tasks.map(t => [t.key, t.phase, t.id, t.difficulty, t.reason]),
    [['1/1', '1', '1', 1, 'why'], ['2/1', '2', '1', 2, 'why']])
  assert.equal(taskKey('Phase 2', 'Task T1'), '2/1')
  assert.equal(taskKey(2, '2.1'), '2/2.1')
  const [bare] = parsePlan('## Phase 1\n### Task 1.1: x\n- Files: `a.js`\n').tasks
  assert.equal(bare.requiresTest, true)
  assert.equal(bare.targetRepo, 'superproject')
})

test('difficulty: deps in each live form count, and dependents come from them', () => {
  const text = `## Phase 1 — One\n${task('T1.1')}${task('1.2', { deps: '[T1.1, Task 1.1]  ← wave edge' })}`
    + `${task('1.3', { deps: '[1.1, `1.2`]' })}${task('1.4', { deps: 'none (single task)' })}`
    + `## Phase 2 — Two\n${task('1')}${task('2', { deps: '[1]' })}${task('3', { deps: '[Phase 1 Task 1.4]' })}`
    + task('4', { deps: '[1.2]' })
  const factsOf = plan => Object.fromEntries(rate(plan).rows.map(r => [r.key, [r.facts.deps, r.facts.dependents]]))
  assert.deepEqual(factsOf(text), { '1/1.1': [0, 2], '1/1.2': [1, 2], '1/1.3': [2, 0], '1/1.4': [0, 1],
    '2/1': [0, 1], '2/2': [1, 0], '2/3': [1, 0], '2/4': [1, 0] })
  // Two other phases have a task 1, so the bare id names neither. It still counts as a dep.
  const unclear = `## Phase 1\n${task('1')}## Phase 2\n${task('1')}## Phase 3\n${task('2', { deps: '[1]' })}`
  assert.deepEqual(factsOf(unclear), { '1/1': [0, 0], '2/1': [0, 0], '3/2': [1, 0] })
  // Each phase restarts its numbers, so the bare id names the task of its own phase.
  const restart = `## Phase 1\n${task('1')}## Phase 2\n${task('1')}${task('2', { deps: '[1]' })}`
  assert.deepEqual(factsOf(restart), { '1/1': [0, 0], '2/1': [0, 1], '2/2': [1, 0] })
  // A dep that names its phase never falls back to a task of another phase.
  const absent = `## Phase 1\n${task('1')}## Phase 2\n${task('2', { deps: '[Phase 3 Task 1]' })}`
  assert.deepEqual(factsOf(absent), { '1/1': [0, 0], '2/2': [1, 0] })
})

test('difficulty: the template examples parse, pass the check and keep their Files list', () => {
  const skill = readFileSync(join(HERE, '../SKILL.md'), 'utf8')
  const fences = skill.split(/^### Example [AB] /m).slice(1).map(s => s.match(/^```\n([\s\S]*?)^```$/m)[1])
  assert.equal(fences.length, 2)
  // Example A says "as the facts say", and Example B says "one step above the facts".
  const steps = [[0], [1]]
  for (const [i, text] of fences.entries()) {
    const { tasks } = parsePlan(text)
    assert.ok(tasks.length > 0 && tasks.every(t => t.difficulty !== null && t.reason))
    const without = text.replace(/^- Difficulty: .*\n/gm, '')
    assert.notEqual(without, text)
    assert.ok(extractFiles(text).length > 0)
    assert.deepEqual(extractFiles(text), extractFiles(without))
    // Both stories change code that exists, and the files of the story are all there.
    const { rows, problems } = rate(text, () => new Set(tasks.flatMap(t => t.files)))
    assert.deepEqual(problems, [])
    assert.deepEqual(rows.map(r => r.difficulty - r.score), steps[i])
  }
})

test('difficulty: the campaign ledger reads the same Files with the new bullet in any place', () => {
  const bullet = '- Difficulty: 2 — `src/not-a-footprint.js` is hard, `x/y.sh` too'
  const lines = task('1.1', { files: ['src/a.js', 'src/b.js'] }).trim().split('\n')
  for (const body of [lines, lines.map(l => l.startsWith('- Files') ? l.replaceAll('`', '') : l)])
    for (let at = 1; at <= body.length; at++)
      assert.deepEqual(extractFiles(body.toSpliced(at, 0, bullet)), ['src/a.js', 'src/b.js'], `bullet at ${at}`)
})

// ---- the steps -----------------------------------------------------------------------------------

test('difficulty: steps run the script before the plan is written and after the last red-team patch', () => {
  const read = f => readFileSync(join(ROOT, 'skills', f), 'utf8')
  // part: the text from <from> to the next <to>. Each anchor must be there.
  const part = (text, from, to) => {
    const a = text.indexOf(from)
    const b = text.indexOf(to, a + from.length)
    assert.ok(a >= 0 && b > a, `no part from "${from}" to "${to}"`)
    return text.slice(a, b).replace(/^> /gm, '').replace(/\s+/g, ' ')
  }
  const RUN = /run `node "\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war-strategy\/assets\/plan-difficulty\.mjs" <(?:draft|plan)>/i
  const POINTER = /[Ww]hen you rate (?:a|each) task, read \[[^\]]*difficulty\.md`?\]\([^)]*difficulty\.md\)/
  const BEFORE = /before (?:you write )?the plan file/i
  const MEAN = /prints a number as the mean/ // a draft with no rating exits 0 too, so the exit code is not enough
  const strategy = read('war-strategy/SKILL.md')
  for (const [name, text, needs] of [
    ['interview stage 5', part(read('war-strategy/references/plan-interview.md'), '**Stage 5', '\n## '), [RUN, POINTER, BEFORE, MEAN]],
    ['conversion', part(strategy, '### With-artifact invoke', '\n## 5.'), [RUN, POINTER, BEFORE, MEAN]],
    ['conversion step 4', part(strategy, '4. **Given a SPEC', '5. **Rate the difficulty**'), [/scratch draft until step 5 passes, then write that file/]],
    ['handoff directive', part(strategy, '> **Intent interview:**', '### With-artifact invoke'), [RUN, POINTER, BEFORE, MEAN]],
    ['war-machine', part(read('war-machine/SKILL.md'), '4. **Write the plan**', '5. **Lint'), [RUN, POINTER, BEFORE, MEAN]],
    ['red-team', part(read('red-team/SKILL.md'), '5. **Grill', '6. **Emit'), [RUN, POINTER, /after the last patch/i, /is never a blocker/,
      /correct that rating/, /If a patch changed a task's `Files:`, `deps` or `requiresTest`, rate that task again/]],
  ]) for (const need of needs) assert.match(text, need, name)
  assert.doesNotMatch(read('war/SKILL.md'), /plan-difficulty/, '/war never runs it as a check')
})
