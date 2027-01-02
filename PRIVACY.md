# Privacy: what WAR stores and sends, and why

WAR stores data to improve your own runs, and WAR posts nothing to its author without your yes. One log,
which is off by default, helps to improve WAR itself, and it stays on your computer.

WAR has no web service, no account and no analytics. Its hooks and its lesson search are local programs, and
they send nothing.
Claude Code sends your work to the model, as in each session without WAR. WAR uses GitHub through your own
`git` and `gh` login.

## What WAR stores

"Nothing deletes it" means that the file stays until you delete it. Paths with `.claude/` start at the root
of your project, unless the row says something else. Your configuration folder of Claude Code is
`~/.claude`, or the folder that `CLAUDE_CONFIG_DIR` names.

### Lessons

The memory folder is `~/.claude/projects/<project>/memory/`.

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| Lessons: one Markdown file for each fact that a run learned. A file can carry a stamp that says it was published or came from the starter set | The memory folder, and its `archive/` folder for lessons that are not loaded at the start | The next run gets the lessons that fit its work | Nothing deletes it. `/lessons-learned` moves old lessons to the archive | Delete the files, or the memory folder |
| `MEMORY.md`: an index with one line for each lesson | The memory folder | Claude Code loads it at the start of a session, so Claude knows which lessons exist | `/war` and `/lessons-learned` replace it. Nothing deletes it | Delete the file |
| `war-memory-queries.jsonl`: the words of each lesson search, the names and scores of the lessons found, the time, the seat, and an agent id or a session id. A second kind of row says which agent used which lesson | The memory folder | `/lessons-learned` uses the searches and the uses to choose which lessons to keep loaded. The id makes sure that one agent counts once. A third kind of row holds only the seat, the time and the id of a caller, so a person can see which callers also used a lesson | It grows with each search. Nothing deletes it | Delete the file. WAR then starts a new one |
| Copies of the memory folder: `lessons-learned.bak.<time>.tgz`, `<memory>.staging` and `<memory>.prev.<time>` | Beside the memory folder | `/lessons-learned` works on the staging copy. The two others let you go back | The staging copy becomes the new memory folder. Nothing deletes the backup and the previous folder | Delete them when you are content with the result |
| `memory-premigrate.tgz`: a copy of the memory folder | The folder where you ran the command | The migration guide tells you to make a copy before lessons move into your repository | Nothing deletes it | Delete the file |

### Counts of reply style

These files are in the folder where Claude Code installs WAR:
`<configuration folder>/plugins/cache/<marketplace>/work-audit-refine/<version>/hooks/reply-standard/`.
Each version of WAR has its own folder, and all your projects share it.

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| `meter.log`: one row about the last reply of Claude in the main conversation. It holds word counts, sentence lengths and counts of style faults. It holds no text of the reply. An imported script also writes a session id, and WAR removes it at once | The install folder of WAR, and for a moment `meter.log.<number>` beside it | The row tells Claude which style rules its last reply broke | After each reply, WAR keeps only the last row. That row stays until the next reply replaces it. After an update, Claude Code can remove the folder of the old version later | Delete the file. To stop it, set `hooks.replyStandard` to `false`. The last row then stays until you delete the file |
| `subagent-meter.log`: the same counts for each reply of a WAR agent, with the agent id, the agent type and the session id. It holds no text of the reply | The install folder of WAR | After plans complete, a person can look at the scores of the seats in many plans together, to improve WAR. WAR never sends it | WAR writes it only if you set `hooks.seatMeter` to `true`. Then it grows with each reply of an agent. WAR never deletes it. After an update, Claude Code can remove the folder of the old version later | Delete the file. To stop it, remove `hooks.seatMeter` |
| `card.log`: the time, the form of the style card and the first 80 characters of your prompt | The install folder of WAR | WAR does not need it. An imported script still writes it, so WAR deletes it | This version deletes it at once, after each prompt | Older versions kept it in their own folders. See below |

