# Steering — the Lead's steps while a phase runs

The operator can answer a question and correct the work while a phase runs. The note script
[steer.mjs](../assets/steer.mjs) shows the questions and signs the operator's notes. The engine reads the
notes at fixed points and gives each one a receipt. The phase never waits for the operator. A note never
waives a finding, and it never tells an auditor what to conclude.

Plan `2026-12-30-steer-a-running-phase` sets these rules (PIN-10, PIN-11). The header of the script gives
the flags of each command. Its exports `LIMITS`, `EXIT` and `STATUS_FILE` hold the limits, the exit codes
and the name of the status file. [schemas.md](schemas.md) § `operatorNotes` says what each kind of note does.

Words used below:

- `<run>` is the run folder, `$RUN/.claude/war/runs/<runId>` ([setup.md](setup.md) § Run root).
- `<launch>` is the launch id that *init* returns. The notes file is `<run>/<launch>.notes`, and the key
  is in `<run>/<launch>.key`.
- `<working>` is the working branch of the run.

## Launch

Do these steps at every launch of a phase, a relaunch included.

1. Before you assemble the launch arguments, run *init*:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/steer.mjs" init --run "<run>" --phase <phase.id> --working <working> --checkout "<launch checkout>" --plan-file <plan path in the repository> --claimed <n,n,...>
   ```
   - Always give `--plan-file`. Without it the watcher shows questions on a stopped End state.
   - Add `--afk` when `run.afk` is true. Without it the watcher shows hot spot questions that the engine
     does not hold.
   - Always give `--claimed`. Its value is the numbers, in the intent of the plan, of the End states that
     this phase claims. If the phase claims none, give `none`.
2. Put `notesFile` and `noteKey` from its output into the launch arguments. Give both or neither. Never
   write the key into a report, an issue or a prompt.
3. On a relaunch, also set `endStateChanges` (§ Relaunch).
4. Dispatch the phase. Then start the watcher as a background command, with the transcript dir from the
   launch envelope ([run-manifest.md](run-manifest.md) § When):
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/steer.mjs" watch --run "<run>" --launch <launch> --transcript "<transcriptDir>"
   ```

The watcher ends each time it has something to say:

- It printed one or more questions: do § Question.
- It printed a `WARNING` that it cannot read the journal (`EXIT.unreadable`), or the envelope gave no
  transcript dir: warn the operator at once and continue. The phase runs on. Start no new watcher. The
  close report lists each question that was not shown.
- It says that the launch ended (`EXIT.finished`): start no new watcher.

If *init* fails, correct the command. If it still fails, tell the operator, and launch without `notesFile`
and `noteKey`. The phase then takes no notes. This launch has no `<launch>`. Start no watcher, and run no
*receipts* and no *close* for it. The close gate does not apply to it.

## Question

1. Start the watcher again first. An open question card then hides no later question.
2. Mark the session as waiting, if the harness has a tool for that. *record* cannot do it, because it
   refuses a run that has a phase launch. The open question stands in the status file in each case.
3. If a push notification tool exists, send a notification. Do it before the card, because an open card
   blocks you until the operator answers.
4. Ask with a question card. Show the question, its fork, its task and its place. Offer the rulings
   *fix*, *file* and *drop*.

Under `--afk` or in a campaign, never open a card. Print the question and send the notification. If no
answer arrives, the `--afk` ask rule of the Checkpoint decides.

If the operator answers, write a *ruling* note (§ Note). Without that note the answer has no effect in the
phase. If the answer came through another session, first run *answer* with the operator's exact words, the
question id and the source session.

A seat conflict needs a new audit, so no note can rule it. It waits for the Checkpoint.

## Note

