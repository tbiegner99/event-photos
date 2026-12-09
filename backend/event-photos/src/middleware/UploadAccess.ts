import { NextFunction, Response } from 'express';
import { SessionRequest } from 'supertokens-node/framework/express';
import UserRoles from 'supertokens-node/recipe/userroles';
import { HTTPStatus, Roles } from '../utils/constants';

/** Event config flag: when true only this event's admins may add photos/folders or edit metadata. */
export const ADMIN_ONLY_UPLOADS_KEY = 'adminOnlyUploads';

/** System/events admins manage every event; an event manager only the event in their role. */
export const canManageEvent = (roles: string[] | undefined, eventId: string): boolean =>
  (roles || []).some(
    (role) =>
      role === Roles.SYSTEM_ADMIN ||
      role === Roles.EVENTS_ADMIN ||
      role === `event_manager:${eventId}`
  );

export const isAdminOnly = (event: { config?: any } | null | undefined): boolean =>
  event?.config?.[ADMIN_ONLY_UPLOADS_KEY] === true;

type EventLookup = (eventId: string) => Promise<{ config?: any } | null>;

/**
 * Guards the public write routes. Must run after verifySession({ sessionRequired: false }).
 * Open events stay open to anonymous users; restricted ones need a signed-in event admin.
 */
export const requireUploadAccess =
  (getEvent: EventLookup) =>
  async (req: SessionRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { eventId } = req.params;
      const event = await getEvent(eventId);
      if (!event) {
        res.status(HTTPStatus.NOT_FOUND).json({ message: 'Event not found' });
        return;
      }
      if (!isAdminOnly(event)) {
        next();
        return;
      }
      if (!req.session) {
        res
          .status(HTTPStatus.UNAUTHORIZED)
          .json({ code: 'login_required', message: 'Only event admins can change this event' });
        return;
      }
      const roles = await req.session.getClaimValue(UserRoles.UserRoleClaim);
      if (!canManageEvent(roles, eventId)) {
        res
          .status(HTTPStatus.FORBIDDEN)
          .json({ code: 'forbidden', message: 'Only event admins can change this event' });
        return;
      }
      next();
    } catch (e) {
      next(e);
    }
  };