Older versions of WAR kept `card.log`, and WAR does not delete the folders of older versions. Claude Code can
remove them some time after an update. Until then, a `meter.log` in those folders can still hold a row with a
session id for each old reply. This command deletes each `card.log` and `meter.log` that an older version
left. It also deletes the one row of the version that you use now, and the next reply of Claude writes a new
one:

```bash
find "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/cache" -path '*/work-audit-refine/*/hooks/reply-standard/*' \( -name card.log -o -name meter.log \) -delete
```

### Settings and run files

Git ignores the files under `.claude/` after the first run of `/war`, `/red-team` or `/zero-in`, because that
run adds `.claude/` to the local exclude list of your repository. Before that, for example after only
`/war-room`, Git can show them as new files, so do not commit them.

If you start `/war` in a linked worktree, its `runs`, `teams` and `worktrees` folders are in the `.claude/`
folder of that worktree. The run folder and the brief file of `/zero-in`, and the state of audits, evidence,
campaigns and surveys, are always in your main checkout.

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| Your settings for WAR | `.claude/war/config.json`, and for a moment `.claude/war/config.json.tmp` | `/war-room` saves your choices, and each run reads them | Nothing deletes it | Delete the file. WAR then uses its defaults |
| The record of a run: times, counts of agents and tokens, the result of each task, and the path of the Claude Code session logs | `.claude/war/runs/<run>.json` | `/war-review` makes its report from it | Nothing deletes it | Delete the file |
| The staged script of each phase, its arguments and their digests, and the lesson searches of the phase, for example `queries-p<number>.jsonl`. The arguments hold plan text, issue text and lessons | `.claude/war/runs/<run>/`. Claude can also put the search file in a temporary folder | Claude Code runs the staged script. The digests show if someone changed it. A restart reads the arguments. The searches find the lessons for each agent | Nothing deletes it | Delete the folder when the run is complete |
| The report of `/war-review`, with names from your project | `.claude/war/runs/<run>-review.md` | You can read the report again and compare runs | `/war-review` always saves it. Nothing deletes it | Delete the file |
| `status.json`: the questions of a running phase, your answers, your notes in your own words, and the report at the end | The run folder in `.claude/war/runs/` | You can see and answer a question while the phase runs | Nothing deletes it | Delete it with the run folder |
| `<launch>.notes` and `<launch>.key`: your notes for a running phase, and the random key that signs them. A `lock` file is there for a moment | The run folder in `.claude/war/runs/` | The phase reads the notes. The key shows that a note is yours | Nothing deletes them, except for the `lock` file | Delete them with the run folder, after the phase |
| The run folder of `/zero-in` with its own `status.json`, and a brief with your request word for word | `.claude/war/runs/zero-in-<time>-<number>/`, and `.claude/war/runs/zero-in-<time>-<number>.txt` for a start in the background | The status shows the progress. The background session reads the brief | Nothing deletes it | Delete the folder and the text file |
| State of the audit guard: commit ids, hashes and file paths of your worktrees, one folder for each auditor | `.claude/war/audit-fingerprints/<agent>/` | It proves that no worktree changed while an auditor read it | Nothing deletes it by itself | Delete the folder when no run is active, or run `hooks/audit-tree-fingerprint.sh --prune --stale` from the install folder of WAR. That command deletes state older than 24 hours |
| A record that a worktree changed during an audit, with the paths and the cause | `.claude/war/audit-tamper/<agent>.json` | You and Claude need it to find what changed before the run goes on | Nothing deletes it | Delete the file when the cause is clear |
| A mark that Claude Code gave no agent id to the audit guard | `.claude/war/audit-no-agent-id` | The guard then knows that it cannot trust its own state | Nothing deletes it | Delete the file |
| Evidence about a program that you asked WAR to analyze with REA | `.claude/war/evidence/<plan>/` | Plans and auditors cite it | Nothing deletes it | Delete the folder when the plan is complete |
| The registration of REA: an entry for its MCP server with the paths of your analysis tools, and the lines with these paths that you add to your shell start file | The settings of your agent client, and for example `~/.zshenv` | Claude and the auditors can then start REA. It is there only if you choose the REA setup in `/war-room` | Nothing deletes it | Remove the `rea` MCP server from your client, and remove the lines from the shell file |
| Your own writing style for the Markdown check | `.claude/war/vale/` | The Markdown hook reads it, if you choose the `custom` style | Nothing deletes it | Delete the folder, and remove `hooks.valeStyle` |
| The run ledger: tasks, branches, issue numbers, decisions, and the list of branches that the run owns | `.claude/teams/<run>/` with `ledger.json`, `ledger.md` and `owned-refs` | A stopped run can start again, and WAR deletes only its own branches | Nothing deletes it | Delete the folder when the run is complete |
| The campaign: its queue, its state, and plans that wait in its inbox | `.claude/campaigns/<campaign>/` with `ledger.json`, `CAMPAIGN-STATE.md` and `inbox/` | The campaign goes on after a break. A hook shows the state to Claude after a restart | A sweep deletes the inbox files that it took. Nothing deletes the rest | Delete the folder when the campaign is complete |
| The script of a `/red-team` run | `.claude/red-team/<run>.js` | Claude Code runs this copy | Nothing deletes it | Delete the file |
| The list of `/survey-corps`: issue numbers, and the spec of each issue | `.claude/aot/<date>-survey.json` | `/war-machine` and `/aftermath` connect an issue to its plan | Nothing deletes it | Delete the file |

