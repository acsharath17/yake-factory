#!/usr/bin/env node
// Protected-paths hook (PreToolUse on Edit|Write|MultiEdit|NotebookEdit|Bash).
// Stops any agent, and the main session, from editing its own definition of correct:
//   - `protected.always` globs in factory.yaml (eval baselines, thresholds, the adapter itself)
//   - anything recorded in .factory/approved (approved criteria, mockups) and any file whose
//     front matter says `status: approved`
//   - `protected.tests` globs, for everyone except the test-engineer agent
// Exit 0 allows the call. Exit 2 blocks it; stderr is shown to Claude as the reason.

import { readFileSync, existsSync } from "node:fs";
import { join, relative, isAbsolute, resolve } from "node:path";

export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        const slash = glob[i + 2] === "/";
        re += slash ? "(?:.*/)?" : ".*";
        i += slash ? 2 : 1;
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

// Reads the flow lists under `protected:` in factory.yaml, e.g.
//   protected:
//     tests: ["api/tests/**", "web/e2e/**"]
//     always: ["evals/**/baseline*.json"]
export function readProtected(yamlText) {
  const out = { tests: [], always: [] };
  let inBlock = false;
  for (const raw of yamlText.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, "");
    if (/^protected:\s*$/.test(line)) { inBlock = true; continue; }
    if (inBlock && /^\S/.test(line)) inBlock = false;
    if (!inBlock) continue;
    const m = line.match(/^\s+(tests|always):\s*(\[.*\])\s*$/);
    if (m) out[m[1]] = JSON.parse(m[2]);
  }
  return out;
}

export function readApproved(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}

function hasApprovedFrontMatter(absPath) {
  try {
    const head = readFileSync(absPath, "utf8").slice(0, 2000);
    const fm = head.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    return !!fm && /^status:\s*approved\s*$/m.test(fm[1]);
  } catch { return false; }
}

const WRITE_PATTERNS = [
  />>?/, /\bsed\b[^|;&]*\s-i/, /\bperl\b[^|;&]*\s-i/, /\btee\b/, /\bmv\b/, /\bcp\b/, /\brm\b/,
  /\btruncate\b/, /\bgit\s+(checkout|restore|rm|mv)\b/, /\bchmod\b/, /\bln\b/,
  /open\([^)]*['"][wa]/, /writeFile/, /\bdd\b/, /\binstall\b\s+-/,
];

export function decide({ toolName, toolInput, agentType, root, cfg, approved }) {
  const isTestEngineer = /(^|:)test-engineer$/.test(agentType || "");
  const always = [...cfg.always, ...approved, "factory.yaml", ".factory/**"].map(globToRegExp);
  const tests = cfg.tests.map(globToRegExp);
  const who = agentType ? `the ${agentType} agent` : "the main session";

  const rel = (p) => {
    const abs = isAbsolute(p) ? p : resolve(root, p);
    return relative(root, abs).split("\\").join("/");
  };

  if (toolName === "Bash") {
    const cmd = String(toolInput.command || "");
    if (!WRITE_PATTERNS.some((r) => r.test(cmd))) return { allow: true };
    const tokens = cmd.split(/[\s'"`;|&()<>=]+/).filter((t) => t.includes("/") || t.includes("."));
    for (const t of tokens) {
      const p = rel(t);
      if (p.startsWith("..")) continue;
      if (always.some((r) => r.test(p))) return { allow: false, reason: `${who} ran a shell command that may change ${p}, which is protected. Only the human changes it.` };
      if (hasApprovedFrontMatter(join(root, p))) return { allow: false, reason: `${who} ran a shell command that may change ${p}, which is approved. Only the human changes it.` };
      if (!isTestEngineer && tests.some((r) => r.test(p))) return { allow: false, reason: `${who} ran a shell command that may change test file ${p}. Only the test-engineer agent writes tests.` };
    }
    return { allow: true };
  }

  const target = toolInput.file_path || toolInput.notebook_path;
  if (!target) return { allow: true };
  const p = rel(target);
  if (p.startsWith("..")) return { allow: true };
  if (always.some((r) => r.test(p))) return { allow: false, reason: `${p} is protected (approved or a definition of correct). ${who} cannot change it; stop and ask the human.` };
  if (hasApprovedFrontMatter(join(root, p))) return { allow: false, reason: `${p} is approved (status: approved). ${who} cannot change it; stop and ask the human.` };
  if (!isTestEngineer && tests.some((r) => r.test(p))) return { allow: false, reason: `${p} is a test file. Only the test-engineer agent writes tests; ${who} must not change them. If a test looks wrong, stop and say why.` };
  return { allow: true };
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try { input = JSON.parse(raw); } catch { process.stderr.write("Blocked: protected-paths hook could not read its input.\n"); process.exit(2); }
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const yamlPath = join(root, "factory.yaml");
  if (!existsSync(yamlPath)) process.exit(0); // not a factory project
  const cfg = readProtected(readFileSync(yamlPath, "utf8"));
  const approvedPath = join(root, ".factory", "approved");
  const approved = existsSync(approvedPath) ? readApproved(readFileSync(approvedPath, "utf8")) : [];
  const d = decide({ toolName: input.tool_name, toolInput: input.tool_input || {}, agentType: input.agent_type, root, cfg, approved });
  if (d.allow) process.exit(0);
  process.stderr.write(`Blocked by the factory: ${d.reason}\n`);
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
