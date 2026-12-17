import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

test("release previews skip, production and other branches still use change detection", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "drashx-ignore-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const script = resolve("scripts/vercel-ignore.sh");
  const env = { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  function commit(file) {
    writeFileSync(join(cwd, file), file);
    git("add", file);
    git("-c", "user.name=QA", "-c", "user.email=qa@example.invalid", "commit", "-qm", file);
    return git("rev-parse", "HEAD");
  }
  function check(target, branch, previous, expected) {
    const result = spawnSync("sh", [script], {
      cwd,
      env: { ...env, VERCEL_ENV: target, VERCEL_GIT_COMMIT_REF: branch, VERCEL_GIT_PREVIOUS_SHA: previous },
    });
    assert.equal(result.status, expected, [target, branch, previous, result.stderr].join(" "));
  }

  git("init", "-q");
  const base = commit("README.md");
  const app = commit("app.ts");
  mkdirSync(join(cwd, "docs"));
  commit("docs/CHANGELOG.md");
  const release = "release/next-hotfix";
  check("preview", release, "", 0);
  check("preview", release, base, 0);
  check("", release, base, 0);
  check("preview", "release-candidate", base, 1);
  check("production", release, base, 1);
  check("production", "main", base, 1);
  check("production", "main", "", 1);
  check("production", "main", app, 0);
  check("preview", "feature/reader", app, 0);
});
