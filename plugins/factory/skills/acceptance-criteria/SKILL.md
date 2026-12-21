---
name: acceptance-criteria
description: How to turn a story into acceptance criteria that can be run - test names, browser-walk steps and eval cases - in the factory's criteria.md format. Use when writing or reviewing plans/<story>/criteria.md.
---

# Acceptance criteria

A criterion is good when a test, a browser step or an eval case can show it true or false without anyone's judgement.

## File format: `plans/<story>/criteria.md`

```markdown
---
story: 14
title: Incident page shows the decision card
status: draft            # the human's approve.sh sets this to approved
phase: 01-browse-2026
---

## C1 · Shows the penalty and the rule in force that day
- Test: `test_incident_page_shows_penalty_and_rule_version` (integration)
- Walk: open /incidents/2026-bah-r-012 → the penalty reads "5s"; the rule link reads "B4.2 (2026, issue 3)"
- Mockup: design/mockups/01-browse-2026/incident-page · state: penalised

## C2 · ...
```

## Writing them
- One observable behaviour per criterion. "Works correctly" is not a criterion.
- Name tests after the behaviour: `test_<subject>_<does_what>_<when>`.
- Cover the states people forget: empty, loading, error, missing data (for example a decision that names no corner), long text, narrow screens.
- Each criterion names the layer that proves it: unit, integration (database queries against the seeded fixture graph), e2e (Playwright).
- When the story changes a screen, add walk steps and the mockup screen and state.
- When the story touches a prompt, model or tool, add eval cases with their metric and the threshold from `evals/thresholds.yaml`. Never set or change a threshold yourself.
- Five to eight criteria for a normal story. More than ten means the story should be split: say so.