### Worktrees and Git

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| The worktrees of a run: copies of your repository | `.claude/war/worktrees/<run>/`, or the folder that you set | Each task works in its own copy, so your checkout stays clean | WAR removes the worktrees of a phase after it lands. `/aftermath` removes those of other landed runs. Nothing deletes the worktrees of a stopped run | `git worktree remove <path>` |
| A `.war-task` file with the task and its branch | The root of each worktree | The write guard allows a worker to write only below it | It goes when the worktree goes | Remove the worktree |
| Logs of your tests and checks with their output: `gate.log`, `gate-<task>.log`, `done-when-<task>.log`, `endstate-<phase>-<number>.log`, and the command files beside them | The `.war/` folder of a worktree | Auditors read the real test output | It goes when the worktree goes | Remove the worktree |
| Work files: `provision_tree`, `commit-msg.txt`, and `preprovision-<task>.patch` with work that a stopped agent did not commit | The `.war/` folder of a worktree | WAR skips an install that is done, writes the commit message, and keeps the work of a stopped agent | It goes when the worktree goes | Remove the worktree |
| Flame graph files: function names, file paths and times of your program, as `stacks.folded`, `ranked.txt`, a file for a viewer and raw profiles | `.war/profile/` in a worktree | An auditor can see where the program is slow | It goes when the worktree goes | Remove the worktree |
| The lines `.claude/`, `.war-task` and `.war/` | `info/exclude` in the Git folder of your repository | Git then ignores the files of WAR, and you do not commit them by mistake | Nothing deletes them | Remove the lines |
| Plan commits that came from your notes | The local ref `refs/war/notes/<run>/<phase>` | A change of the plan is not lost if the phase stops | Claude deletes the ref after the commits are in your branch, or after you decide about them | `git update-ref -d <ref>` |
| Branches of a run | Your local Git repository | Each task and each phase has its own branch | WAR deletes them after they land. `/aftermath` deletes what is left. Nothing deletes the branches of a stopped run | `git branch -D <branch>` |
| The seconds that each test file took | `war-gate-times.json` in the Git folder | The gate script of WAR starts the slow tests first. It writes the file where you run that script | Each run of the script replaces it. Nothing deletes it | Delete the file |

