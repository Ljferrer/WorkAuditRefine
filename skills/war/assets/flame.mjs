#!/usr/bin/env node
// flame.mjs: turn one profile into folded stacks and a ranked list of the widest bars.
//
//   node flame.mjs <profile> --base <ref> --out <dir> [--commit <ref>] [--root <dir>] [--top <n>]
//
// <profile> is a V8 `.cpuprofile`, or folded stacks with one `a;b;c <ms>` line per stack.
// A folded frame with a source position has the form `name (path:line)`. A relative path counts as
// a repository path only when the file exists under the root, so give a profiler its full-path option.
// The script writes <dir>/stacks.folded and <dir>/ranked.txt, and prints the ranked list.
// It also writes <dir>/stacks.microseconds.folded and names it on stderr. That copy is for a viewer such
// as speedscope, which skips a line whose weight is no whole number. Do not give the copy to this
// script, because this script reads each weight as milliseconds.
// Exit codes: 0 done, 2 unusable input or a git error.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const IDLE = '(idle)'
const CHILD = '(child process)'
const OUTSIDE = '(outside the repository)'
const NOTES = {
  [IDLE]: '[waiting, also on asynchronous child processes]',
  [CHILD]: '[blocked in a synchronous child process]',
  [OUTSIDE]: '[no repository frame on the stack]',
}
// Node blocks in spawnSync for every synchronous child, and Python waits inside subprocess.py.
const CHILD_FRAME = /^spawnSync \(node:|[(/\\]subprocess\.py(?::\d+)?\)$/

// Each reader returns [frames, ms] pairs, outermost frame first.
function readCpuProfile(text) {
  const { nodes, samples, timeDeltas, startTime, endTime } = JSON.parse(text)
  if (!Array.isArray(nodes) || !Array.isArray(samples) || samples.length !== timeDeltas?.length) {
    throw new Error('the .cpuprofile has no matching nodes, samples and timeDeltas')
  }
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const parent = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])))
  // A delta can be negative, so put the samples in time order first.
  let at = startTime
  const timed = samples.map((id, i) => ({ id, at: (at += timeDeltas[i]) })).sort((a, b) => a.at - b.at)
  const micros = new Map()
  timed.forEach(({ id, at: from }, i) => {
    const until = timed[i + 1]?.at ?? Math.max(from, endTime)
    micros.set(id, (micros.get(id) ?? 0) + until - from)
  })
  return [...micros].map(([leaf, us]) => {
    const frames = []
    for (let id = leaf; id !== undefined; id = parent.get(id)) {
      if (!byId.has(id)) throw new Error(`the .cpuprofile has a sample of the unknown node ${id}`)
      frames.unshift(frameText(byId.get(id).callFrame))
    }
    if (frames.length > 1 && frames[0] === '(root)') frames.shift()
    return [frames, us / 1000]
  })
}

function frameText({ functionName, url, lineNumber }) {
  // `;` separates frames and ` (` starts the position.
  const name = (functionName || '(anonymous)').replaceAll(' (', '(')
  const source = url.startsWith('file:') ? fileURLToPath(url) : url
  // Code from `new Function` has a line but no file. A native function has neither.
  const where = source || (lineNumber >= 0 ? '[eval]' : '')
  return (where ? `${name} (${where}:${lineNumber + 1})` : name).replace(/[;\r\n]/g, ',')
}

function readFolded(text) {
  return text.split(/\r?\n/).flatMap((line, i) => {
    if (!line.trim()) return []
    const m = line.match(/^(.*\S)\s+(\d+(?:\.\d+)?)\s*$/)
    if (!m) throw new Error(`line ${i + 1} is not a folded stack: a;b;c <ms>`)
    return [[m[1].split(';'), Number(m[2])]]
  })
}

// Split a frame into its name and position, and make a path under the root relative to it.
function locate(frame, root) {
  const m = frame.match(/^(.*?) \((.*?)(:\d+)?(?::\d+)?\)$/)
  if (!m || !/[/\\.:[]/.test(m[2] + (m[3] ?? ''))) return { text: frame, name: frame, where: '[no path]' }
  const [, name, source, line = ''] = m
  if (source.startsWith('[')) return { text: frame, name, where: source + line }
  const file = repoPath(source, root)
  return file ? { text: `${name} (${file}${line})`, name, where: file + line, file } : { text: frame, outside: true }
}

function repoPath(source, root) {
  const full = path.resolve(root, source)
  const exists = fs.existsSync(full)
  if (!path.isAbsolute(source) && !exists) return null
  for (const p of exists ? [full, fs.realpathSync(full)] : [full]) {
    const rel = path.relative(root, p)
    if (rel && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)) return rel.split(path.sep).join('/')
  }
  return null
}

