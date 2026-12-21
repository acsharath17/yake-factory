import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { globToRegExp, readProtected, decide } from "../scripts/protect.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "protect.mjs");
const YAML = `version: 1
protected:
  tests: ["api/tests/**", "web/e2e/**"]   # test files
  always: ["evals/**/baseline*.json", "evals/thresholds.yaml"]
review_rounds: 2
`;

function project() {
  const root = mkdtempSync(join(tmpdir(), "factory-"));
  writeFileSync(join(root, "factory.yaml"), YAML);
  mkdirSync(join(root, ".factory"));
  writeFileSync(join(root, ".factory", "approved"), "design/mockups/01-browse/**\n");
  mkdirSync(join(root, "plans", "14"), { recursive: true });
  writeFileSync(join(root, "plans", "14", "criteria.md"), "---\nstory: 14\nstatus: approved\n---\n## C1\n");
  writeFileSync(join(root, "plans", "14", "draft.md"), "---\nstory: 14\nstatus: draft\n---\n");
  return root;
}

function run(root, payload) {
  const r = spawnSync("node", [SCRIPT], { input: JSON.stringify({ cwd: root, ...payload }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: "utf8" });
  return { code: r.status, err: r.stderr };
}

test("glob matching", () => {
  assert.ok(globToRegExp("api/tests/**").test("api/tests/unit/test_x.py"));
  assert.ok(globToRegExp("evals/**/baseline*.json").test("evals/extractor/baseline.json"));
  assert.ok(globToRegExp("evals/**/baseline*.json").test("evals/baseline-v2.json"));
  assert.ok(!globToRegExp("api/tests/**").test("api/app/main.py"));
  assert.ok(!globToRegExp("web/*.ts").test("web/src/a.ts"));
});

test("reads flow lists under protected:", () => {
  const cfg = readProtected(YAML);
  assert.deepEqual(cfg.tests, ["api/tests/**", "web/e2e/**"]);
  assert.deepEqual(cfg.always, ["evals/**/baseline*.json", "evals/thresholds.yaml"]);
});

test("implementer cannot edit tests; test-engineer can", () => {
  const root = project();
  assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: join(root, "api/tests/test_a.py") }, agent_type: "factory:implementer" }).code, 2);
  assert.equal(run(root, { tool_name: "Write", tool_input: { file_path: "api/tests/test_a.py" }, agent_type: "factory:test-engineer" }).code, 0);
  assert.equal(run(root, { tool_name: "Write", tool_input: { file_path: "api/tests/test_a.py" } }).code, 2, "main session blocked too");
});

test("nobody edits baselines, approved files or the adapter", () => {
  const root = project();
  for (const agent of ["factory:test-engineer", "factory:implementer", undefined]) {
    assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: "evals/extractor/baseline.json" }, agent_type: agent }).code, 2);
    assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: "plans/14/criteria.md" }, agent_type: agent }).code, 2);
    assert.equal(run(root, { tool_name: "Write", tool_input: { file_path: "design/mockups/01-browse/incident.tsx" }, agent_type: agent }).code, 2);
    assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: "factory.yaml" }, agent_type: agent }).code, 2);
    assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: ".factory/approved" }, agent_type: agent }).code, 2);
  }
});

test("ordinary source and draft criteria are editable", () => {
  const root = project();
  assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: "api/app/main.py" }, agent_type: "factory:implementer" }).code, 0);
  assert.equal(run(root, { tool_name: "Write", tool_input: { file_path: "plans/14/draft.md" }, agent_type: "factory:spec-interrogator" }).code, 0);
});

test("shell writes to protected paths are blocked, reads are not", () => {
  const root = project();
  const bash = (command, agent_type = "factory:implementer") => run(root, { tool_name: "Bash", tool_input: { command }, agent_type }).code;
  assert.equal(bash("sed -i 's/x/y/' api/tests/test_a.py"), 2);
  assert.equal(bash("echo '{}' > evals/extractor/baseline.json"), 2);
  assert.equal(bash("rm plans/14/criteria.md"), 2);
  assert.equal(bash("echo x >> plans/14/draft.md"), 0);
  assert.equal(bash("cat api/tests/test_a.py"), 0);
  assert.equal(bash("pytest api/tests -q"), 0);
  assert.equal(bash("sed -i 's/x/y/' api/tests/test_a.py", "factory:test-engineer"), 0);
  assert.equal(bash("git checkout -- design/mockups/01-browse/incident.tsx"), 2);
});

test("no factory.yaml means the hook stays out of the way", () => {
  const root = mkdtempSync(join(tmpdir(), "plain-"));
  assert.equal(run(root, { tool_name: "Edit", tool_input: { file_path: "tests/x.py" } }).code, 0);
});

test("unreadable input blocks", () => {
  const r = spawnSync("node", [SCRIPT], { input: "not json", encoding: "utf8" });
  assert.equal(r.status, 2);
});
