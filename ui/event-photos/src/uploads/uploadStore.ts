/**
 * Browser-side record of uploads that have not finished, so they can be resumed after the page
 * is reloaded or the browser kills the tab (common on phones). Everything here is best-effort:
 * if IndexedDB is unavailable or full, uploading still works, it just can't be resumed later.
 *
 * Stores:
 *  - uploads:    one entry per unfinished photo/video (state only)
 *  - blobs:      the bytes for camera captures, which can't be re-picked from disk
 *  - recordings, chunks: an in-progress camera recording, written a chunk at a time
 */

export interface StoredUpload {
    photoId: string;
    eventId: string;
    name: string;
    contentType: string;
    size: number;
    /** File.lastModified, used to recognise the file when the user re-picks it */
    lastModified?: number;
    metadata: any;
    author?: string;
    authorName?: string;
    folderId?: string;
    /** picker files must be selected again; camera captures are kept in the browser */
    source: 'picker' | 'camera';
    /** bytes live in the recording's chunks instead of the blobs store */
    blobFromRecording?: boolean;
    createdAt: number;
}

export interface RecordingMeta {
    id: string;
    eventId: string;
    mimeType: string;
    startedAt: number;
}

const DB_NAME = 'event-photos-uploads';
const DB_VERSION = 1;
/** Matches how long a storage upload session stays valid */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

let dbPromise: Promise<IDBDatabase> | null = null;

export const storageAvailable = () => typeof indexedDB !== 'undefined';

const openDb = (): Promise<IDBDatabase> => {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = () => {
                const db = request.result;
                db.createObjectStore('uploads', { keyPath: 'photoId' }).createIndex(
                    'eventId',
                    'eventId'
                );
                db.createObjectStore('blobs', { keyPath: 'photoId' });
                db.createObjectStore('recordings', { keyPath: 'id' });
                db.createObjectStore('chunks', { keyPath: ['recordingId', 'seq'] });
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        dbPromise.catch(() => {
            dbPromise = null;
        });
    }
    return dbPromise;
};

const wrap = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

/** Runs `work` in one transaction and resolves with its result once the transaction commits. */
const transact = async <T>(
    stores: string[],
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => Promise<T>
): Promise<T> => {
    const db = await openDb();
    const tx = db.transaction(stores, mode);
    const done = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
    const result = await work(tx);
    await done;
    return result;
};

const guard = async <T>(fallback: T, work: () => Promise<T>): Promise<T> => {
    if (!storageAvailable()) {
        return fallback;
    }
    try {
        return await work();
    } catch (error) {
        console.warn('Upload storage unavailable', error);
        return fallback;
    }
};

const chunkRange = (recordingId: string) =>
    IDBKeyRange.bound([recordingId, 0], [recordingId, Number.MAX_SAFE_INTEGER]);

// ---- uploads -------------------------------------------------------------------------------

/**
 * Saves (or updates) an unfinished upload. For a camera capture pass `blob`, unless a recording
 * with the same id exists: its chunks already hold the bytes, so they aren't copied again.
 */
export const putUpload = (entry: StoredUpload, blob?: Blob) =>
    guard(undefined, () =>
        transact(['uploads', 'blobs', 'recordings'], 'readwrite', async (tx) => {
            let stored = entry;
            if (blob) {
                const recording = await wrap(tx.objectStore('recordings').get(entry.photoId));
                if (recording) {
                    stored = { ...entry, blobFromRecording: true };
                } else {
                    tx.objectStore('blobs').put({ photoId: entry.photoId, blob });
                }
            }
            tx.objectStore('uploads').put(stored);
        })
    );

/** Unfinished uploads for an event; anything older than a week is dropped on the way. */
export const listUploads = (eventId: string, now = Date.now()) =>
    guard<StoredUpload[]>([], async () => {
        const all = await transact(['uploads'], 'readonly', (tx) =>
            wrap<StoredUpload[]>(tx.objectStore('uploads').index('eventId').getAll(eventId))
        );
        const expired = all.filter((entry) => now - entry.createdAt > MAX_AGE_MS);
        await Promise.all(expired.map((entry) => removeUpload(entry.photoId)));
        return all
            .filter((entry) => now - entry.createdAt <= MAX_AGE_MS)
            .sort((a, b) => a.createdAt - b.createdAt);
    });

