#!/usr/bin/env node
// plan-difficulty: scores each task of a plan from facts, and checks the `- Difficulty:` lines against them.
// The rule and the steps that run it: skills/war-strategy/references/difficulty.md.
//
// CLI: plan-difficulty.mjs <plan.md> [--base <commit>] [--repo <path>]
// Exit 0: each rating holds, or the plan has no rating ("n/a"). Exit 1: a rating is refused.
// Exit 2: a usage error, or git cannot read what the score of a rated plan needs.
import { readFileSync, realpathSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { extractFiles } from '../../war-campaign/assets/campaign-ledger.mjs'

// Add 1 with each change of scoreFacts. A rank or a chart never mixes two formulas.
export const FORMULA = 1

// The number of files gives 0 to 3 steps. Each other fact gives half a step.
export function scoreFacts({ files, existing, deps, dependents, requiresTest }) {
  const size = files >= 7 ? 3 : files >= 4 ? 2 : files >= 2 ? 1 : 0
  const halves = [existing >= 2, deps >= 1, dependents >= 1, requiresTest].filter(Boolean).length
  return Math.min(5, 1 + Math.floor(size + halves / 2))
}

// "Phase 2" is "2", and "Task T1.1" and "T1.1" are "1.1".
const phaseId = s => String(s).trim().replace(/^phase\s+/i, '')
const taskId = s => String(s).trim().replace(/^task\s+/i, '').replace(/^t(?=\d)/i, '')
export const taskKey = (phase, id) => `${phaseId(phase)}/${taskId(id)}`

// A Difficulty line, good or bad: a bullet that starts with the word, or the word and a colon.
const RATING_LIKE = /^\s*(?:[-*+]\s+\**difficulty\b|\**difficulty\**\s*:)/i
const RATING = /^- \**Difficulty:\**\s*([1-5])(?:\s*$|\s+[—–-](?:\s+(.*))?$)/

// parsePlan(text): { tasks, problems }. `problems` are faults of the plan text, as strings.
// A task is { key, phase, id, title, difficulty, reason, hasLine, files, noFiles, deps, requiresTest, targetRepo }.
// `difficulty` is null when the task has no line that parses.
export function parsePlan(text) {
  const tasks = []
  const problems = []
  let phase = null
  let task = null
  let fence = null
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    const mark = line.match(/^\s*(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null
      continue
    }
    // Backticks with one more backtick later on the line are a code span, not a fence.
    if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) { fence = mark[1]; continue }
    const phaseHead = line.match(/^#{2,3}\s+Phase\s+(\S+)/i)
    const taskHead = line.match(/^#{3,4}\s+Task\s+(\S+)\s*(.*)$/i)
    if (phaseHead) {
      phase = phaseId(phaseHead[1].replace(/[:.,]+$/, ''))
      task = null
    } else if (taskHead) {
      const id = taskId(taskHead[1].replace(/[:.,]+$/, ''))
      task = { key: taskKey(phase ?? '', id), phase, id, title: taskHead[2].replace(/^[—–:-]+\s*/, ''), lines: [] }
      tasks.push(task)
    } else if (/^#{1,4}\s/.test(line)) {
      if (/^##?\s/.test(line)) phase = null
      task = null
    } else if (task) task.lines.push(line)
    // Outside a phase, such a bullet is prose of the decision record.
    else if (phase !== null && /^\s*[-*+]\s+\**difficulty\b\W*\d/i.test(line)) problems.push(`line ${i + 1}: a Difficulty line that belongs to no task`)
  }
  for (const t of tasks) readFields(t, problems)
  if (tasks.some(t => t.hasLine)) {
    const seen = new Set()
    for (const t of tasks) {
      if (t.phase === null) problems.push(`${nameOf(t)}: it is under no phase heading`)
      if (seen.has(t.key)) problems.push(`${nameOf(t)}: the plan has this task twice`)
      seen.add(t.key)
      if (!t.hasLine) problems.push(`${nameOf(t)}: no Difficulty line, but other tasks have one`)
      if (!t.files.length && !t.noFiles) problems.push(`${nameOf(t)}: the Files line names no file that can be read`)
    }
  }
  return { tasks, problems }
}

function readFields(t, problems) {
  const { lines } = t
  delete t.lines
  const field = name => lines.find(l => new RegExp(`^- \\**${name}:`, 'i').test(l))?.replace(/^[^:]*:\**\s*/, '') ?? ''
  t.files = extractFiles(lines)
  t.noFiles = /^none\b/i.test(field('Files?'))
  const deps = field('deps')
  t.deps = (deps.match(/\[([^\]]*)\]/)?.[1] ?? (/^none\b/i.test(deps) ? '' : deps)).replaceAll('`', '')
    .split(',').map(s => s.trim()).filter(Boolean)
  t.requiresTest = !/^false\b/i.test(field('requiresTest')) // an absent field keeps the strict default
  // No leading ./ and no trailing slash, so the gitlink lookup and the prefix in inRepo read the same value.
  t.targetRepo = (field('target repo').replaceAll('`', '').match(/^\S+/)?.[0] ?? 'superproject').replace(/^\.\//, '').replace(/\/+$/, '')

  const at = lines.flatMap((l, i) => (RATING_LIKE.test(l) ? [i] : []))
  const found = at.length === 1 ? lines[at[0]].match(RATING) : null
  t.hasLine = at.length > 0
  t.difficulty = found ? Number(found[1]) : null
  t.reason = ''
  if (found) {
    const rest = lines.slice(at[0] + 1)
    const end = rest.findIndex(l => !l.trim() || !/^\s/.test(l))
    t.reason = [found[2] ?? '', ...rest.slice(0, end < 0 ? undefined : end)].map(l => l.trim()).join(' ').trim()
  } else if (at.length) {
    problems.push(`${nameOf(t)}: ${at.length > 1 ? 'more than one Difficulty line' : `"${lines[at[0]].trim()}"`} does not parse. Write one line: - Difficulty: <1-5> — <reason>`)
  }
}

const nameOf = t => `${t.phase === null ? '' : `Phase ${t.phase}, `}Task ${t.id}`

// ratePlan(parsed, treeOf): { rows, problems, unread, rated, mean, total }.
// treeOf(targetRepo) gives the Set of paths at the base, or throws when git cannot read that repository.
export function ratePlan({ tasks, problems }, treeOf) {
  problems = [...problems]
  const unread = []
  const byKey = new Map(tasks.map(t => [t.key, t]))
  // A bare id names a task of the same phase first. Else it names the one task of the plan with that id.
  const target = (t, dep) => {
    const [, phase, id] = dep.match(/^(?:phase\s+([^\s,/]+)[\s/]+)?(.*)$/i)
    const same = byKey.get(taskKey(phase ?? t.phase ?? '', id))
    if (same || phase) return same?.key ?? dep
    const others = tasks.filter(o => o.id === taskId(id))
    return others.length === 1 ? others[0].key : dep
  }
  const deps = new Map(tasks.map(t => [t, new Set(t.deps.map(d => target(t, d)))]))
  const rated = tasks.some(t => t.hasLine)
  const rows = tasks.map(t => {
    const facts = {
      files: t.files.length,
      existing: null,
      deps: deps.get(t).size,
      dependents: tasks.filter(o => deps.get(o).has(t.key)).length,
      requiresTest: t.requiresTest,
    }
    try {
      const tree = treeOf(t.targetRepo)
      facts.existing = t.files.filter(f => tree.has(inRepo(f, t.targetRepo))).length
    } catch (e) {
      unread.push(`${nameOf(t)}: cannot read the target repo ${t.targetRepo} at the base: ${e.message}`)
    }
    const score = facts.existing === null ? null : scoreFacts(facts)
    if (score !== null && t.difficulty !== null && t.difficulty !== score) {
      if (Math.abs(t.difficulty - score) > 1) problems.push(`${nameOf(t)}: rated ${t.difficulty}, but the facts give ${score}. One step is the limit`)
      // A reason needs a word. A placeholder such as <reason> is none.
      else if (!/[\p{L}\p{N}]/u.test(t.reason.replace(/<[^>]*>/g, ''))) problems.push(`${nameOf(t)}: rated ${t.difficulty}, the facts give ${score}, and there is no reason`)
    }
    return { ...t, facts, score }
  })
  const all = rows.length > 0 && rows.every(r => r.difficulty !== null)
  const total = all ? rows.reduce((sum, r) => sum + r.difficulty, 0) : null
  return { rows, problems, unread, rated, total, mean: all ? total / rows.length : null }
}

// A path in a submodule task can start at the superproject or at the submodule.
const inRepo = (file, repo) => {
  const f = file.replace(/^\.\//, '') // before the prefix test, so ./<repo>/x strips too
  return (f.startsWith(`${repo}/`) ? f.slice(repo.length + 1) : f).replace(/\/$/, '')
}

// gitTrees(repo, base): the treeOf of a real repository. A base that is no commit throws here.
function gitTrees(repo, base) {
  const git = (cwd, ...args) => {
    try {
      return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (e) {
      throw new Error((e.stderr || e.message).trim().split('\n')[0])
    }
  }
  const root = git(repo, 'rev-parse', '--show-toplevel').replace(/\n$/, '')
  let commit
  try {
    commit = git(root, 'rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim()
  } catch (e) {
    throw new Error(`no commit ${base} in ${root}: ${e.message}`)
  }
  const list = (cwd, sha) => new Set(git(cwd, 'ls-tree', '-r', '-t', '-z', '--full-tree', '--name-only', sha).split('\0'))
  const cache = new Map()
  return target => {
    if (!cache.has(target)) {
      if (target === 'superproject') cache.set(target, list(root, commit))
      else {
        const link = git(root, '--literal-pathspecs', 'ls-tree', '--full-tree', commit, '--', target).match(/^160000 commit (\S+)/)
        if (!link) throw new Error('it is no submodule there')
        cache.set(target, list(join(root, target), link[1]))
      }
    }
    return cache.get(target)
  }
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const USAGE = 'usage: plan-difficulty.mjs <plan.md> [--base <commit>] [--repo <path>]'

function main(argv) {
  let result
  try {
    const { values, positionals } = parseArgs({ args: argv, allowPositionals: true,
      options: { base: { type: 'string', default: 'HEAD' }, repo: { type: 'string', default: '.' } } })
    if (positionals.length !== 1) throw new Error(USAGE)
    result = ratePlan(parsePlan(readFileSync(positionals[0], 'utf8')), gitTrees(values.repo, values.base))
  } catch (e) {
    console.error(`plan-difficulty: ${e.message}`)
    return 2
  }
  const { rows, problems, unread, rated, mean, total } = result
  for (const r of rows) {
    const f = r.facts
    console.log(`${nameOf(r)}: ${count(f.files, 'file')}, ${f.existing ?? 'n/a'} exist, ${count(f.deps, 'dep')}, ${count(f.dependents, 'dependent')}, test ${f.requiresTest ? 'yes' : 'no'}: score ${r.score ?? 'n/a'}, rated ${r.difficulty ?? 'n/a'}`)
  }
  console.log(`Plan: mean ${mean?.toFixed(2) ?? 'n/a'}, total ${total ?? 'n/a'}, ${count(rows.length, 'task')}, formula ${FORMULA}`)
  for (const p of problems) console.error(`REFUSED ${p}`)
  for (const u of unread) console.error(`NOT READ ${u}`)
  if (problems.length) return 1
  return rated && unread.length ? 2 : 0
}

// Run as a CLI only, never when a test or another script imports the parser.
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) process.exitCode = main(process.argv.slice(2))
