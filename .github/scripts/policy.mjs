import assert from 'node:assert/strict';
import { verify } from 'node:crypto';
import { readFileSync } from 'node:fs';

const key = readFileSync(new URL('./update_public.pem', import.meta.url));
const packageId = 'io.github.kazakovkirill.focustvlauncher';

export function signedMetadata(raw) {
  const { protected: header, payload, signature } = JSON.parse(raw);
  assert.equal(header, 'eyJhbGciOiJSUzI1NiJ9');
  assert(verify('RSA-SHA256', Buffer.from(header + '.' + payload), key, Buffer.from(signature, 'base64url')));
  const meta = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.equal(meta.schema, 2);
  assert.match(meta.sha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(meta.size) && meta.size > 0 && meta.size <= 128 * 1024 * 1024);
  return meta;
}

function compare(a, b) {
  const [major, minor, patch] = a.split('.').map(Number);
  const [otherMajor, otherMinor, otherPatch] = b.split('.').map(Number);
  return major - otherMajor || minor - otherMinor || patch - otherPatch;
}

export function checkFocus(meta) {
  assert.equal(meta.package, packageId);
  assert.match(meta.version, /^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/);
  assert(compare(meta.version, '3.0.1') >= 0);
  assert(Number.isSafeInteger(meta.versionCode) && meta.versionCode >= 16 && meta.versionCode <= 2100000000);
  assert.equal(meta.file, `Focus-TV-Launcher-${meta.version}.apk`);
}

// Only signed, older launcher releases can be removed. Leave every draft untouched.
export function plan(meta, releases, metadataFor) {
  checkFocus(meta);
  const tag = 'v' + meta.version;
  const older = [];
  let published = false;
  let draft = false;
  for (const release of releases) {
    if (release.draft) {
      if (release.tag_name === tag) draft = true;
      continue;
    }
    assert(!release.prerelease, 'Resolve the public prerelease before publishing');
    assert.match(release.tag_name, /^v\d{1,6}\.\d{1,6}\.\d{1,6}$/);
    const previous = metadataFor(release.tag_name);
    assert.equal(release.tag_name, 'v' + previous.version);
    assert.equal(release.assets.length, 2);
    assert(release.assets.some(a => a.name === 'stable.json'));
    assert(release.assets.some(a => a.name === previous.file && a.digest === 'sha256:' + previous.sha256));
    if (release.tag_name === tag) {
      assert.deepEqual(previous, meta, 'A release with this version already exists');
      published = true;
      continue;
    }
    const legacy = previous.package === 'io.github.kazakovkirill.tvlauncher' &&
      previous.version === '3.0.0' && previous.versionCode === 13 && previous.file === 'TV-Launcher-13.apk';
    if (!legacy) checkFocus(previous);
    assert(compare(previous.version, meta.version) < 0 && previous.versionCode < meta.versionCode,
      'Increase both version and code before publishing');
    assert(Number.isSafeInteger(release.id) && release.id > 0);
    older.push(release.id);
  }
  return { published, draft, older };
}
