# WAR stores nothing without a stated reason, and posts nothing to its author without a yes

**Status:** accepted (2026-12-31; plan `docs/plans/2026-12-31-directory-build.md`, PIN-8, PIN-18, PIN-19,
PIN-20)

## Context

WAR writes lessons, logs, run records and worktree files on the computer of its user. It also writes issues,
comments and branches to GitHub. No page listed these items, so a user could not see what WAR keeps or why.

Two cases showed the harm. `card.py` wrote the first 80 characters of each prompt to `card.log`, and no code
read that file. `/war-strategy` told Claude to post the path of a plan, its token count and its time on a
public issue, with no question first.

## Decision

1. **A stated reason for each item.** [`PRIVACY.md`](../../PRIVACY.md) has one row for each item that WAR
   stores: what, where, why, how long, who deletes it and how to delete it.
2. **No reason means no item.** An item with no honest reason is removed, or the operator decides about it.
   Nobody writes a reason only to keep the item.
3. **A second table for what leaves the computer.** It names each kind of send, and who can read it.
4. **Three posts to the author, each after a yes.** They are the usage comment, the `/war-review` issue and
   the seed-candidate issue. The user sees the text first. Without a yes, WAR posts none of them.
5. **One log can help to improve WAR itself.** It is `subagent-meter.log`. It is off by default, it holds no
   reply text, and WAR never sends it.
6. **A test finds the items.** `.github/privacy-inventory.test.sh` scans the shipped files for folders, store
   names, write calls and sends. A new one fails the repository gate until it has a row or an exception with
   a reason.

## Considered options

- **A page with no test:** rejected. The page goes stale with the first new log, and nobody sees it.
- **A list of stores in the test:** rejected. The test would then check only what its writer already knew.
- **A change of the imported scripts, so that they write no `card.log`:** rejected for this plan. The files
  come from another author. `gate.py` deletes the log after each prompt instead.

## Consequences

- A change that stores or sends something new also changes `PRIVACY.md`.
- The scan reads text. A store that is built only from variables, in a file that already writes, can escape
  it. The count of write calls in each file catches most of these. A new file also escapes it if an existing
  write helper saves it under a folder that has a row, and the scan does not know its name.
- `meter.log` holds one row, the last one, without a session id. The imported `meter.py` still adds a full row,
  and `gate.py` cuts the file after each reply, because no code uses the older rows or the session id.

## Decision log

- 2027-01-01 · ADR authored in the living form · #3002 (plan 2026-12-31-directory-build, Task 3.1)
- 2027-01-01 · the older rows and the session id of `meter.log` go: the operator ruled "Remove them" (PIN-22) ·
  #3006, #3011 (plan 2026-12-31-directory-build, Task 5.1)
