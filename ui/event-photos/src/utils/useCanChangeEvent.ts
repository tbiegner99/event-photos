import Session from 'supertokens-auth-react/recipe/session';
import { UserRoleClaim } from 'supertokens-auth-react/recipe/userroles';

/** Mirrors the backend: admins manage every event, an event manager only their own. */
export const canManageEvent = (roles: string[] | undefined | null, eventId: string): boolean =>
    (roles || []).some(
        (role) =>
            role === 'system_admin' ||
            role === 'events_admin' ||
            role === `event_manager:${eventId}`
    );

/**
 * Whether the current visitor may upload photos and edit metadata. Always true for events that
 * allow everyone; for "admins only" events, true only for a signed-in admin of that event.
 * (The server enforces this too — this just keeps the UI from offering what will be refused.)
 */
export const useCanChangeEvent = (eventId: string, config?: { adminOnlyUploads?: boolean }) => {
    const claim = Session.useClaimValue(UserRoleClaim);
    if (config?.adminOnlyUploads !== true) {
        return true;
    }
    if (claim.loading) {
        return false;
    }
    return claim.doesSessionExist && canManageEvent(claim.value, eventId);
};
