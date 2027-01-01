---
name: a-whitespace-normalizer-made-for-compares-corrupts-a-command-that-is-later-run
description: A whitespace normalizer made for compares corrupts a command that later runs
metadata:
  node_type: memory
  type: project
  keywords:
    - flatText
    - oneLine
    - endStateParts
    - collapse whitespace
    - double space in grep pattern
    - check command bytes
    - false green check
  provenance: code-verified
  slug: a-whitespace-normalizer-made-for-compares-corrupts-a-command-that-is-later-run
  phase: 2026-12-30-steer-a-running-phase/phase-3 task 3.1
  tags:
    - end-state
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T06:25:37.406Z
---

`skills/war/assets/workflow-template.js` has two text helpers with different jobs.
- `flatText` turns each whitespace run into one space. Use it only to compare two texts.
- `oneLine` joins lines and keeps every other space. Use it for text that is stored, shown or run.

The first version of the End-state note used `flatText` before it took the check command from the text.
A check such as `grep -c '^  foo' f` became `grep -c '^ foo' f`, which can give a false red or a false green.
The byte compare of the command file could not see it, because the declared text was already changed.
A fix round corrected it before land.

**How to apply.** Keep the normalized copy inside the compare. Pass the original text to everything that executes or displays it. Test with a command that holds two spaces in a row.

Residual: a check command with a line break still gets a space there.

Verify still present before acting. Found at landed tip 53a92024: `const flatText`, `const oneLine`, `const endStateParts`.
Related: [[a-path-normalized-for-the-check-but-written-raw-widens-the-allow-route]].
