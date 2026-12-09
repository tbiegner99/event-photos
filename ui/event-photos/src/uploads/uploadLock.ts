/**
 * Stops two open tabs from uploading the same photo at once (e.g. both resuming it after a
 * reload). Runs `work` and returns true, or returns false without running it when another tab
 * already holds the upload. Where the Web Locks API is missing it simply runs `work`.
 */
export const withUploadLock = async (photoId: string, work: () => Promise<void>) => {
    const locks = (typeof navigator !== 'undefined' && (navigator as any).locks) || null;
    if (!locks?.request) {
        await work();
        return true;
    }
    return locks.request(
        `event-photos-upload:${photoId}`,
        { ifAvailable: true },
        async (lock: any) => {
            if (!lock) {
                return false;
            }
            await work();
            return true;
        }
    ) as Promise<boolean>;
};
