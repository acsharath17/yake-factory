---
name: evidence-bundle
description: What every factory pull request must carry as evidence, and how to check a bundle is complete. Use when writing evidence/<story>/README.md or reviewing whether a story's evidence is sufficient.
---

# Evidence bundle

Every story's PR carries `evidence/<story>/README.md`. A reviewer must be able to decide without re-running anything. A bundle missing any required section is incomplete, and an incomplete bundle is a blocking finding.

## Required sections, in this order

1. **Story** — issue number, title, link, and the criteria file path with its approval commit.
2. **Criteria → evidence** — a table with one row per criterion: criterion, test name(s), result (pass / fail / not verified), and where the proof is (test output line, screenshot, eval case).
3. **Tests** — the exact test, lint and build commands run and their summarised output (counts, duration). Paste failures in full.
4. **Browser walk** (when `ui: true` and a screen changed) — the walker's table, screenshots at desktop and phone widths beside the mockup screen they should match, and accessibility findings. Link the images by relative path.
5. **Evals** (when `agentic: true` and a prompt, model, tool or eval case changed) — score against baseline per metric, the number of runs, sample outputs, cost and latency.
6. **Review rounds** — each round's verdict and findings, and what changed in response.
7. **Not verified** — anything that could not be checked and why. Write "None" only if that is true.
8. **Deviations** — anything that differs from the criteria or the phase spec. Unapproved material deviations block the PR.

## Rules
- Evidence is produced by running things, never by describing what should happen.
- Screenshots and traces live under `evidence/<story>/`; keep them small (PNG, no traces over 10 MB).
- Never mark a criterion as passed on the strength of code reading alone.
