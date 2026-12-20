import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkFocus, plan, signedMetadata } from './policy.mjs';

function build(version, versionCode) {
  return { package: 'io.github.kazakovkirill.focustvlauncher', version, versionCode,
    file: `Focus-TV-Launcher-${version}.apk`, sha256: 'a'.repeat(64) };
}
const legacy = { ...build('3.0.0', 13), package: 'io.github.kazakovkirill.tvlauncher', file: 'TV-Launcher-13.apk' };
const first = build('3.0.1', 16);
const next = build('3.0.2', 17);
function release(meta) {
  return { id: meta.versionCode, tag_name: 'v' + meta.version,
    assets: [{ name: 'stable.json' }, { name: meta.file, digest: 'sha256:' + meta.sha256 }] };
}
function inspect(meta, previous) {
  return plan(meta, previous.map(release), tag => previous.find(item => tag === 'v' + item.version));
}

test('migrates the last TV Launcher release and tolerates retries', () => {
  assert.deepEqual(inspect(first, [legacy]), { published: false, draft: false, older: [13] });
  assert.deepEqual(inspect(first, [legacy, first]), { published: true, draft: false, older: [13] });
  assert.deepEqual(inspect(first, [first]).older, []);
  assert.deepEqual(inspect(next, [first, next]).older, [16]);
});

test('rejects downgrades, reused codes, changed assets and unrelated apps', () => {
  for (const bad of [build('3.0.2', 16), build('3.0.1', 17), { ...first, sha256: 'b'.repeat(64) }]) {
    assert.throws(() => inspect(bad, [first]));
  }
  assert.throws(() => inspect(first, [next]));
  assert.throws(() => inspect(next, [{ ...first, package: 'other' }]));
  assert.throws(() => checkFocus({ ...first, file: 'Focus-TV-Launcher-16.apk' }));
  assert.throws(() => checkFocus(legacy));
  assert.throws(() => signedMetadata('{"protected":"none"}'));
});

test('ignores drafts and stops before removing unexpected public assets', () => {
  const draft = { ...release(next), draft: true };
  assert.deepEqual(plan(next, [draft], () => assert.fail()), { published: false, draft: true, older: [] });
  assert.throws(() => plan(next, [{ ...release(first), prerelease: true }], () => first));
  assert.throws(() => plan(next, [{ ...release(first), assets: [] }], () => first));
  assert.throws(() => plan(next, [release(first)], () => ({ ...first, sha256: 'b'.repeat(64) })));
});
