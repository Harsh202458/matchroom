// Private, missing and empty pages must give a reason, never invented text.
// Run: node --experimental-strip-types tests/test-scrape.mjs
import assert from 'node:assert/strict';
import { fetchPhoto, isPhotoUrl } from '../src/lib/scrape/photo.ts';
import { readInstagramItem, readLinkedInItem } from '../src/lib/scrape/read.ts';

const no = reason => ({ ok: false, reason });

assert.deepEqual(readInstagramItem({ username: 'a', private: true, biography: 'Hello' }), no('private'));
assert.deepEqual(readInstagramItem({ username: 'a', private: false, biography: '  ' }), no('empty'));
assert.deepEqual(readInstagramItem(undefined), no('not_found'));
assert.deepEqual(readInstagramItem({ error: 'not_found', errorDescription: 'Post does not exist' }), no('not_found'));
assert.deepEqual(readInstagramItem({ error: 'blocked' }), no('failed'));
assert.deepEqual(readInstagramItem({ biography: ' Potter in Leeds ', followersCount: 3 }), { ok: true, data: { biography: 'Potter in Leeds' } });

assert.deepEqual(readLinkedInItem(undefined), no('not_found'));
assert.deepEqual(readLinkedInItem({ fullName: 'A B' }), no('empty'));
assert.deepEqual(readLinkedInItem({ headline: 'Potter', about: 'Makes bowls', skills: [{ name: 'Clay' }, 'Glazing', {}, 7] }),
  { ok: true, data: { headline: 'Potter', summary: 'Makes bowls', skills: ['Clay', 'Glazing'] } });

// Photos: only a real link from the page, and only from LinkedIn's or Instagram's own picture hosts
assert.equal(readLinkedInItem({ headline: 'P', photo: 'https://media.licdn.com/a.jpg' }).data.photoUrl, 'https://media.licdn.com/a.jpg');
assert.equal(readInstagramItem({ profilePicUrlHD: 'https://scontent.cdninstagram.com/a.jpg' }).data.photoUrl, 'https://scontent.cdninstagram.com/a.jpg');
assert.ok(!('photoUrl' in readLinkedInItem({ headline: 'P', photo: null }).data));
assert.deepEqual(readInstagramItem({ private: true, profilePicUrl: 'https://x.cdninstagram.com/a.jpg' }), no('private'));
assert.ok(isPhotoUrl('https://media.licdn.com/a.jpg') && isPhotoUrl('https://scontent-x.fbcdn.net/a.jpg'));
for (const bad of ['http://media.licdn.com/a.jpg', 'https://licdn.com.evil.example/a.jpg', 'https://evillicdn.com/a', 'https://media.licdn.com:8443/a', 'http://169.254.169.254/', 'file:///etc/passwd', '', null]) assert.ok(!isPhotoUrl(bad), String(bad));
assert.equal(await fetchPhoto('http://localhost/a.jpg'), null);

console.log('ALL SCRAPE TESTS PASSED');
