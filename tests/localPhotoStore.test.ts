import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLocalPhotos, saveLocalPhotos } from '../services/localPhotoStore.ts';

test('photo bytes, edits, tags and deletion survive database reopen; a failed save preserves the library', async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  const photo = { id: 'fixture', url, title: 'Original', description: '', tags: [], timestamp: 1, comments: [] };
  await saveLocalPhotos([photo]);
  URL.revokeObjectURL(url);
  let saved = await loadLocalPhotos();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].mimeType, 'image/png');
  assert.deepEqual(new Uint8Array(await (await fetch(saved[0].url)).arrayBuffer()), bytes);
  await saveLocalPhotos([{ ...saved[0], title: 'Edited', tags: ['光'], userDescription: 'My notes' }]);
  saved.forEach(p => URL.revokeObjectURL(p.url));
  saved = await loadLocalPhotos();
  assert.equal(saved[0].title, 'Edited');
  assert.deepEqual(saved[0].tags, ['光']);
  assert.equal(saved[0].userDescription, 'My notes');
  await assert.rejects(saveLocalPhotos([{ ...saved[0], url: 'blob:missing-image' }]));
  const afterFailure = await loadLocalPhotos();
  assert.equal(afterFailure[0].title, 'Edited');
  await saveLocalPhotos([]);
  assert.deepEqual(await loadLocalPhotos(), []);
  [...saved, ...afterFailure].forEach(p => URL.revokeObjectURL(p.url));
});
