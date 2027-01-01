# The flame graph of a task

Read this file when your prompt has a `FLAME GRAPH` line (the worker) or a `PROFILE PATH` line (the
performance auditor). Plan `2026-12-30-steer-a-running-phase`, D9, D22 and D23.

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

## When there is no graph to read

A `performance` seat that joins later gets no path. This is so for a seat that joins by widening and for
the seats of a late fix or of the phase-close sweep. Such a seat reviews as it did before flame graphs.
