#!/usr/bin/env node
// The directory build: the slim copy of WAR for Anthropic's plugin directory.
//
//   directory-build.mjs build <out>             write the runtime files of HEAD to <out> (absent or empty)
//   directory-build.mjs publish <out> <remote>  validate <out>, then append it to the `directory` branch
//
// Run both from the same checkout. It lives in .github/, so it is not in the build itself.
// Exit 0: done, or nothing to publish. Exit 1: refused, and nothing was pushed.
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve } from 'node:path'

const MANIFEST = '.claude-plugin/plugin.json'
const MAX_FILES = 512 // over this, the directory needs a person to check the plugin
const BRANCH = 'directory'
// An absent entry is no error: PRIVACY.md can come later than this script.
const INCLUDE = /^(?:\.claude-plugin\/(?:plugin\.json|icon\.png)$|(?:hooks|skills|agents|docs\/adr|docs\/seed)\/|(?:README|PRIVACY|GLOSSARY)\.md$|LICENSE$)/
const EXCLUDE = /\.test\.mjs$|\.test\.sh$|\.test-harness\.[^/]*$|(?:^|\/)fixtures\//
const ROOT_VAR = '${CLAUDE_PLUGIN_ROOT}/'

class Refusal extends Error {}
const refuse = message => { throw new Refusal(message) }
const git = (args, options = {}) => execFileSync('git', args, { maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'inherit'], ...options })
const gitText = (args, options) => git(args, options).toString().trim()

