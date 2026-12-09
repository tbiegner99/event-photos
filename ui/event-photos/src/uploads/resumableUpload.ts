/**
 * Sends a Blob to a Google Cloud Storage resumable upload session in chunks, resuming from the
 * last byte storage confirmed after any failure. See
 * https://cloud.google.com/storage/docs/performing-resumable-uploads
 */

export type UploadNetworkState = 'ok' | 'retrying' | 'offline';

export interface RangeResponse {
    status: number;
    /** The `Range` response header, e.g. "bytes=0-8388607"; null when nothing is stored yet */
    range: string | null;
}

export interface RangeRequest {
    url: string;
    /** null asks the session how much it has stored, without sending data */
    body: Blob | null;
    contentRange: string;
    onProgress?: (sentBytes: number) => void;
    signal?: AbortSignal;
}

/** Resolves with the status for any HTTP response; rejects only on network failure or abort. */
export type SendRange = (request: RangeRequest) => Promise<RangeResponse>;

export class UploadSessionExpiredError extends Error {
    constructor() {
        super('The upload session expired');
        this.name = 'UploadSessionExpiredError';
    }
}

export class UploadFailedError extends Error {
    constructor(
        message: string,
        public status?: number
    ) {
        super(message);
        this.name = 'UploadFailedError';
    }
}

export const createAbortError = () => {
    const error = new Error('Upload cancelled');
    error.name = 'AbortError';
    return error;
};

export interface ResumableUploadOptions {
    url: string;
    blob: Blob;
    /** Must be a multiple of 256 KiB */
    chunkSize: number;
    onProgress?: (loadedBytes: number, totalBytes: number) => void;
    onNetworkState?: (state: UploadNetworkState) => void;
    signal?: AbortSignal;
    /** Consecutive failures tolerated before giving up. Resets whenever progress is made. */
    maxConsecutiveFailures?: number;
    send?: SendRange;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
    isOnline?: () => boolean;
    waitForOnline?: (signal?: AbortSignal) => Promise<void>;
}

const RETRYABLE_STATUSES = new Set([0, 408, 429, 500, 502, 503, 504]);

class RetryableError extends Error {}

export const parseCommittedBytes = (range: string | null): number => {
    const match = range ? /bytes=0-(\d+)/.exec(range) : null;
    return match ? Number(match[1]) + 1 : 0;
};

export const xhrSend: SendRange = ({ url, body, contentRange, onProgress, signal }) =>
    new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(createAbortError());
            return;
        }
        const xhr = new XMLHttpRequest();
        const onAbort = () => {
            xhr.abort();
            reject(createAbortError());
        };
        const cleanup = () => signal?.removeEventListener('abort', onAbort);
        signal?.addEventListener('abort', onAbort);
        xhr.open('PUT', url);
        xhr.setRequestHeader('Content-Range', contentRange);
        xhr.upload.onprogress = (event) => onProgress?.(event.loaded);
        xhr.onload = () => {
            cleanup();
            resolve({ status: xhr.status, range: xhr.getResponseHeader('Range') });
        };
        // a dropped connection is reported as status 0 so it is retried like a server error
        xhr.onerror = xhr.ontimeout = () => {
            cleanup();
            resolve({ status: 0, range: null });
        };
        xhr.send(body);
    });

const defaultSleep = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (signal?.aborted) {
            reject(createAbortError());
            return;
        }
        const onAbort = () => {
            clearTimeout(timer);
            reject(createAbortError());
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        signal?.addEventListener('abort', onAbort, { once: true });
    });

const defaultIsOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

const defaultWaitForOnline = (signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const onOnline = () => {
            window.removeEventListener('online', onOnline);
            signal?.removeEventListener('abort', onAbort);
            resolve();
        };
        const onAbort = () => {
            window.removeEventListener('online', onOnline);
            reject(createAbortError());
        };
        window.addEventListener('online', onOnline);
        signal?.addEventListener('abort', onAbort, { once: true });
    });

/** 1s, 2s, 4s ... capped at 30s, with jitter so many phones don't retry in lockstep */
export const backoffDelay = (failures: number) =>
    Math.min(30000, 1000 * 2 ** (failures - 1)) * (0.5 + Math.random() * 0.5);

export async function uploadToSession(options: ResumableUploadOptions): Promise<void> {
    const {
        url,
        blob,
        chunkSize,
        onProgress,
        onNetworkState,
        signal,
        maxConsecutiveFailures = 8,
        send = xhrSend,
        sleep = defaultSleep,
        isOnline = defaultIsOnline,
        waitForOnline = defaultWaitForOnline
    } = options;
    const total = blob.size;
    let committed = -1; // unknown until the session has been asked
    let failures = 0;
    let state: UploadNetworkState = 'ok';
    const setState = (next: UploadNetworkState) => {
        if (next !== state) {
            state = next;
            onNetworkState?.(next);
        }
    };

    /** Returns true when the upload is finished, otherwise updates `committed`. */
    const interpret = (response: RangeResponse): boolean => {
        const { status } = response;
        if (status === 200 || status === 201) {
            return true;
        }
        if (status === 308) {
            committed = parseCommittedBytes(response.range);
            return false;
        }
        if (status === 404 || status === 410) {
            throw new UploadSessionExpiredError();
        }
        if (RETRYABLE_STATUSES.has(status)) {
            throw new RetryableError(`status ${status}`);
        }
        throw new UploadFailedError(`Upload failed (${status})`, status);
    };

    for (;;) {
        if (signal?.aborted) {
            throw createAbortError();
        }
        try {
            if (committed < 0 || committed >= total) {
                // ask how much storage has; also the way to confirm a finished upload
                const status = await send({
                    url,
                    body: null,
                    contentRange: `bytes */${total}`,
                    signal
                });
                if (interpret(status)) {
                    break;
                }
                if (committed >= total) {
                    throw new RetryableError('all bytes stored but upload not finalized');
                }
                onProgress?.(committed, total);
            }
            const start = committed;
            const end = Math.min(start + chunkSize, total);
            const response = await send({
                url,
                body: blob.slice(start, end),
                contentRange: `bytes ${start}-${end - 1}/${total}`,
                onProgress: (sent) => onProgress?.(Math.min(start + sent, total), total),
                signal
            });
            if (interpret(response)) {
                break;
            }
            if (committed > start) {
                failures = 0;
            }
            onProgress?.(Math.min(committed, total), total);
            setState('ok');
        } catch (error: any) {
            if (error?.name === 'AbortError') {
                throw error;
            }
            if (!(error instanceof RetryableError) && error?.name !== 'TypeError') {
                throw error;
            }
            failures += 1;
            if (failures > maxConsecutiveFailures) {
                throw new UploadFailedError(
                    'The upload could not be completed. Check your connection.'
                );
            }
            committed = -1; // re-ask the session before sending again
            if (!isOnline()) {
                setState('offline');
                await waitForOnline(signal);
            } else {
                setState('retrying');
                await sleep(backoffDelay(failures), signal);
            }
        }
    }
    onProgress?.(total, total);
    setState('ok');
}