function rank(stacks) {
  const rows = new Map()
  const add = (key, name, where, ms, self) => {
    const row = rows.get(key) ?? { name, where, ms: 0, self: 0 }
    row.ms += ms
    row.self += self
    rows.set(key, row)
  }
  add(IDLE, IDLE, NOTES[IDLE], 0, 0)
  add(CHILD, CHILD, NOTES[CHILD], 0, 0)
  for (const [frames, ms] of stacks) {
    const leaf = frames.at(-1)
    const seen = new Set()
    // A native frame has no position. It gets no row when another frame of its stack has one.
    const placed = frames.some((f) => f.file || f.outside)
    for (const f of frames) {
      if (f.outside || seen.has(f.text)) continue // A recursive function counts once per stack.
      if (placed && f.where === '[no path]' && !f.text.startsWith('(')) continue
      seen.add(f.text)
      add(f.text, f.name, NOTES[f.text] ?? f.where, ms, f.text === leaf.text ? ms : 0)
    }
    // A repository file can also have the name subprocess.py.
    if (frames.some((f) => !f.file && CHILD_FRAME.test(f.text))) add(CHILD, CHILD, NOTES[CHILD], ms, ms)
    else if (frames.some((f) => f.outside) && !frames.some((f) => f.file)) add(OUTSIDE, OUTSIDE, NOTES[OUTSIDE], ms, ms)
  }
  return [...rows.values()].sort((a, b) => b.ms - a.ms || (a.name < b.name ? -1 : 1))
}

function rankedList({ stacks, commit, changed, top }) {
  const total = stacks.reduce((sum, [, ms]) => sum + ms, 0)
  if (!(total > 0)) throw new Error(stacks.length ? 'the profile holds no time' : 'the profile holds no stacks')
  const rows = rank(stacks).flatMap(({ name, where, ms, self }, i) => {
    if (i >= top && name !== IDLE && name !== CHILD) return []
    const share = ((100 * ms) / total).toFixed(1).padStart(5)
    return [`${String(i + 1).padStart(3)}. ${share} %  ${ms.toFixed(1).padStart(9)} ms  self ${self.toFixed(1).padStart(9)} ms  ${name}  ${where}`]
  })
  const files = new Set(stacks.flatMap(([frames]) => frames.map((f) => f.file)))
  const reached = changed.filter((f) => files.has(f))
  const missed = changed.filter((f) => !files.has(f))
  const coverage = `Coverage: the run reached ${reached.length} of ${changed.length} changed files${reached.length ? `: ${reached.join(', ')}` : ''}.${missed.length ? ` Not reached: ${missed.join(', ')}` : ''}`
  return [`Profiled commit: ${commit}`, ...rows, coverage].join('\n') + '\n'
}

function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      base: { type: 'string' },
      out: { type: 'string' },
      commit: { type: 'string', default: 'HEAD' },
      root: { type: 'string', default: '.' },
      top: { type: 'string', default: '20' },
    },
  })
  if (positionals.length !== 1 || !v.base || !v.out || !/^[1-9]\d*$/.test(v.top)) {
    throw new Error('usage: flame.mjs <profile> --base <ref> --out <dir> [--commit <ref>] [--root <dir>] [--top <n>]')
  }
  const git = (...args) => execFileSync('git', ['-C', v.root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const root = fs.realpathSync(git('rev-parse', '--show-toplevel').replace(/\r?\n$/, ''))
  const resolve = (ref) => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim()
  const commit = resolve(v.commit)
  const changed = git('diff', '--name-only', '--no-renames', '--no-relative', '--diff-filter=d', '-z', `${resolve(v.base)}...${commit}`)
    .split('\0').filter(Boolean)

  const input = positionals[0]
  const text = fs.readFileSync(input, 'utf8')
  const located = new Map()
  const stacks = (input.endsWith('.cpuprofile') ? readCpuProfile : readFolded)(text).map(([frames, ms]) => [
    frames.map((f) => {
      if (!located.has(f)) located.set(f, locate(f, root))
      return located.get(f)
    }),
    ms,
  ])
  const list = rankedList({ stacks, commit, changed, top: Number(v.top) })
  fs.mkdirSync(v.out, { recursive: true })
  const fold = (weight) => stacks.map(([frames, ms]) => `${frames.map((f) => f.text).join(';')} ${weight(ms)}\n`).join('')
  const viewer = path.join(v.out, 'stacks.microseconds.folded')
  fs.writeFileSync(path.join(v.out, 'stacks.folded'), fold((ms) => ms.toFixed(3)))
  fs.writeFileSync(viewer, fold((ms) => Math.round(ms * 1000)))
  fs.writeFileSync(path.join(v.out, 'ranked.txt'), list)
  process.stdout.write(list)
  process.stderr.write(`flame: a viewer such as speedscope draws ${viewer}\n`)
}

try {
  main()
} catch (e) {
  process.stderr.write(`flame: ${e.message}\n`)
  process.exitCode = 2
}