// Call link(target) for each link target outside code, and put its answer in place of the target.
// The first alternative takes each code span whole, so a link inside one is never seen.
const CODE_OR_LINK = /(?<![`\\])(`+)(?!`)[^]*?(?<!`)\1(?!`)|(\]\(|^ {0,3}\[(?!\^)[^\]\n]+\]:[ \t]+|\b(?:href|src)=")([^)\s"#]+)/gm
function mapLinks(text, link) {
  const out = []
  let prose = [], fence = null
  // A code span never crosses a blank line, so each paragraph is read alone.
  const flush = () => {
    if (!prose.length) return
    out.push(prose.join('\n').split(/(\n[ \t]*\n)/).map(part =>
      part.replace(CODE_OR_LINK, (all, ticks, before, target) => (ticks ? all : before + link(target)))).join(''))
    prose = []
  }
  for (const line of text.split('\n')) {
    const mark = line.match(/^[\s>]*(`{3,}(?!.*`)|~{3,})(.*)$/)
    if (fence) {
      out.push(line)
      if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = null
    } else if (mark) {
      flush()
      out.push(line)
      fence = mark[1]
    } else prose.push(line)
  }
  flush()
  return out.join('\n')
}

// Every file name plus every folder above it, so a link to a folder resolves too.
function withFolders(files) {
  const all = new Set(['.'])
  for (const file of files) for (let p = file; p !== '.'; p = posix.dirname(p)) all.add(p)
  return all
}

function build(out) {
  if (existsSync(out) && readdirSync(out).length) refuse(`${out} is not empty`)
  const cwd = gitText(['rev-parse', '--show-toplevel'])
  const commit = gitText(['rev-parse', 'HEAD'], { cwd })
  const tree = git(['ls-tree', '-r', '-z', commit], { cwd }).toString().split('\0').filter(Boolean).map(row => {
    const [, mode, id, path] = row.match(/^(\d+) \w+ (\w+)\t([^]*)$/)
    return { mode, id, path }
  })
  const kept = tree.filter(({ path }) => INCLUDE.test(path) && !EXCLUDE.test(path))
  if (!kept.some(({ path }) => path === MANIFEST)) refuse(`HEAD has no ${MANIFEST}`)
  if (kept.length > MAX_FILES) refuse(`the build has ${kept.length} files, and the limit is ${MAX_FILES}`)
  const odd = kept.filter(({ mode }) => mode !== '100644' && mode !== '100755')
  if (odd.length) refuse(`not a regular file: ${odd.map(({ path }) => path).join(', ')}`)

  // cat-file --batch answers "<id> blob <size>\n<bytes>\n" for each id, in order.
  const batch = git(['cat-file', '--batch'], { cwd, input: kept.map(({ id }) => id + '\n').join('') })
  let at = 0
  for (const file of kept) {
    const head = batch.indexOf('\n', at), size = Number(batch.toString('utf8', at, head).split(' ')[2])
    file.bytes = batch.subarray(head + 1, head + 1 + size)
    at = head + size + 2
  }

  const repository = JSON.parse(kept.find(({ path }) => path === MANIFEST).bytes).repository
  const files = new Set(tree.map(({ path }) => path))
  const inBuild = withFolders(kept.map(({ path }) => path)), inSource = withFolders(files)
  const missing = []
  let changed = 0
  for (const file of kept.filter(({ path }) => path.endsWith('.md'))) {
    const source = file.bytes.toString()
    const text = mapLinks(source, target => {
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(target) || /[…<]/.test(target)) return target
      const rooted = target.startsWith(ROOT_VAR)
      const path = (rooted ? posix.normalize(target.slice(ROOT_VAR.length)) : posix.join(posix.dirname(file.path), target)).replace(/\/$/, '')
      if (inBuild.has(path)) return target
      if (rooted || !inSource.has(path)) {
        missing.push(`${file.path} -> ${target}`)
        return target
      }
      changed++
      return `${repository}/${files.has(path) ? 'blob' : 'tree'}/${commit}/${encodeURI(path)}`
    })
    if (text !== source) file.bytes = Buffer.from(text)
  }
  if (missing.length) refuse(`link to a missing file:\n${missing.join('\n')}`)

  for (const { path, mode, bytes } of kept) {
    const to = join(out, path)
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, bytes)
    chmodSync(to, mode === '100755' ? 0o755 : 0o644)
  }
  console.log(`built ${kept.length} files from ${commit}, ${changed} links changed`)
}

function versionOf(manifest, where) {
  const { version } = JSON.parse(manifest)
  if (!/^\d+\.\d+\.\d+$/.test(version)) refuse(`${where} has no x.y.z version: ${version}`)
  return version
}
function isAbove(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  const i = x.findIndex((n, k) => n !== y[k])
  return i !== -1 && x[i] > y[i]
}

// All Git work runs in the current checkout, because actions/checkout keeps the push token there.
function publish(out, remote) {
  execFileSync('claude', ['plugin', 'validate', out, '--profile', 'directory', '--strict'], { stdio: 'inherit' })
  const version = versionOf(readFileSync(join(out, MANIFEST)), out)
  const ref = `refs/heads/${BRANCH}`
  const tip = gitText(['ls-remote', '--', remote, ref]).split('\t')[0]
  if (tip) {
    git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--', remote, ref])
    const published = versionOf(git(['show', `${tip}:${MANIFEST}`]), `the tip of ${BRANCH}`)
    if (!isAbove(version, published)) {
      console.log(`nothing to publish: ${BRANCH} has ${published}, and this build is ${version}`)
      return
    }
  }
  const scratch = mkdtempSync(join(tmpdir(), 'directory-build-'))
  try {
    const bot = { NAME: 'github-actions[bot]', EMAIL: '41898282+github-actions[bot]@users.noreply.github.com' }
    const env = {
      ...process.env,
      GIT_DIR: gitText(['rev-parse', '--absolute-git-dir']), GIT_WORK_TREE: out, GIT_INDEX_FILE: join(scratch, 'index'),
      GIT_AUTHOR_NAME: bot.NAME, GIT_AUTHOR_EMAIL: bot.EMAIL, GIT_COMMITTER_NAME: bot.NAME, GIT_COMMITTER_EMAIL: bot.EMAIL,
    }
    // --force: an ignore rule must not drop a file that the check has seen.
    git(['-c', 'core.autocrlf=false', '-c', 'core.fileMode=true', 'add', '--all', '--force', '.'], { cwd: out, env })
    const tree = gitText(['write-tree'], { cwd: out, env })
    const message = `WAR ${version}\n\nBuilt from ${gitText(['rev-parse', 'HEAD'])}.\n`
    const commit = gitText(['commit-tree', tree, ...(tip ? ['-p', tip] : []), '-m', message], { cwd: out, env })
    // A plain push: if the branch moved since ls-remote, Git refuses it.
    git(['push', '--quiet', '--', remote, `${commit}:${ref}`])
    console.log(`published ${version} as ${commit}`)
  } finally { rmSync(scratch, { recursive: true, force: true }) }
}

const [command, out, remote, ...extra] = process.argv.slice(2)
try {
  if (command === 'build' && out && !remote) build(resolve(out))
  else if (command === 'publish' && out && remote && !extra.length) publish(resolve(out), remote)
  else refuse('usage: directory-build.mjs build <out> | publish <out> <remote>')
} catch (error) {
  console.error(`directory-build: ${error instanceof Refusal || error.status ? error.message : error.stack}`)
  process.exitCode = 1
}