Write a note only from the operator's own words. Put those words, unchanged, into a file. Never write a
note from your own view, from a finding or from the text of an agent. This rule also holds under `--afk`.

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/steer.mjs" note --run "<run>" --launch <launch> --kind <kind> --text-file "<file>"
```

| Kind | Use it to | Also give |
|---|---|---|
| `ruling` | rule an open question: `fix`, `file` or `drop` | `--question`, `--ruling` |
| `change` | add or narrow work | `--task`, `--file` or both |
| `stop` | keep a task from starting | `--task`, `--end-states` |
| `end-state` | change an End state that this phase claims | `--ordinal`, `--plan-file`, `--from`, `--to` (§ End state) |

For a stop, `--end-states` takes the End states that only this task and its dependents satisfy, or `none`.

Tell the operator the note id. If the script refuses the note, tell the operator the reason. Each note ends
`applied`, `refused` or `expired`. List each refused and each expired note, with its reason, in the phase
report and in the PR body.

## End state

An End-state change goes into the plan first, and then into a note. Push nothing while the phase runs: a
push during the land makes the land fail.

1. Choose `<from>`. It is the plan commit of the last End-state note of this launch. For the first note,
   run `git fetch origin <working>` and take the commit of `origin/<working>`.
2. Cut a detached throwaway worktree: `git worktree add --detach "<worktreeRoot>/<runId>/p<N>-plan-note" <from>`.
3. Change that one End state in the plan, in the operator's sense. Keep its number, its tag and its check
   form. Commit it. The new commit is `<to>`.
4. Keep the commit: `git update-ref refs/war/notes/<runId>/<phase> <to>`. Then remove the worktree.
5. Write the `end-state` note with `--from <from>` and `--to <to>`.

At the Checkpoint, after the receipts and before the next launch, if the launch had an End-state note:

1. Cut a detached throwaway worktree from a fresh `origin/<working>`. If § After a stop cut it, use that one.
2. Cherry-pick the plan commit of each applied End-state note, oldest first. If a pick conflicts, abort it.
   Then, and also if this clone lacks the commit, write the `newText` of that note over its End state and
   commit that.
3. Never apply the commit of a refused or expired End-state note without the operator. It goes back to the
   operator (§ Late note).
4. Add and commit the other plan changes of this Checkpoint (§ After a stop and § Late note). If no commit
   sits above `origin/<working>`, push nothing and go to step 5. Else push from that worktree:
   `bash "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/provision-worktrees.sh" land-advance <working> <sha of its HEAD>`.
   If the push is rejected, cut the worktree again from the new tip and repeat these steps once. Then stop
   and tell the operator.
5. Remove the worktree. Then delete the ref with `git update-ref -d refs/war/notes/<runId>/<phase>`, but
   keep it until each End-state note is pushed or the operator decided it.
6. Move the launch checkout forward. The launch check reads the plan there and refuses the launch
   otherwise. Run `git -C "<launch checkout>" status --porcelain`. If it prints a line, stop and tell the
   operator. Else run `git fetch origin <working>` and then
   `git -C "<launch checkout>" merge --ff-only origin/<working>`. If the landing branch is checked out
   there, first run `git -C "<launch checkout>" switch --detach`, so that the local landing branch does not
   move. If a command fails, stop and tell the operator.
7. Read the plan in the launch checkout and confirm that it holds the new text.

Do steps 1 and 4 to 7 also when only a stop or a late note changed the plan, and for a stop answer that
waits for *close* (§ After a stop).

## Checkpoint

Do these steps in this order, before the next launch. A launch without notes (§ Launch) has no *receipts*,
no note list and no *close*.

1. **Merge the receipts.** Save the phase return to a file and run *receipts*. Give the branch that holds
   the merged work: `origin/<working>` after a land and a fetch, or the integration branch after a hold.
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/steer.mjs" receipts --run "<run>" --launch <launch> --ref <branch> --from "<phase return file>"
   ```
   If the launch returned nothing, give `--died` and no `--from`. *receipts* ends the launch and its
   watcher. So do not run it before a `resumeFromRunId` replay (§ Relaunch).
2. **List every note** in the phase report, with its text and its receipt.
3. **Show a ruled ask as answered.** An ask of `handoff.asks[]` with a `ruling` is no open row of the
   strike list. Do not ask it again.
4. **Write each ruling of the phase as an adjudication row**, in the standing-row format of the
   strike-list gate. Later seats then know it.
5. **Route the rulings.**
   - Never start an applied ruling again, as a task or as a dispatch.
   - A *fix* ruling that ended refused takes the existing route for a ruling that cannot run: you file the
     issue with the ruling in it.
   - A *file* ruling on a `behavior` row is the operator's written reason. It passes the behavior
     follow-up floor ([late-defects.md](late-defects.md) § The behavior follow-up floor).
   - If the operator rules a performance question *fix* at the Checkpoint, the question keeps its
     `hotspot` field. Copy `hotspot` from the `finding` of the parked ask (the top-level `asks[]`) into its
     `ruledAsks` record. `handoff.asks[]` does not carry it.
