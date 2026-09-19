import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guardScript = resolve(repositoryRoot, 'scripts/verify-task-baseline.mjs');
const contextScript = resolve(repositoryRoot, 'scripts/context-report.mjs');

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const createFixture = (testContext) => {
  const root = mkdtempSync(resolve(tmpdir(), 'sponsays-preflight-'));
  testContext.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = resolve(root, 'remote.git');
  const repository = resolve(root, 'repository');
  git(root, 'init', '--bare', remote);
  git(root, 'init', '-b', 'codex/test-baseline', repository);
  git(repository, 'config', 'user.name', 'SponSays Test');
  git(repository, 'config', 'user.email', 'test@example.invalid');
  writeFileSync(resolve(repository, 'README.md'), 'fixture\n');
  git(repository, 'add', 'README.md');
  git(repository, 'commit', '-m', 'test: create clean baseline');
  git(repository, 'remote', 'add', 'origin', remote);
  git(repository, 'push', '-u', 'origin', 'codex/test-baseline');
  return { repository, sha: git(repository, 'rev-parse', 'HEAD') };
};

const runGuard = (repository, branch, sha) => spawnSync(
  process.execPath,
  [guardScript, '--branch', branch, '--sha', sha],
  { cwd: repository, encoding: 'utf8' },
);

test('baseline guard accepts the correct branch, SHA, clean tree and matching upstream', (testContext) => {
  const fixture = createFixture(testContext);
  const result = runGuard(fixture.repository, 'codex/test-baseline', fixture.sha);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /TASK PREFLIGHT PASSED/);
});

test('baseline guard fails safely for a wrong SHA', (testContext) => {
  const fixture = createFixture(testContext);
  const result = runGuard(fixture.repository, 'codex/test-baseline', '0'.repeat(40));
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /HEAD mismatch/);
});

test('baseline guard fails safely for a wrong branch', (testContext) => {
  const fixture = createFixture(testContext);
  const result = runGuard(fixture.repository, 'codex/not-this-branch', fixture.sha);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /wrong branch/);
});

test('baseline guard fails safely for a dirty tree', (testContext) => {
  const fixture = createFixture(testContext);
  appendFileSync(resolve(fixture.repository, 'README.md'), 'dirty\n');
  const result = runGuard(fixture.repository, 'codex/test-baseline', fixture.sha);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /working tree is dirty/);
});

test('baseline guard fails safely when the tracked upstream disagrees with HEAD', (testContext) => {
  const fixture = createFixture(testContext);
  appendFileSync(resolve(fixture.repository, 'README.md'), 'local commit\n');
  git(fixture.repository, 'add', 'README.md');
  git(fixture.repository, 'commit', '-m', 'test: leave upstream behind');
  const localSha = git(fixture.repository, 'rev-parse', 'HEAD');
  const result = runGuard(fixture.repository, 'codex/test-baseline', localSha);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /upstream mismatch/);
});

test('context report is concise and omits credential-bearing remote configuration', () => {
  const result = spawnSync(process.execPath, [contextScript], { cwd: repositoryRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Repository: mingjenou\/sponsays-mobile/);
  assert.match(result.stdout, /Ahead\/behind vs main:/);
  assert.match(result.stdout, /Migrations: 8/);
  assert.match(result.stdout, /Edge Functions \(7\):/);
  assert.doesNotMatch(result.stdout, /https?:\/\/|API_KEY=|JWT=|TOKEN=/i);
  assert.ok(result.stdout.trim().split('\n').length <= 25);
});
