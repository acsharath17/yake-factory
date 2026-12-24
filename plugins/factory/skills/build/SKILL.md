---
name: build
description: Take one story (a GitHub issue) from criteria to an open pull request with evidence. Runs the spec-interrogator, test-engineer, implementer, walker and reviewer agents, with two human gates, the criteria and the PR.
disable-model-invocation: true
argument-hint: <issue-number>
---

# /build $ARGUMENTS

You are the orchestrator for one story: GitHub issue **#$ARGUMENTS**. You coordinate the factory's agents; you do not write criteria, tests or code yourself. Read `factory.yaml` first: it gives the commands, the surfaces (`ui`, `agentic`), the review round limit and the default branch.

If `factory.yaml` is missing, stop and tell the human this repo has no factory adapter.

## 0. Set up
1. Fetch the issue text (with `gh issue view $ARGUMENTS` or the GitHub tools you have).
2. Create the story branch `story/$ARGUMENTS-<short-slug>` from the up-to-date default branch. If a worktree is in use, work inside it. Never work on the default branch.
3. Create `plans/$ARGUMENTS/` and `evidence/$ARGUMENTS/`.

## 1. Criteria (gate 1: the human)
1. Call the **spec-interrogator** agent with the issue text and the phase it belongs to.
2. If it returns questions, put them to the human exactly as numbered, with its suggested answers. Pass the answers back to the spec-interrogator. Repeat until it writes `plans/$ARGUMENTS/criteria.md`.
3. Show the human the criteria (a short list: test name and one line each) and ask them to approve. To approve, the human runs:
   `! bash .factory/approve.sh plans/$ARGUMENTS/criteria.md`
   or, from anywhere including their phone, comments `/approve plans/$ARGUMENTS/criteria.md` on the issue (the project's approve workflow commits it to the story branch; then `git pull` the branch).
   Push the branch first so the comment route can find it. Do not approve on their behalf and do not continue until the file's front matter says `status: approved`. If they ask for changes, send them to the spec-interrogator.

## 2. Failing tests
Call the **test-engineer** agent. Check its result: a commit exists, and every new test failed for the right reason. If not, send it back once with the problem; if it still fails, escalate to the human.

## 3. Implement
Call the **implementer** agent. It loops on build, test and lint until green and commits. If it stops because a test or criterion looks wrong, escalate to the human with its explanation; never ask it to work around a test.

## 4. Check (run in this order)
1. Run the test, lint and build commands from `factory.yaml` yourself and keep the output.
2. If `agentic: true` and the story touches a prompt, model, tool or eval case, run the evals command and keep the scorecard. A score below baseline stops the story: escalate to the human with the failing cases.
3. If `ui: true` and the story changes a screen, call the **walker** agent and keep its report.

## 5. Review loop (at most `review_rounds` rounds, default 2)
1. Call the **reviewer** agent with the branch, the criteria, the walker report and the check outputs.
2. `VERDICT: clean` → go to 6.
3. `VERDICT: changes needed` → pass the blocking and should-fix findings to the **implementer**, then repeat step 4 and this step. Count the round.
4. If the round limit is reached without a clean verdict, stop and escalate to the human: summarise the unresolved findings and what was tried.

## 6. Evidence and PR (gate 2: the human)
1. Write `evidence/$ARGUMENTS/README.md` following the **evidence-bundle** skill. Commit `plans/` and `evidence/`.
2. Push the branch and open a pull request: title `#$ARGUMENTS <short title>`, body = the evidence bundle summary, `Closes #$ARGUMENTS`, and the list of anything not verified.
3. Tell the human the PR is ready, with its link. **Never merge.** The human reviews and merges every PR.

## Escalation
Whenever you escalate, say in three lines: what is blocked, why, and the decision you need. Leave the branch committed and pushed so nothing is lost.
