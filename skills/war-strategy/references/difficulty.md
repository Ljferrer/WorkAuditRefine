# Task difficulty

Each task of a new plan carries a difficulty from 1 (easy) to 5 (hard), rated before the run. After
the run, `/war-review` compares it with the outcome. So the rating must come from facts, not from taste.

## The line

`- Difficulty: <1-5> — <reason>` is a separate bullet of the task, beside `deps` and `target repo`.
Write it on every task or on none.

## The facts

`skills/war-strategy/assets/plan-difficulty.mjs` computes the score of each task from five facts:

- the number of files in `Files:`
- how many of those files exist already
- the number of `deps`
- the number of tasks that depend on it
- `requiresTest`

The weights live in the function `scoreFacts` of that script. Its `FORMULA` number goes up with each
change of the weights, so that no later comparison mixes two formulas.

## Rate a plan

1. Put the draft in a scratch file, not yet in `docs/plans/`. An existing plan is rated in place.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/skills/war-strategy/assets/plan-difficulty.mjs" <draft>` from the
   repository of the plan. It prints the score of each task, even when the draft has no rating.
3. Write each score as the task's Difficulty line. You can move a score by one step if the facts miss
   something, such as a hard protocol or a pure text move. Then the reason must say what they miss.
4. Run the script again. The plan is rated when it exits 0 and prints a number as the mean.

| Exit | Meaning |
|---|---|
| 0 | Each rating holds. With `mean n/a`, the plan has no rating at all. |
| 1 | A `REFUSED` line names each task to correct: more than one step from the facts, a move with no reason, a missing line, or a line that does not parse. It also names a task that appears twice or has no phase, a `Files:` line with no readable file, and a rating under a phase that belongs to no task. |
| 2 | Wrong usage, or git cannot read the base or a target repo. Initialize the submodule, or correct the value. |

`--base <commit>` sets the commit at which the script looks for existing files. The default is `HEAD`.
`--repo <path>` names the repository. The default is the current folder. For a submodule task, the
script looks in that submodule, at the commit that the base pins. A path with a wildcard counts as one
new file.

The plan has two scores: the mean and the total of its ratings. The script prints both.

## When to rate again

- If you change a task's files, `deps` or `requiresTest`, rate that task again. This includes
  `/red-team`. A new task or a changed `deps` also changes the facts of the tasks that it names.
- A wrong rating is corrected, and it is never a `/red-team` blocker.
- `/war` never runs the script as a check.
- Never run the script on a landed plan. Its new files exist by then, so the facts are different.
- A plan with no Difficulty line is an old plan. It stays valid, and its difficulty is "n/a".
