import { Pool } from 'postgresql-client';
import { BaseDatasource } from '../../datasource/BaseDatasource';
import { FoldersMapper } from './FoldersMapper';
import { Folder, FolderQueryOptions } from './models';
import { DuplicateFolderNameError } from './errors';
import { v4 } from 'uuid';
import { PageInfo, PageResult } from '../../models/types';

const UNIQUE_VIOLATION_CODE = '23505';

const SORT_COLUMNS_BY_FIELD: Record<string, string> = {
  name: 'name',
  createdDate: 'created_date',
};

export class FoldersDatasource extends BaseDatasource {
  private mapper: FoldersMapper;
  constructor(pool: Pool) {
    super(pool);
    this.mapper = new FoldersMapper();
  }

  async createFolder(eventId: string, name: string): Promise<Folder> {
    const trimmedName = name.trim();
    const folderId = v4();
    const query = `
      INSERT INTO event_folders (folder_id, event_id, name, created_date, last_modified)
      VALUES ($1::varchar, $2::varchar, $3::varchar, now(), now())
      RETURNING *
    `;
    try {
      const results = await this.execQuery(query, [folderId, eventId, trimmedName]);
      return this.mapper.fromDBRow(results[0]);
    } catch (err: any) {
      if (err?.code === UNIQUE_VIOLATION_CODE) {
        throw new DuplicateFolderNameError(trimmedName);
      }
      throw err;
    }
  }

  async updateFolder(folderId: string, name: string): Promise<Folder> {
    const trimmedName = name.trim();
    const query = `
      UPDATE event_folders
      SET name = $1::varchar, last_modified = now()
      WHERE folder_id = $2::varchar
      RETURNING *
    `;
    try {
      const results = await this.execQuery(query, [trimmedName, folderId]);
      return this.mapper.fromDBRow(results[0]);
    } catch (err: any) {
      if (err?.code === UNIQUE_VIOLATION_CODE) {
        throw new DuplicateFolderNameError(trimmedName);
      }
      throw err;
    }
  }

  async deleteFolder(folderId: string): Promise<void> {
    await this.execQuery(`DELETE FROM photo_folders WHERE folder_id = $1::varchar`, [folderId]);
    await this.execQuery(`DELETE FROM event_folders WHERE folder_id = $1::varchar`, [folderId]);
  }

  async getFolderById(folderId: string): Promise<Folder | null> {
    const query = `SELECT * FROM event_folders WHERE folder_id = $1::varchar`;
    const results = await this.execQuery(query, [folderId]);
    if (results.length === 0) {
      return null;
    }
    return this.mapper.fromDBRow(results[0]);
  }

  async getFolders(
    eventId: string,
    pageInfo: PageInfo,
    options: FolderQueryOptions = {}
  ): Promise<PageResult<Folder>> {
    const sortColumn = SORT_COLUMNS_BY_FIELD[options.sortField || 'name'] || 'name';
    const sortDirection = options.sortDirection === 'desc' ? 'DESC' : 'ASC';

    const params: any[] = [eventId];
    let whereClause = `WHERE ef.event_id = $1::varchar`;
    if (options.name) {
      params.push(`%${options.name}%`);
      whereClause += ` AND ef.name ILIKE $${params.length}`;
    }

    const countQuery = `SELECT COUNT(*) as count FROM event_folders ef ${whereClause}`;
    const countResults = await this.execQuery(countQuery, params);
    const totalCount = parseInt(countResults[0].count, 10);

    const query = `
      SELECT ef.*, COUNT(pf.photo_id) as photo_count
      FROM event_folders ef
      LEFT JOIN photo_folders pf ON pf.folder_id = ef.folder_id
      ${whereClause}
      GROUP BY ef.folder_id
      ORDER BY ${sortColumn === 'name' ? 'ef.name' : 'ef.created_date'} ${sortDirection}
      LIMIT $${params.length + 1}
      OFFSET $${params.length + 2}
    `;
    const results = await this.execQuery(query, [
      ...params,
      pageInfo.pageSize,
      pageInfo.page * pageInfo.pageSize,
    ]);
    return {
      ...pageInfo,
      total: totalCount,
      data: results.map((row) => this.mapper.fromDBRow(row)),
    };
  }

  async assignPhotosToFolder(folderId: string, photoIds: string[]): Promise<void> {
    const query = `
      INSERT INTO photo_folders (association_id, photo_id, folder_id, created_date)
      VALUES ($1::varchar, $2::varchar, $3::varchar, now())
      ON CONFLICT (photo_id) DO UPDATE SET folder_id = excluded.folder_id, created_date = now()
    `;
    for (const photoId of photoIds) {
      await this.execQuery(query, [v4(), photoId, folderId]);
    }
  }

  async unassignPhotos(photoIds: string[]): Promise<void> {
    if (photoIds.length === 0) {
      return;
    }
    const query = `DELETE FROM photo_folders WHERE photo_id = ANY($1::varchar[])`;
    await this.execQuery(query, [photoIds]);
  }

  async getFolderIdsForPhotos(photoIds: string[]): Promise<Record<string, string>> {
    if (photoIds.length === 0) {
      return {};
    }
    const query = `SELECT photo_id, folder_id FROM photo_folders WHERE photo_id = ANY($1::varchar[])`;
    const results = await this.execQuery(query, [photoIds]);
    const map: Record<string, string> = {};
    for (const row of results) {
      map[row.photo_id] = row.folder_id;
    }
    return map;
  }
}
