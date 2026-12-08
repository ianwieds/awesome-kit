const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { runWithGh } = require('./helpers');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'major-tag.sh');
const SHA = '0123456789abcdef0123456789abcdef01234567';

/** Run the major-tag script for a release tag, the repo holding the given tags. */
function moveFor(tag, tags) {
  return runWithGh(['bash', SCRIPT], __dirname, () => ({ TAG: tag, GITHUB_REPOSITORY: 'someone/kit', FAKE_GH_SHA: SHA, FAKE_GH_TAGS: tags }));
}

const writes = (calls) => calls.filter(({ args }) => args.includes('--method'));

test('a release moves its existing major tag onto the release commit', () => {
  const result = moveFor('v2.0.3', 'v2 v2.0.2 v2.0.3');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(writes(result.calls).map(({ args }) => args), [
    ['api', '--method', 'PATCH', 'repos/someone/kit/git/refs/tags/v2', '-f', `sha=${SHA}`, '-F', 'force=true'],
  ]);
  assert.equal(result.stdout, `v2 now points at v2.0.3 (${SHA})\n`);
});

test('the first release of a new major creates its major tag', () => {
  const result = moveFor('v3.0.0', 'v2 v2.0.3 v3.0.0');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(writes(result.calls).map(({ args }) => args), [
    ['api', '--method', 'POST', 'repos/someone/kit/git/refs', '-f', 'ref=refs/tags/v3', '-f', `sha=${SHA}`],
  ]);
});
