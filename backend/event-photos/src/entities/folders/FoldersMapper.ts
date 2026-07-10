import dayjs from 'dayjs';
import { Folder } from './models';

export class FoldersMapper {
  fromDBRow(row: any): Folder {
    return {
      folderId: row.folder_id,
      eventId: row.event_id,
      name: row.name,
      createdDate: dayjs(row.created_date).toISOString(),
      lastModified: dayjs(row.last_modified).toISOString(),
      photoCount: row.photo_count !== undefined ? parseInt(row.photo_count, 10) : 0,
    };
  }
}
