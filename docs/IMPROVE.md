# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Check that the review's Important findings are fixed. If any isn't, mark it as open in `docs/STATUS.md` and say so when you finish.
2. Look at what went wrong on this change: the review's findings, what the person corrected (`git log main..HEAD` and the conversation) and what the checks caught. Count each mistake against earlier changes, using the review findings in `docs/STATUS.md`.
3. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If turning a check on would mean changing code outside this change, suggest it to the person.
4. Make sure every mistake from this change is in the review findings in `docs/STATUS.md`, including ones seen only once, so the next round can count them.
5. Remove anything out of date.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
