import { execFileSync } from 'node:child_process';

const argumentValue = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
};

const expectedBranch = argumentValue('--branch');
const expectedSha = argumentValue('--sha');

if (!expectedBranch || !expectedSha) {
  console.error('Usage: npm run task:preflight -- --branch <branch> --sha <full-sha>');
  process.exit(2);
}

const git = (args, allowFailure = false) => {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    if (allowFailure) return undefined;
    throw error;
  }
};

const failures = [];
const fail = (message) => failures.push(message);

if (!git(['check-ref-format', '--branch', expectedBranch], true)) {
  fail(`invalid expected branch: ${expectedBranch}`);
}

if (!git(['rev-parse', '--show-toplevel'], true)) {
  fail('not inside a Git working tree');
} else {
  if (git(['fetch', '--quiet', 'origin'], true) === undefined) {
    fail('origin fetch failed; remote baseline is unverified');
  }

  const status = git(['status', '--porcelain'], true);
  if (status === undefined) fail('working tree status unavailable');
  else if (status) fail('working tree is dirty');

  const branch = git(['branch', '--show-current'], true);
  if (branch !== expectedBranch) fail(`wrong branch: expected ${expectedBranch}, found ${branch || 'DETACHED'}`);

  const head = git(['rev-parse', 'HEAD'], true);
  if (head !== expectedSha) fail(`HEAD mismatch: expected ${expectedSha}, found ${head || 'UNAVAILABLE'}`);

  const upstream = git(['rev-parse', '@{upstream}'], true);
  const upstreamName = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], true);
  if (!upstream) fail('tracked upstream is unavailable');
  else if (head && upstream !== head) fail(`upstream mismatch: HEAD ${head}, upstream ${upstream}`);
  if (upstreamName && upstreamName !== `origin/${expectedBranch}`) {
    fail(`wrong upstream: expected origin/${expectedBranch}, found ${upstreamName}`);
  }

  const remoteLine = git(['ls-remote', 'origin', `refs/heads/${expectedBranch}`], true);
  const remoteSha = remoteLine?.split(/\s+/)[0];
  if (!remoteSha) fail(`remote branch is unavailable: ${expectedBranch}`);
  else if (head && remoteSha !== head) fail(`remote mismatch: HEAD ${head}, remote ${remoteSha}`);
}

if (failures.length) {
  console.error('TASK PREFLIGHT FAILED — STOP');
  failures.forEach((message) => console.error(`- ${message}`));
  process.exit(1);
}

console.log('TASK PREFLIGHT PASSED');
console.log(`Branch: ${expectedBranch}`);
console.log(`SHA: ${expectedSha}`);
console.log('Working tree: CLEAN');
console.log('Upstream and remote: MATCH');
