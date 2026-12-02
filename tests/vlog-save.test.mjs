import assert from 'node:assert/strict';
import test from 'node:test';
import { createVlogStore } from '../src/utils/vlog-timeline.ts';

process.env.TZ = 'America/Los_Angeles';
const clip = (id, capturedAt, extra = {}) => ({ id, capturedAt, uri: `${id}.mp4`, author: 'You', caption: '', ...extra });
function memoryStore(initial = []) {
  let posts = structuredClone(initial);
  let retained = 0;
  const removedFiles = [];
  const store = createVlogStore(
    async () => structuredClone(posts),
    async next => { posts = structuredClone(next); },
    uri => removedFiles.push(uri),
  );
  return {
    add: post => store.save(post.capturedAt, async () => { retained++; return post; }),
    posts: () => posts,
    retained: () => retained,
    updateCaption: store.updateCaption,
    remove: store.remove,
    removedFiles: () => removedFiles,
  };
}

test('multiple clips in the same hour are retained', async () => {
  const store = memoryStore();
  assert.equal((await store.add(clip('first', '2026-10-19T13:01:00-07:00'))).saved, true);
  assert.equal((await store.add(clip('second', '2026-10-19T13:59:59-07:00'))).saved, true);
  assert.equal(store.retained(), 2);
  assert.deepEqual(store.posts().map(post => post.id), ['second', 'first']);
});

test('the next hour and the same hour on a different day remain available', async () => {
  const store = memoryStore([clip('first', '2026-10-19T13:01:00-07:00')]);
  assert.equal((await store.add(clip('next-hour', '2026-10-19T14:00:00-07:00'))).saved, true);
  assert.equal((await store.add(clip('next-day', '2026-10-20T13:01:00-07:00'))).saved, true);
  assert.equal(store.posts().length, 3);
});

test('old group-tagged clips count toward the four daily personal slots', async () => {
  const store = memoryStore([clip('legacy', '2026-10-19T13:05:00-07:00', { groupId: 'weekend' })]);
  assert.equal((await store.add(clip('personal', '2026-10-19T13:30:00-07:00'))).saved, true);
  assert.equal(store.retained(), 1);
  assert.deepEqual(store.posts().map(post => post.id), ['personal', 'legacy']);
});

test('simultaneous Add attempts preserve all clips until the daily limit', async () => {
  const store = memoryStore();
  const results = await Promise.all([
    store.add(clip('first', '2026-10-19T13:10:00-07:00')),
    store.add(clip('second', '2026-10-19T13:11:00-07:00')),
  ]);
  assert.deepEqual(results.map(result => result.saved), [true, true]);
  assert.equal(store.retained(), 2);
  assert.deepEqual(store.posts().map(post => post.id), ['second', 'first']);
});

test('the fifth clip on a local day replaces the oldest slot', async () => {
  const store = memoryStore([
    clip('one', '2026-10-19T09:00:00-07:00'),
    clip('two', '2026-10-19T10:00:00-07:00'),
    clip('three', '2026-10-19T11:00:00-07:00'),
    clip('four', '2026-10-19T12:00:00-07:00'),
  ]);
  assert.equal((await store.add(clip('five', '2026-10-19T13:00:00-07:00'))).saved, true);
  assert.deepEqual(store.posts().map(post => post.id), ['five', 'two', 'three', 'four']);
  assert.deepEqual(store.removedFiles(), ['one.mp4']);
});

test('a storage failure does not consume a daily slot or block the next save', async () => {
  let posts = [];
  let failWrite = true;
  const { save } = createVlogStore(async () => posts, async next => {
    if (failWrite) throw new Error('Storage unavailable');
    posts = next;
  });
  const post = clip('retry', '2026-10-19T13:10:00-07:00');
  await assert.rejects(save(post.capturedAt, async () => post), /Storage unavailable/);
  assert.equal(posts.length, 0);
  failWrite = false;
  assert.equal((await save(post.capturedAt, async () => post)).saved, true);
  assert.equal((await save(post.capturedAt, async () => post)).saved, true);
});

