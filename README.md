[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/hamut1/diff-speed-01-run-20261126-entry/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/hamut1/diff-speed-01-run-20261126-entry/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

# Faster Myers Diff

A faster drop-in for makefun-diff 1.0.0: a line diff that returns byte-for-byte the same patch as the reference, faster.

`solve.js` exports `run({ old, new })`. It interns lines to integer ids, trims the common prefix and suffix, then runs Myers's greedy search with `Int32Array` V-arrays — same search order and the same deletion-wins-ties rule as the reference, so the edit script and the patch are identical — and backtracks from the stored per-depth snapshots to rebuild the script. The patch format matches the reference exactly: `makefun-diff/1` header, hunks with 3 lines of context, deletions before insertions, `%` lines for lines without a trailing newline.

On the competition's practice set (4 cases, 20k–32k lines each) the answers are byte-identical to the reference, and `run()` takes about a third of the reference's time (median full-program run 650 ms vs 1652 ms for the baseline on this machine, Node 24).

Run with Node.js 22.18 or later:

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

`main.ts` reads `cases.json` from the input directory, answers each case with `run`, and writes `answers.json` to the output directory.
