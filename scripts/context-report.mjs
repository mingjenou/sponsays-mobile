import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const run = (args, cwd = process.cwd()) => {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch {
    return undefined;
  }
};

const root = run(['rev-parse', '--show-toplevel']);
if (!root) {
  console.error('SponSays context report requires a Git working tree.');
  process.exit(1);
}

const branch = run(['branch', '--show-current'], root) || 'DETACHED';
const head = run(['rev-parse', 'HEAD'], root) || 'UNAVAILABLE';
const headMessage = run(['log', '-1', '--pretty=%s'], root) || 'UNAVAILABLE';
const upstream = run(['rev-parse', '@{upstream}'], root) || 'UNAVAILABLE';
const workingTree = run(['status', '--porcelain'], root) ? 'DIRTY' : 'CLEAN';
const mainRef = run(['rev-parse', '--verify', 'refs/remotes/origin/main^{commit}'], root)
  ? 'refs/remotes/origin/main'
  : 'refs/heads/main';
const main = run(['rev-parse', mainRef], root) || 'UNAVAILABLE';
const divergence = main === 'UNAVAILABLE'
  ? undefined
  : run(['rev-list', '--left-right', '--count', `${mainRef}...HEAD`], root)?.split(/\s+/).map(Number);
const [behind = 0, ahead = 0] = divergence ?? [];
const latest = run(['log', '-10', '--pretty=%h %s'], root) || 'UNAVAILABLE';

const migrationDirectory = resolve(root, 'supabase/migrations');
const migrationCount = existsSync(migrationDirectory)
  ? readdirSync(migrationDirectory).filter((name) => name.endsWith('.sql')).length
  : 0;
const functionDirectory = resolve(root, 'supabase/functions');
const edgeFunctions = existsSync(functionDirectory)
  ? readdirSync(functionDirectory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
      .map((entry) => entry.name)
      .sort()
  : [];

console.log('SponSays context report');
console.log('Repository: mingjenou/sponsays-mobile');
console.log(`Branch: ${branch}`);
console.log(`HEAD: ${head}`);
console.log(`HEAD message: ${headMessage}`);
console.log(`Upstream: ${upstream}`);
console.log(`Working tree: ${workingTree}`);
console.log(`Main: ${main}`);
console.log(`Ahead/behind vs main: ${ahead}/${behind}`);
console.log(`Migrations: ${migrationCount}`);
console.log(`Edge Functions (${edgeFunctions.length}): ${edgeFunctions.join(', ') || 'NONE'}`);
console.log(`Build state: ${existsSync(resolve(root, 'docs/build-state.md')) ? 'PRESENT' : 'MISSING'}`);
console.log('Latest commits:');
console.log(latest);
