import test from 'node:test';
import assert from 'node:assert/strict';
import {
    RangeRequest,
    RangeResponse,
    UploadFailedError,
    UploadSessionExpiredError,
    parseCommittedBytes,
    uploadToSession
} from './resumableUpload';

const KiB = 256 * 1024;
const makeBlob = (bytes: number) => new Blob([new Uint8Array(bytes)]);

/** A fake storage session. `script` can fail or alter individual requests. */
const fakeSession = (
    total: number,
    options: {
        stored?: number;
        script?: (call: number, request: RangeRequest) => RangeResponse | 'network' | undefined;
    } = {}
) => {
    let stored = options.stored ?? 0;
    const requests: RangeRequest[] = [];
    const send = async (request: RangeRequest): Promise<RangeResponse> => {
        requests.push(request);
        const scripted = options.script?.(requests.length, request);
        if (scripted === 'network') {
            throw new TypeError('network down');
        }
        if (scripted) {
            return scripted;
        }
        if (request.body) {
            const match = /bytes (\d+)-(\d+)\/(\d+)/.exec(request.contentRange)!;
            assert.equal(Number(match[1]), stored, 'chunk must start at the stored offset');
            stored = Number(match[2]) + 1;
            request.onProgress?.(request.body.size);
        }
        if (stored >= total) {
            return { status: 200, range: null };
        }
        return { status: 308, range: stored ? `bytes=0-${stored - 1}` : null };
    };
    return { send, requests, stored: () => stored };
};

const fast = { sleep: async () => {}, isOnline: () => true };

test('parses the committed offset from the Range header', () => {
    assert.equal(parseCommittedBytes(null), 0);
    assert.equal(parseCommittedBytes('bytes=0-262143'), 262144);
});

test('uploads in chunks and reports progress up to the total', async () => {
    const total = 5 * KiB;
    const session = fakeSession(total);
    const progress: number[] = [];
    await uploadToSession({
        url: 'u',
        blob: makeBlob(total),
        chunkSize: 2 * KiB,
        send: session.send,
        onProgress: (loaded) => progress.push(loaded),
        ...fast
    });
    const ranges = session.requests.filter((r) => r.body).map((r) => r.contentRange);
    assert.deepEqual(ranges, [
        `bytes 0-${2 * KiB - 1}/${total}`,
        `bytes ${2 * KiB}-${4 * KiB - 1}/${total}`,
        `bytes ${4 * KiB}-${total - 1}/${total}`
    ]);
    assert.equal(progress[progress.length - 1], total);
    assert.deepEqual(
        [...progress].sort((a, b) => a - b),
        progress,
        'progress never goes backwards'
    );
});

test('asks the session first and resumes from what it already has', async () => {
    const total = 4 * KiB;
    const session = fakeSession(total, { stored: 2 * KiB });
    await uploadToSession({
        url: 'u',
        blob: makeBlob(total),
        chunkSize: 2 * KiB,
        send: session.send,
        ...fast
    });
    assert.equal(session.requests[0].body, null);
    assert.equal(session.requests[1].contentRange, `bytes ${2 * KiB}-${total - 1}/${total}`);
    assert.equal(session.requests.length, 2);
});

test('after a network failure it re-asks the session and does not resend stored bytes', async () => {
    const total = 4 * KiB;
    // request 1 = initial query, 2 = first chunk, 3 = second chunk (fails), 4 = re-query
    const session = fakeSession(total, {
        script: (call) => (call === 3 ? 'network' : undefined)
    });
    const states: string[] = [];
    await uploadToSession({
        url: 'u',
        blob: makeBlob(total),
        chunkSize: 2 * KiB,
        send: session.send,
        onNetworkState: (s) => states.push(s),
        ...fast
    });
    assert.equal(session.stored(), total);
    assert.deepEqual(states, ['retrying', 'ok']);
    assert.equal(session.requests[3].body, null, 'queried the offset before resuming');
});

test('a chunk that was only partly stored is resumed from the confirmed offset', async () => {
    const total = 4 * KiB;
    let stored = 0;
    const requests: RangeRequest[] = [];
    const send = async (request: RangeRequest): Promise<RangeResponse> => {
        requests.push(request);
        if (request.body) {
            // storage only keeps half of the first chunk, then the connection drops
            if (stored === 0) {
                stored = KiB;
                throw new TypeError('dropped');
            }
            stored = Number(/-(\d+)\//.exec(request.contentRange)![1]) + 1;
        }
        return stored >= total
            ? { status: 200, range: null }
            : { status: 308, range: stored ? `bytes=0-${stored - 1}` : null };
    };
    await uploadToSession({ url: 'u', blob: makeBlob(total), chunkSize: 2 * KiB, send, ...fast });
    const dataRanges = requests.filter((r) => r.body).map((r) => r.contentRange);
    assert.equal(dataRanges[1], `bytes ${KiB}-${3 * KiB - 1}/${total}`);
});

test('an expired session is reported so the caller can restart', async () => {
    const session = fakeSession(KiB, { script: () => ({ status: 404, range: null }) });
    await assert.rejects(
        () =>
            uploadToSession({
                url: 'u',
                blob: makeBlob(KiB),
                chunkSize: KiB,
                send: session.send,
                ...fast
            }),
        UploadSessionExpiredError
    );
});

test('a client error is not retried', async () => {
    const session = fakeSession(KiB, { script: () => ({ status: 400, range: null }) });
    await assert.rejects(
        () =>
            uploadToSession({
                url: 'u',
                blob: makeBlob(KiB),
                chunkSize: KiB,
                send: session.send,
                ...fast
            }),
        UploadFailedError
    );
    assert.equal(session.requests.length, 1);
});

test('gives up after too many consecutive failures', async () => {
    const session = fakeSession(KiB, { script: () => ({ status: 503, range: null }) });
    await assert.rejects(
        () =>
            uploadToSession({
                url: 'u',
                blob: makeBlob(KiB),
                chunkSize: KiB,
                send: session.send,
                maxConsecutiveFailures: 3,
                ...fast
            }),
        UploadFailedError
    );
    assert.equal(session.requests.length, 4);
});

test('waits for the connection to return instead of burning retries while offline', async () => {
    const total = 2 * KiB;
    const session = fakeSession(total, { script: (call) => (call === 2 ? 'network' : undefined) });
    let online = false;
    let waited = 0;
    const states: string[] = [];
    await uploadToSession({
        url: 'u',
        blob: makeBlob(total),
        chunkSize: KiB,
        send: session.send,
        isOnline: () => online,
        waitForOnline: async () => {
            waited += 1;
            online = true;
        },
        sleep: async () => {},
        maxConsecutiveFailures: 1,
        onNetworkState: (s) => states.push(s)
    });
    assert.equal(waited, 1);
    assert.deepEqual(states, ['offline', 'ok']);
    assert.equal(session.stored(), total);
});

test('cancelling stops the upload', async () => {
    const controller = new AbortController();
    const send = async (): Promise<RangeResponse> => {
        controller.abort();
        return { status: 308, range: null };
    };
    await assert.rejects(
        () =>
            uploadToSession({
                url: 'u',
                blob: makeBlob(2 * KiB),
                chunkSize: KiB,
                send,
                signal: controller.signal,
                ...fast
            }),
        { name: 'AbortError' }
    );
});
