import assert from 'node:assert/strict';
import { createHash, verify } from 'node:crypto';
import { readFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const repo = 'KazakovKirill/tv-launcher-releases';
assert.equal(process.env.GITHUB_REPOSITORY, repo);
assert.match(process.env.GITHUB_REF_NAME, /^incoming\/\d+-\d+$/);
const { protected: header, payload, signature } = JSON.parse(readFileSync('stable.json', 'utf8'));
assert.equal(header, 'eyJhbGciOiJSUzI1NiJ9');
assert(verify('RSA-SHA256', Buffer.from(header + '.' + payload), readFileSync(new URL('./update_public.pem', import.meta.url)),
  Buffer.from(signature, 'base64url')));
const meta = JSON.parse(Buffer.from(payload, 'base64url').toString());
assert.equal(meta.schema, 2);
assert.equal(meta.package, 'io.github.kazakovkirill.tvlauncher');
assert.match(meta.version, /^\d+\.\d+\.\d+$/);
assert(Number.isSafeInteger(meta.versionCode) && meta.versionCode >= 13);
assert.equal(meta.file, 'TV-Launcher-' + meta.versionCode + '.apk');
const apk = readFileSync('release.apk');
assert.equal(meta.size, apk.length);
assert.equal(meta.sha256, createHash('sha256').update(apk).digest('hex'));
const tag = 'v' + meta.version;
const releases = JSON.parse(gh('api', '--paginate', '--slurp', 'repos/' + repo + '/releases?per_page=100')).flat();
let draft = false;
for (const release of releases) {
  if (release.draft) {
    if (release.tag_name === tag) draft = true;
    continue;
  }
  if (release.prerelease) continue;
  const asset = release.assets.find(a => /^TV-Launcher-\d+\.apk$/.test(a.name));
  assert(asset, 'Missing APK in an earlier release');
  if (release.tag_name === tag && asset.name === meta.file && asset.digest === 'sha256:' + meta.sha256) {
    console.log('Release already published.');
    process.exit(0);
  }
  assert.notEqual(release.tag_name, tag);
  assert(Number(asset.name.match(/\d+/)[0]) < meta.versionCode, 'A newer build already exists');
}
renameSync('release.apk', meta.file);
const notes = ['ru', 'en', 'it'].map(lang => meta.changes[lang]).join('\n\n') +
  '\n\nSHA-256\n\n' + meta.sha256;
if (!draft) gh('release', 'create', tag, '--repo', repo, '--draft', '--target', 'main',
  '--title', 'TV Launcher ' + meta.version, '--notes', notes);
gh('release', 'upload', tag, '--repo', repo, '--clobber', meta.file, 'stable.json');
const { assets, isDraft } = JSON.parse(gh('release', 'view', tag, '--repo', repo, '--json', 'assets,isDraft'));
assert(isDraft && assets.length === 2);
for (const name of [meta.file, 'stable.json']) {
  const sha = createHash('sha256').update(readFileSync(name)).digest('hex');
  assert.equal(assets.find(a => a.name === name).digest, 'sha256:' + sha);
}
gh('release', 'edit', tag, '--repo', repo, '--draft=false', '--latest', '--notes', notes);
console.log('Published', tag);
