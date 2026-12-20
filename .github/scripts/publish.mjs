import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { plan, signedMetadata } from './policy.mjs';

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const repo = 'KazakovKirill/focus-tv-launcher-releases';
assert.equal(process.env.GITHUB_REPOSITORY, repo);
assert.match(process.env.GITHUB_REF_NAME, /^incoming\/\d+-\d+$/);
const api = 'repos/' + repo + '/releases';
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const meta = signedMetadata(readFileSync('stable.json'));
const info = readFileSync('badging.txt', 'utf8');
assert(info.startsWith(`package: name='${meta.package}' versionCode='${meta.versionCode}' versionName='${meta.version}'`));
assert(!info.includes('application-debuggable'));
const tag = 'v' + meta.version;
const releases = () => JSON.parse(gh('api', '--paginate', '--slurp', api + '?per_page=100')).flat();
const current = plan(meta, releases(), previous =>
  signedMetadata(gh('release', 'download', previous, '--repo', repo, '--pattern', 'stable.json', '--output', '-')));

if (process.argv[2] === '--prune') {
  // The workflow downloads both files anonymously before invoking this step.
  assert(current.published);
  assert.equal(digest('remote.json'), digest('stable.json'));
  assert.equal(digest('remote.apk'), meta.sha256);
  for (const id of current.older) {
    const latest = JSON.parse(gh('api', api + '/latest'));
    assert.equal(latest.tag_name, tag);
    assert.notEqual(latest.id, id);
    gh('api', '--method', 'DELETE', api + '/' + id);
  }
  assert.deepEqual(releases().filter(r => !r.draft).map(r => r.tag_name), [tag]);
  console.log('Verified the only public release:', tag);
} else {
  assert.equal(meta.size, readFileSync('release.apk').length);
  assert.equal(meta.sha256, digest('release.apk'));
  if (!current.published) {
    renameSync('release.apk', meta.file);
    const notes = ['en', 'ru', 'it'].map(lang => meta.changes[lang]).join('\n\n') +
      '\n\nSHA-256\n\n' + meta.sha256;
    if (!current.draft) gh('release', 'create', tag, '--repo', repo, '--draft', '--target', 'main',
      '--title', 'Focus TV Launcher ' + meta.version, '--notes', notes);
    gh('release', 'upload', tag, '--repo', repo, '--clobber', meta.file, 'stable.json');
    const { assets, isDraft } = JSON.parse(gh('release', 'view', tag, '--repo', repo, '--json', 'assets,isDraft'));
    assert(isDraft && assets.length === 2);
    for (const name of [meta.file, 'stable.json']) {
      assert.equal(assets.find(a => a.name === name).digest, 'sha256:' + digest(name));
    }
    gh('release', 'edit', tag, '--repo', repo, '--draft=false', '--latest', '--notes', notes);
  }
  console.log('Published', tag);
}