export const getUploadBlob = (entry: StoredUpload): Promise<Blob | null> =>
    guard<Blob | null>(null, async () => {
        if (entry.blobFromRecording) {
            return assembleRecording(entry.photoId, entry.contentType);
        }
        const row = await transact(['blobs'], 'readonly', (tx) =>
            wrap<{ blob: Blob } | undefined>(tx.objectStore('blobs').get(entry.photoId))
        );
        return row?.blob || null;
    });

export const removeUpload = (photoId: string) =>
    guard(undefined, () =>
        transact(['uploads', 'blobs', 'recordings', 'chunks'], 'readwrite', async (tx) => {
            tx.objectStore('uploads').delete(photoId);
            tx.objectStore('blobs').delete(photoId);
            tx.objectStore('recordings').delete(photoId);
            tx.objectStore('chunks').delete(chunkRange(photoId));
        })
    );

export const clearEventUploads = (eventId: string) =>
    guard(undefined, async () => {
        const entries = await listUploads(eventId);
        const recordings = await transact(['recordings'], 'readonly', (tx) =>
            wrap<RecordingMeta[]>(tx.objectStore('recordings').getAll())
        );
        await Promise.all([
            ...entries.map((entry) => removeUpload(entry.photoId)),
            ...recordings.filter((r) => r.eventId === eventId).map((r) => removeUpload(r.id))
        ]);
    });

// ---- recordings ----------------------------------------------------------------------------

export const startRecordingStore = (meta: RecordingMeta) =>
    guard(undefined, () =>
        transact(['recordings'], 'readwrite', async (tx) => {
            tx.objectStore('recordings').put(meta);
        })
    );

export const appendRecordingChunk = (recordingId: string, seq: number, data: Blob) =>
    guard(undefined, () =>
        transact(['chunks'], 'readwrite', async (tx) => {
            tx.objectStore('chunks').put({ recordingId, seq, data });
        })
    );

const readChunks = (recordingId: string) =>
    transact(['chunks'], 'readonly', (tx) =>
        wrap<{ seq: number; data: Blob }[]>(
            tx.objectStore('chunks').getAll(chunkRange(recordingId))
        )
    );

export const assembleRecording = (recordingId: string, type: string): Promise<Blob | null> =>
    guard<Blob | null>(null, async () => {
        const chunks = (await readChunks(recordingId)).sort((a, b) => a.seq - b.seq);
        return chunks.length
            ? new Blob(
                  chunks.map((c) => c.data),
                  { type }
              )
            : null;
    });

/** Forgets a recording that was thrown away or has been uploaded. */
export const discardRecording = (recordingId: string) =>
    guard(undefined, () =>
        transact(['recordings', 'chunks'], 'readwrite', async (tx) => {
            tx.objectStore('recordings').delete(recordingId);
            tx.objectStore('chunks').delete(chunkRange(recordingId));
        })
    );

/**
 * Turns recordings left behind by a killed tab into unfinished uploads, so the user can still
 * send what was captured. Call once when the event page opens.
 */
export const recoverRecordings = (eventId: string) =>
    guard(undefined, async () => {
        const recordings = (
            await transact(['recordings'], 'readonly', (tx) =>
                wrap<RecordingMeta[]>(tx.objectStore('recordings').getAll())
            )
        ).filter((meta) => meta.eventId === eventId);
        const known = new Set((await listUploads(eventId)).map((entry) => entry.photoId));
        for (const meta of recordings) {
            if (known.has(meta.id)) {
                continue;
            }
            const chunks = await readChunks(meta.id);
            if (!chunks.length) {
                await discardRecording(meta.id);
                continue;
            }
            const contentType = meta.mimeType.split(';')[0] || 'video/webm';
            await putUpload({
                photoId: meta.id,
                eventId,
                name: `recording-${new Date(meta.startedAt).toISOString()}.${
                    contentType.includes('mp4') ? 'mp4' : 'webm'
                }`,
                contentType,
                size: chunks.reduce((sum, chunk) => sum + chunk.data.size, 0),
                metadata: { keywords: [], people: [] },
                source: 'camera',
                blobFromRecording: true,
                createdAt: meta.startedAt
            });
        }
    });