test('the repeated daylight-saving hour is a separate clip', async () => {
  const store = memoryStore([clip('first-1am', '2026-11-01T01:10:00-07:00')]);
  assert.equal((await store.add(clip('second-1am', '2026-11-01T01:10:00-08:00'))).saved, true);
  assert.equal(store.posts().length, 2);
});

test('caption edits preserve the video and recording hour, and can clear the caption', async () => {
  const original = clip('original', '2026-10-19T13:01:00-07:00', { caption: 'Before', groupId: 'weekend' });
  const untouched = clip('other', '2026-10-19T12:01:00-07:00');
  const store = memoryStore([original, untouched]);
  await store.updateCaption('original', '  After  ');
  assert.deepEqual(store.posts(), [{ ...original, caption: 'After' }, untouched]);
  await store.updateCaption('original', '  ');
  assert.equal(store.posts()[0].caption, '');
  assert.equal((await store.add(clip('duplicate', '2026-10-19T13:30:00-07:00'))).saved, true);
  assert.deepEqual(store.removedFiles(), []);
});

test('deleting a clip removes only its file and frees a daily slot', async () => {
  const store = memoryStore([
    clip('target', '2026-10-19T13:01:00-07:00'),
    clip('other', '2026-10-19T12:01:00-07:00'),
  ]);
  const remaining = await store.remove('target');
  assert.deepEqual(remaining.map(post => post.id), ['other']);
  assert.deepEqual(store.removedFiles(), ['target.mp4']);
  assert.equal((await store.add(clip('replacement', '2026-10-19T13:30:00-07:00'))).saved, true);
});

test('concurrent edits, deletes and Add preserve each other’s changes', async () => {
  const store = memoryStore([
    clip('edit', '2026-10-19T13:01:00-07:00'),
    clip('delete', '2026-10-19T12:01:00-07:00'),
  ]);
  await Promise.all([
    store.updateCaption('edit', 'New caption'),
    store.remove('delete'),
    store.add(clip('add', '2026-10-19T14:01:00-07:00')),
  ]);
  assert.deepEqual(store.posts().map(post => [post.id, post.caption]), [['add', ''], ['edit', 'New caption']]);
  assert.deepEqual(store.removedFiles(), ['delete.mp4']);
});

test('a failed edit or deletion preserves the saved clip and file, and allows retry', async () => {
  const original = clip('original', '2026-10-19T13:01:00-07:00', { caption: 'Before' });
  let posts = [original];
  let failWrite = true;
  const removedFiles = [];
  const store = createVlogStore(async () => posts, async next => {
    if (failWrite) throw new Error('Storage unavailable');
    posts = next;
  }, uri => {
    assert.equal(posts.length, 0, 'metadata must be committed before unlinking the file');
    removedFiles.push(uri);
  });
  await assert.rejects(store.updateCaption('original', 'After'), /Storage unavailable/);
  await assert.rejects(store.remove('original'), /Storage unavailable/);
  assert.deepEqual(posts, [original]);
  assert.deepEqual(removedFiles, []);
  failWrite = false;
  await store.remove('original');
  assert.deepEqual(posts, []);
  assert.deepEqual(removedFiles, ['original.mp4']);
});

test('stale edit attempts never recreate deleted clips, and repeated deletion is harmless', async () => {
  const store = memoryStore([clip('target', '2026-10-19T13:01:00-07:00')]);
  await store.remove('target');
  await assert.rejects(store.updateCaption('target', 'Stale caption'), /no longer available/);
  await store.remove('target');
  assert.deepEqual(store.posts(), []);
  assert.deepEqual(store.removedFiles(), ['target.mp4']);
});

test('a file referenced by another legacy clip stays until its last reference is removed', async () => {
  const store = memoryStore([
    clip('first', '2026-10-19T13:01:00-07:00', { uri: 'shared.mp4' }),
    clip('second', '2026-10-19T12:01:00-07:00', { uri: 'shared.mp4' }),
  ]);
  await store.remove('first');
  assert.deepEqual(store.removedFiles(), []);
  await store.remove('second');
  assert.deepEqual(store.removedFiles(), ['shared.mp4']);
});
