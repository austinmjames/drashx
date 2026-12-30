// Disposable git histories exercise the ignored-build exit status only.
// No Vercel calls, deployment, repository credentials or real data.
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
const command = readFileSync(new URL('./vercel-ignore.sh', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'drashx-build-guard-'));
const guard = join(root, 'vercel-ignore.sh');
const repo = join(root, 'repo');
mkdirSync(repo); writeFileSync(guard, command);
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (file, data) => { const path = join(repo, file); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data); };
const commit = (label) => { git('add', '-A'); git('commit', '--quiet', '-m', label); return git('rev-parse', 'HEAD'); };
let checks = 0;
const expect = (name, status, previous, environment = 'production', ref = 'main') => {
  const result = spawnSync('sh', [guard], { cwd: repo, env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: previous, VERCEL_ENV: environment, VERCEL_GIT_COMMIT_REF: ref }, encoding: 'utf8' });
  assert.equal(result.status, status, name + ': ' + result.stderr); checks++;
};
try {
  git('init', '-q', '-b', 'main'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'QA fixture');
  put('app/page.tsx', 'runtime'); put('scripts/catalog.ts', 'runtime catalog'); put('scripts/vercel-ignore.sh', 'base guard'); put('scripts/verify-unattended-staging.mjs', 'base QA'); put('docs/CHANGELOG.md', 'base docs');
  const baseline = commit('successful release');
  expect('identical production tree', 0, baseline);
  put('scripts/staging-dec29-rest-qa.mjs', 'test-only'); put('.github/workflows/staging-qa.yml', 'test-only'); commit('QA-only after latest successful release');
  expect('QA-only main change', 0, baseline); expect('exact protected preview still runs', 1, baseline, 'preview', 'dot/new-release');
  expect('non-main production does not skip', 1, baseline, 'production', 'other');
  put('docs/CHANGELOG.md', 'new changelog'); commit('docs-only after ignored QA'); expect('changelog plus ignored QA', 0, baseline);
  const qa = git('rev-parse', 'HEAD');
  for (const file of ['app/page.tsx', 'scripts/catalog.ts', 'scripts/new-unknown.mjs', 'package.json', 'package-lock.json', 'supabase/migrations/new.sql', 'data/new.json', 'public/new.svg', 'next.config.ts', 'vercel.json','.github/workflows/release-security.yml','scripts/vercel-ignore.sh']) {
    git('reset','--hard',qa); put(file, 'changed runtime or unclassified file'); commit(file); expect('build ' + file, 1, baseline);
  }
  git('reset', '--hard', qa); rmSync(join(repo,'app/page.tsx')); commit('runtime deletion'); expect('build runtime deletion', 1, baseline);
  git('reset','--hard',qa); expect('missing previous', 1, ''); expect('invalid previous',1,'--help'); expect('missing git object', 1, 'f'.repeat(40));
  git('checkout','--quiet','-b','side',baseline); put('docs/CHANGELOG.md','divergent'); const divergent=commit('divergent'); git('checkout','--quiet','main'); expect('non-ancestor previous', 1, divergent);
  console.log(`${checks} ignored-build guard cases passed`);
} finally { rmSync(root, { recursive: true, force: true }); }