6. **After a stop**, do § After a stop. If the launch also has an applied End-state note, the plan edit of
   the stop waits until *close* is green.
7. **Apply the End-state changes**, add the plan edits of § Late note, and move the launch checkout forward
   (§ End state).
8. **Move each expired note on** (§ Late note).
9. **Run *close*.** It is red while a note has no ending, while an expired note has no move, and while
   `origin/<working>` or the launch checkout lacks an applied End-state change. Correct each `PROBLEM` line
   and run it again. Do not launch the next phase before it is green.
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/war/assets/steer.mjs" close --run "<run>" --launch <launch> --moves "<moves file>"
   ```
   When no note expired, leave out `--moves`. Put the report of *close* into the phase report. Add `--final`
   when this run folder gets no later launch: after the last phase, or before a relaunch that takes a new
   run id.

## After a stop

A phase with an applied stop returns `held:escalation`. The stopped task has an `escalated[]` row with
`operatorStop`.

1. Ask the operator about each End state that was not judged: drop it, change it, or move it to a later
   phase. Never choose for the operator, also under `--afk`.
2. Write the answer into the plan, in the throwaway worktree of the Checkpoint list of § End state and never
   in the launch checkout. Keep the numbers of the other End states.
3. Mark the stopped task and each of its dependents in the plan, with the note id.
4. The step *Apply the End-state changes* of § Checkpoint pushes the plan. Relaunch (§ Relaunch) only after
   *close* is green.

If this launch also has an applied End-state note, do steps 2 and 3 only after *close* is green. Then push
them with steps 1 and 4 to 7 of the Checkpoint list of § End state. The relaunch waits for that push too.
*close* looks for the text of the note in the plan, so an earlier edit can keep it red.

## Late note

An expired note moves on by itself. Write one row for each expired note into the moves file of *close*:
`[{ "note": "<id>", "nextTask": "<task>" }]`. Each row has exactly one of `nextTask`, `dispatch` and
`returned`, as text.

- **A next phase exists:** make the note a small task of that phase, with its own `Done when`. If a task of
  that phase already owns the file, add the note to that task. Give its id as `nextTask`.
  Write the new task and its `- Done when:` bullet into the plan, in the throwaway worktree of the
  Checkpoint list of § End state, after the cherry-picks and before the push. The launch check refuses a
  `Done when` that the plan lacks. A note that joins a task needs no new bullet.
- **The final phase:** run one small dispatch after the land, as for a ruled ask. Name it as `dispatch`.
- **Back to the operator:** a late End-state change, a late stop, and on the final phase a note that is too
  large for one commit. Give the reason as `returned`. The phase report and the PR body list the note as
  open, with that reason.

An expired *ruling* is still the operator's answer. Do not ask the question again: treat it as a ruling of
the strike-list gate. For *file* and *drop*, `returned` says what you did.

## Relaunch

- **A new launch gets a new *init*.** Use the run folder of the new run id, and never the `notesFile` or
  the `noteKey` of an earlier launch.
- **A `resumeFromRunId` replay is the same launch.** Run no *init*. Start the watcher again with the same
  `<launch>` and the transcript dir of the replay.
- **Read the End states from the plan on `origin/<working>`**, never from the arguments of the held launch.
- **Pass `endStateChanges`** with one row `{ ordinal, oldText, newText, planCommit, planFile }` for each
  applied End-state note, in the order of the notes, oldest first. Take the fields from the note. Then add
  a row for an End state that the operator changed at the Checkpoint after a stop. For that row, `oldText`
  and `newText` are the whole End-state item before and after the change, `planCommit` is the commit that
  you pushed, and `planFile` is the plan path. Pass the rows at each relaunch until the integration branch
  holds the new plan. A phase whose integration branch is cut after the push needs none.
- **After a stop**, leave out the stopped task and each of its dependents, and keep every other task of the
  phase. This is the one exception to "pass the full original phase DAG". Leave out each End state that the
  operator dropped or moved. The rest of the relaunch is the runbook for a partly held phase in
  [resume-and-recovery.md](resume-and-recovery.md).
- If the stop left no task, or the stopped task is a seeded one, do not relaunch. Ask the operator how to
  continue.
