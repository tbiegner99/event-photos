import express from 'express';
import { uploadGuard } from '../../middleware/uploadGuard';
import { controllers } from '../../dependencies';
import { requireRoles } from '../../middleware/RequireRoles';
import { Roles } from '../../utils/constants';

const secureRouter = express.Router();

const ADMIN_ROLES = [Roles.SYSTEM_ADMIN, Roles.EVENTS_ADMIN, Roles.EVENT_MANAGER];

secureRouter.get(
  '/event/:eventId/folders',
  requireRoles(ADMIN_ROLES),
  controllers.folders.getFolders.bind(controllers.folders)
);
secureRouter.post(
  '/event/:eventId/folders',
  requireRoles(ADMIN_ROLES),
  controllers.folders.createFolder.bind(controllers.folders)
);
secureRouter.put(
  '/event/:eventId/folders/:folderId',
  requireRoles(ADMIN_ROLES),
  controllers.folders.updateFolder.bind(controllers.folders)
);
secureRouter.delete(
  '/event/:eventId/folders/:folderId',
  requireRoles(ADMIN_ROLES),
  controllers.folders.deleteFolder.bind(controllers.folders)
);
secureRouter.post(
  '/event/:eventId/photos/bulk/folder',
  requireRoles(ADMIN_ROLES),
  controllers.folders.assignPhotosToFolder.bind(controllers.folders)
);
secureRouter.post(
  '/event/:eventId/photos/bulk/folder/unassign',
  requireRoles(ADMIN_ROLES),
  controllers.folders.unassignPhotos.bind(controllers.folders)
);

const publicRouter = express.Router();

publicRouter.get(
  '/events/:eventId/folders',
  controllers.folders.getFoldersPublic.bind(controllers.folders)
);
publicRouter.post(
  '/events/:eventId/folders',
  ...uploadGuard,
  controllers.folders.createFolderPublic.bind(controllers.folders)
);

export const foldersSecureRouter = secureRouter;
export const foldersPublicRouter = publicRouter;
