# Yake software factory

A Claude Code plugin, published from this repo as a private marketplace. Hand over one story (a GitHub issue) and get back a pull request that agents have already tested, walked in a browser, reviewed and fixed. You approve the criteria and merge every PR yourself.

The full design is the [Software Factory plan](https://claude.ai/artifact/X9FY8dahcsPAJWydUxkN6F). This repo is **v0.1, the smallest core** from that plan's "How to start", step 1.

## What is in v0.1

| Part | Files |
| --- | --- |
| Agents | `spec-interrogator`, `test-engineer`, `implementer`, `walker`, `reviewer` in `plugins/factory/agents/` |
| Workflow skill | `/factory:build <issue>` in `plugins/factory/skills/build/` |
| Knowledge skills | `acceptance-criteria` (preloaded into spec-interrogator), `evidence-bundle` (preloaded into reviewer) |
| Hook | Protected paths: blocks edits to tests (except by test-engineer), eval baselines, thresholds, approved files and the adapter, through Edit, Write and Bash |
| Approval | `scripts/approve.sh`, which a project copies to `.factory/approve.sh` and you run with `!` |

Coming in later versions, per the plan: `/roadmap`, `/phase-start`, `/mockups`, `/address-review`, `/evals`, `/phase-close`, the remaining knowledge skills, the checks-before-done, evidence-complete and round-limit hooks, and factory evals with `claude plugin eval`.

## Install in a project

The project needs a `factory.yaml` adapter at its root (see `f1-steward-graph` for a full example). Then, in Claude Code:

```
/plugin marketplace add acsharath17/yake-factory
/plugin install factory@yake
```

Or commit this to the project's `.claude/settings.json` so it is offered automatically:

```json
{
  "extraKnownMarketplaces": {
    "yake": { "source": { "source": "github", "repo": "acsharath17/yake-factory" } }
  },
  "enabledPlugins": { "factory@yake": true }
}
```

The repo is private, so the machine needs git access to it (your normal GitHub login).

## The adapter: `factory.yaml`

```yaml
version: 1
default_branch: main
surfaces: { ui: true, agentic: true }
review_rounds: 2
commands:
  start: docker compose up -d --wait
  stop: docker compose down
  build: docker compose build
  test: make test
  lint: make lint
  e2e: make e2e
  evals: make evals
  app_url: http://localhost:3000
protected:
  tests: ["api/tests/**", "web/e2e/**"]
  always: ["evals/**/baseline*.json", "evals/thresholds.yaml"]
```

`protected` lists must be one-line JSON-style arrays. `factory.yaml` and `.factory/` are always protected.

## Run a story

```
/factory:build 14
```

The two gates are yours: approve the criteria by running `! bash .factory/approve.sh plans/14/criteria.md` (or comment `/approve plans/14/criteria.md` on the issue, if the project has the approve workflow), then review and merge the PR.

## Develop the plugin

```
node --test plugins/factory/tests/
claude plugin validate plugins/factory
claude --plugin-dir plugins/factory     # try it locally without installing
```

Bump `version` in both `plugins/factory/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` for every change you want projects to pick up.
