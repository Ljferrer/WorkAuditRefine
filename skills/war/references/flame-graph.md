# The flame graph of a task

Read this file when your prompt has a `FLAME GRAPH` line (the worker), a `PROFILE PATH` line (the
performance auditor) or a `HOT SPOT` line (the fix worker). Plan `2026-12-30-steer-a-running-phase`, D9, D22 and D23.

A flame graph shows where one run of the code spends its time. WAR keeps it as text, because agents
read text. The worker makes it only when the roster of the task has a `performance` seat at the start of
the work. No other prompt asks for it or names it.

## The worker

1. Make your last commit first. The folder name is the full sha of that commit.
2. Choose one run that exercises the code path that your task changed. Use a realistic input. A test that
   only starts processes shows waiting time and no hot code.
3. If the prompt gives a command, run that command in the worktree. It comes from `run.profile`. It must
   write a V8 `.cpuprofile` file or a folded-stacks file.
4. If the prompt gives no command, use the profiler that the language already has. For Node it is
   `node --cpu-prof --cpu-prof-dir=.war/profile/raw <script>`. The worker never installs a profiler.
5. Run the `flame.mjs` command of the prompt on that file. The header of
   [flame.mjs](../assets/flame.mjs) gives the input forms, the output files and the exit codes.
6. If you can make no graph, write the reason in `notes` and return as usual. A missing graph never blocks
   the task.

The files stay under `<worktree>/.war/`. Git ignores that folder, so never add them to a commit. A fix
round makes no new graph.

## The performance auditor

1. Read `ranked.txt` at the path that the prompt gives. Use Read with the full path, because a search
   skips ignored files. If the path holds `<audit_sha>`, put your `audit_sha` there.
2. The first line names the profiled commit. After a fix round that commit is older than your
   `audit_sha`. Compare the code of both commits before you use a row.
3. Each row has the share of the time, the milliseconds, the time in the frame itself and the place. The
   rows `(idle)` and `(child process)` are waiting time.
4. The last line is the coverage line. It names the changed files that the run reached. Documents and tests
   that it did not reach are no gap.
5. If the file is absent, or the run missed the changed code, set `profileGap` to one sentence that says
   so. Then review as you do with no graph. A gap is no finding and never lowers your verdict. The engine
   logs it once for each task.
6. The graph is a claim of the worker about one run. Check a slow place in the code at `audit_sha` before
   you raise a finding on it.

## Hot spots

A hot spot is a slow place that the graph shows and that a concrete fix makes faster (D7, D8, D19, D20). It
is a finding with a `hotspot` field: `{ frame, share, ms, gain }`.

- `frame` is the name and the place of the row in `ranked.txt`, copied as it is. The engine knows a repeated
  hot spot by its `frame`, so do not reword it.
- `share` and `gain` are percentages of the measured time. `gain` is what your `suggested_fix` saves. It is
  never more than `share`. Without a fix there is no finding.
- Use `absorb` for a rewrite with the same output. Use `ask`, at each severity, if the fix adds a cache, new
  state or a new order. Such a question is for the operator and blocks nothing. In an unattended run the
  engine drops the question and routes the hot spot by its severity.
- The engine sets the severity from `gain` and ignores yours. From `HOTSPOT_MAJOR_GAIN` (25 %) it is a
  Major. From `HOTSPOT_MINOR_GAIN` (10 %) it is a Minor. Less is no finding.
- Raise it in the first audit round of the task. The engine takes no new one later. In a later round raise
  it again with the same `frame` if it is still there.
- A Major hot spot gets a fix for at most `HOTSPOT_FIX_ROUNDS` (2) fix rounds. Then the engine files it as a
  follow-up with the reason `demote:hotspot-limit`, and the task merges. The same happens when the fix
  worker returns blocked or the round limit of the task is spent. No hot spot holds a phase, so never
  escalate on one.
- A slowdown that the task adds is no hot spot. Raise it as a normal finding with no `hotspot` field. It can
  be a Major and hold the task.

The constants are in [workflow-template.js](../assets/workflow-template.js). This file alone repeats their
numbers, and a test compares them.

## The fix worker of a hot spot

1. Measure the time before the change and after it, before you commit. Interleave the runs of the old and
   the new code, so that a busy machine slows both.
2. The spread is the difference between the slowest and the fastest run of the same code.
3. If the gain is larger than the spread, make one commit for this hot spot alone. Put the time before, the
   time after and the spread in the commit body.
4. Else drop only that change. Keep the other fixes of your round.
5. Return one row for each hot spot in `gains`: `{ frame, before_ms, after_ms, spread_ms }`, also when you
   dropped the change.

Without a gain the engine records a note, and the hot spot gets no second round. A gain changes running code,
so the full panel judges the commit and not the performance auditor alone. The terminal pass has one seat, so
it files a hot spot and never fixes one.

## When there is no graph to read

A `performance` seat that joins later gets no path. This is so for a seat that joins by widening and for
the seats of a late fix or of the phase-close sweep. Such a seat reviews as it did before flame graphs.