### Files that you commit

A file in Git also stays in the Git history after you delete it.

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| Plans with your decisions, often in your own words, and lists of evidence with digests | `docs/plans/` and `docs/plans/evidence/` | `/war` runs the plan, and people can read why you decided something | Nothing deletes it | Delete the file in a commit |
| Reports of `/red-team`, roadmaps and design specs | `docs/red-team/`, `docs/roadmaps/` and `docs/specs/` | They show what was proved about a plan, the order of plans, and the input of a plan | Nothing deletes it | Delete the file in a commit |
| Decision records: a change of the plan during a run, or a choice that is hard to reverse, with its reason | `docs/adr/` | People can read why the project works as it does | Nothing deletes it | Delete the file in a commit |
| Lessons about the project, and one line in `CLAUDE.md` that points to them | `docs/learnings/` | Your team gets the same lessons | WAR commits them only if you set `memory.commitLearnings` or choose the folder in `/lessons-learned`. Nothing deletes them by itself | Delete the files in a commit, or use the `evict` mode of `/lessons-learned` |
| A list of landed branches that `/aftermath` leaves alone, with your reason | `docs/aftermath/known-stranded.tsv` | `/aftermath` then does not ask about them again | You write it. Nothing deletes it | Delete the row in a commit |
| Commit trailers: `WAR-Task`, `Ace-Charge`, `Ace-Subset`, `Late-Fix`, `Budget-Raise` and `Operator-Note` | The commit messages of a run | A restart finds from them which task a commit belongs to, and why it was made | They are part of the Git history. Nothing deletes them | Rewrite the history |

### Temporary files

| What | Where | Why | How long, and who deletes it | How to delete it |
|---|---|---|---|---|
| Test logs of the gate script | `war-gate-<random>/` in the temporary folder of your system | You can read the output of a failed test | The script deletes the work folders of the tests. It keeps the logs, and your system clears them | Delete the folder |
| Work files of scripts: command output, lists of paths, and lessons while WAR checks or packs them | `TMPDIR`, the temporary folder of your system, or `/tmp` | A script needs them while it runs | The script deletes them at its end. After a crash, your system clears them | Delete the files |
| Copies of your repository for the trials of `/war-strategy` and the probes of `/red-team`, and drafts of issues | The temporary folder of your system, or the scratch folder of Claude Code | A claim is tested in a copy, so your checkout stays clean. A draft is checked for private data before it is posted | The skill deletes each copy after its test. After a crash, your system clears it | Delete the folder |

## What WAR reads from Claude Code

Claude Code keeps its own session logs in `~/.claude/projects/`. WAR reads some of them on this computer and
changes none of them.

- The watcher of a running phase reads `journal.jsonl` in the workflow folder of Claude Code. It copies the
  text of a question to `status.json`.
- `/war-review` reads the session logs of the run: `journal.jsonl` and the log of each agent. With
  `--scavenge` it also reads logs of older runs. It copies only totals and the evidence of problems to its
  report.

## What leaves your computer

On a public repository, everybody can read what WAR sends there, with your GitHub name.

### To your own repository and services

