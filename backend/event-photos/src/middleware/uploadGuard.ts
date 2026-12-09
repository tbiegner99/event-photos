import { verifySession } from 'supertokens-node/recipe/session/framework/express';
import { datasources } from '../dependencies';
import { requireUploadAccess } from './UploadAccess';

/** Optional session + the event's "admins only" check, for the public routes that write. */
export const uploadGuard = [
  verifySession({ sessionRequired: false }),
  requireUploadAccess((eventId) => datasources.events.getEventById(eventId)),
];
