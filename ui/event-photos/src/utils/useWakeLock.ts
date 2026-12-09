import React from 'react';

/**
 * Keeps the screen on while `active` is true. Phones suspend a page when the screen locks, which
 * would stall an upload. Browsers release the lock when the tab is hidden, so it is re-requested
 * when the tab comes back. A no-op where the Wake Lock API isn't available.
 */
export const useWakeLock = (active: boolean) => {
    React.useEffect(() => {
        const wakeLock = (navigator as any).wakeLock;
        if (!active || !wakeLock?.request) {
            return undefined;
        }
        let sentinel: any = null;
        let cancelled = false;
        const acquire = async () => {
            try {
                const lock = await wakeLock.request('screen');
                if (cancelled) {
                    lock.release();
                } else {
                    sentinel = lock;
                }
            } catch (err) {
                // denied (e.g. low battery); uploading still works, the screen just may lock
            }
        };
        const onVisible = () => {
            if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
                acquire();
            }
        };
        acquire();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisible);
            sentinel?.release().catch(() => {});
        };
    }, [active]);
};