| What | Where it goes | When, and who can read it |
|---|---|---|
| Issues | Your repository on GitHub | `/war` makes one issue for each phase and task, and issues for findings that it does not fix. They hold plan text and findings. Public if the repository is public |
| Comments | Issues in your repository | `/war` and `/aftermath` say which commit or pull request closes an issue, or add evidence to it. Public if the repository is public |
| Labels | Your repository on GitHub | `/war` and `/survey-corps` make labels and put them on issues, to show the state. Public if the repository is public |
| Closed issues | Your repository on GitHub | `/war` closes an issue when its work landed. `/aftermath` closes one when it has evidence. Public if the repository is public |
| Branches and commits | The Git remote of your repository | `/war`, `/war-campaign`, `/zero-in` and `/lessons-learned` push their branches. Public if the repository is public |
| Deleted remote branches | The Git remote of your repository | `/war` and `/aftermath` delete branches of WAR that landed or that nobody uses. The repository can show who did it |
| Pull requests | Your repository on GitHub | One for each plan, and one for each `/zero-in` run. `/lessons-learned` can open one for lessons. Public if the repository is public |
| Pull requests to a submodule | The own remote of the submodule, which can belong to someone else | Only if a task of your plan changes the submodule. WAR pushes a branch and opens a pull request, or pushes to its branch. Public if that repository is public |
| Lessons in `memory-mined` issues | Your repository on GitHub | `/survey-corps` makes an issue from a lesson that needs work. It quotes a part of the lesson, after a check for private data. Public if the repository is public |
| Committed lessons | The Git remote of your repository | Only if you set `memory.commitLearnings` or choose `docs/learnings/` in `/lessons-learned`. A check for private data comes first. Public if the repository is public |
| Push notifications | Your own devices, through Claude Code | When a phase of an unattended run ends, when a run stops, or when a running phase has a question. Only you can read them |
| Reads from GitHub and Git | GitHub and your Git remotes | WAR reads issues, pull requests and branches with your login. GitHub sees these requests |
| Package installs | The package registries of your project, for example npm or PyPI | A run installs the packages of your project in each worktree. The registry sees the package names and your network address |
| REA setup | The npm registry | Only if you choose the REA setup in `/war-room`. It asks for the package `rea-agents`. The registry sees the request and your network address |

### To the repository of the author

WAR makes each of these three posts only after your yes, and it shows you the text first. Each post is public
and shows your GitHub name. The repository is `Ljferrer/WorkAuditRefine`.

| What | Where it goes | When, and who can read it |
|---|---|---|
| Usage comment | Issue #2436 of the author's repository | Off by default. If you set `interview.postUsageComment`, `/war-strategy` asks after it wrote a plan and posts only after your yes. The comment holds the date, counts of trials and checks, tokens, minutes and the result of `/red-team`. It is public and shows your GitHub name |
| `/war-review` issue | A new issue in the author's repository | Only if the review found problems, and only after your yes. It is public and shows your GitHub name. The next section says what it holds |
| Seed-candidate issue | A new issue in the author's repository, with the label `seed-candidate`. WAR makes the label if it is not there | When a `/lessons-learned` pass finds a lesson that can help other projects, and only after your yes. The issue holds the **full lesson**, after a check for private data. It is public and shows your GitHub name |
| Search for a seed candidate | The issue search of GitHub | Before that yes, WAR searches the author's repository for `Seed-candidate: <slug>`, so that it does not offer a lesson twice. GitHub sees the name of the lesson and your login. The search posts nothing |

### What the `/war-review` issue holds

`/war-review` reads the session logs of Claude Code for the run on this computer. It copies only totals and
the evidence of problems from them.

- **The issue holds:** the list of problems, random run ids, status words, counts, the operating system, the
  version of WAR and the names of WAR's own files.
- **The issue leaves out:** the path of the plan, the names of your plan, project, branches and files, quoted
  text, free-text reasons, issue numbers, commit ids and absolute paths.
- If you review a run in WAR's own repository, the names stay in the issue.
- The report on your computer keeps all names.

## Turn things off

- **Style card and `meter.log`:** set `hooks.replyStandard` to `false` in `.claude/war/config.json`.
- **Markdown check:** set `hooks.valeMarkdown` to `false`.
- **All hooks:** disable the plugin in Claude Code.

Questions and problems: [the issues of WAR](https://github.com/Ljferrer/WorkAuditRefine/issues). An issue
there is public, so leave out private data. The [README](README.md#what-the-hooks-do) says what each hook
does. [ADR 0065](docs/adr/0065-no-stored-data-without-a-reason.md) holds the rule behind this page.
