import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    MAX_AGE_MS,
    StoredUpload,
    appendRecordingChunk,
    assembleRecording,
    clearEventUploads,
    discardRecording,
    getUploadBlob,
    listUploads,
    putUpload,
    recoverRecordings,
    removeUpload,
    startRecordingStore
} from './uploadStore';

const entry = (photoId: string, overrides: Partial<StoredUpload> = {}): StoredUpload => ({
    photoId,
    eventId: 'e1',
    name: `${photoId}.jpg`,
    contentType: 'image/jpeg',
    size: 3,
    metadata: { keywords: [], people: [] },
    source: 'picker',
    createdAt: Date.now(),
    ...overrides
});

const text = async (blob: Blob | null) =>
    blob ? Buffer.from(await blob.arrayBuffer()).toString() : null;

test('stores, lists per event and removes unfinished uploads', async () => {
    await putUpload(entry('a'));
    await putUpload(entry('b', { eventId: 'e2' }));
    assert.deepEqual(
        (await listUploads('e1')).map((e) => e.photoId),
        ['a']
    );
    await removeUpload('a');
    assert.deepEqual(await listUploads('e1'), []);
    await removeUpload('b');
});

test('camera captures keep their bytes so they can be resumed', async () => {
    const camera = entry('c', { source: 'camera' });
    await putUpload(camera, new Blob(['photo-bytes']));
    const [stored] = await listUploads('e1');
    assert.equal(await text(await getUploadBlob(stored)), 'photo-bytes');
    await removeUpload('c');
    assert.equal(await getUploadBlob(stored), null);
});

test('drops entries older than a week', async () => {
    await putUpload(entry('old', { createdAt: Date.now() - MAX_AGE_MS - 1000 }));
    await putUpload(entry('new'));
    assert.deepEqual(
        (await listUploads('e1')).map((e) => e.photoId),
        ['new']
    );
    await removeUpload('new');
});

test('a recording is reassembled in order and not copied again when uploaded', async () => {
    await startRecordingStore({
        id: 'r1',
        eventId: 'e1',
        mimeType: 'video/webm;codecs=vp9',
        startedAt: 1
    });
    // chunks written out of order still come back in sequence
    await appendRecordingChunk('r1', 1, new Blob(['two-']));
    await appendRecordingChunk('r1', 0, new Blob(['one-']));
    await appendRecordingChunk('r1', 2, new Blob(['three']));
    assert.equal(await text(await assembleRecording('r1', 'video/webm')), 'one-two-three');

    await putUpload(
        entry('r1', { source: 'camera', contentType: 'video/webm' }),
        new Blob(['full'])
    );
    const [stored] = await listUploads('e1');
    assert.equal(stored.blobFromRecording, true);
    assert.equal(await text(await getUploadBlob(stored)), 'one-two-three');

    await removeUpload('r1');
    assert.equal(await assembleRecording('r1', 'video/webm'), null);
});

test('recording left behind by a killed tab becomes an unfinished upload', async () => {
    await startRecordingStore({
        id: 'r2',
        eventId: 'e1',
        mimeType: 'video/mp4',
        startedAt: Date.now()
    });
    await appendRecordingChunk('r2', 0, new Blob(['abc']));
    await startRecordingStore({
        id: 'empty',
        eventId: 'e1',
        mimeType: 'video/webm',
        startedAt: Date.now()
    });

    await recoverRecordings('e1');
    const entries = await listUploads('e1');
    assert.equal(entries.length, 1);
    assert.equal(entries[0].photoId, 'r2');
    assert.equal(entries[0].contentType, 'video/mp4');
    assert.equal(entries[0].size, 3);
    assert.equal(entries[0].source, 'camera');

    // running it again does not create duplicates
    await recoverRecordings('e1');
    assert.equal((await listUploads('e1')).length, 1);
    await clearEventUploads('e1');
    assert.deepEqual(await listUploads('e1'), []);
    await discardRecording('empty');
});
