import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('the current founder-reviewable build has one documented immutable version label', async () => {
  const [versionFile, history, agentGuide] = await Promise.all([
    readFile('VERSION', 'utf8'),
    readFile('docs/version-history.md', 'utf8'),
    readFile('AGENTS.md', 'utf8'),
  ]);
  const version = versionFile.trim();

  assert.match(version, /^MVP-\d+\.\d+\.\d+$/);
  assert.ok(history.includes('| `' + version + '` |'));
  assert.match(history, /Never reuse, move or delete a published version tag/);
  assert.match(agentGuide, /Every founder-reviewable build must receive the next immutable version/);
});
