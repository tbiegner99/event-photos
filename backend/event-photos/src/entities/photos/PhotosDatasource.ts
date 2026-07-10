import { Pool } from 'postgresql-client';
import { BaseDatasource } from '../../datasource/BaseDatasource';

import { PhotosMapper } from './PhotosMapper';
import { Photo, PhotoFilter } from './models';
import { Storage } from '@google-cloud/storage';
import generateThumbnail from 'image-thumbnail';
import { CommonFilter, PageInfo, PageResult } from '../../models/types';
import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import { Readable, Writable } from 'stream';
import { v4 } from 'uuid';

export class PhotosDatsource extends BaseDatasource {
  private mapper: PhotosMapper;
  private storage: Storage;
  constructor(pool: Pool, storage: Storage) {
    super(pool);
    this.mapper = new PhotosMapper();
    this.storage = storage;
  }
  async generatePhotoThumbnail(photoData: Buffer): Promise<Buffer> {
    const res = await generateThumbnail(photoData, {
      width: 200,
      height: 200,
      responseType: 'buffer',
      withMetaData: true,
      jpegOptions: { force: true, quality: 100 },
    } as any); //looks like the type definition is out of date to the doc
    return res as Buffer;
  }

  async generateVideoThumbnail(videoData: Buffer): Promise<Buffer> {
    const uuid = v4();
    const tmpFile = `/tmp/${uuid}`;
    const tmpOutput = `/tmp/${uuid}.gif`;
    fs.writeFileSync(tmpFile, videoData);
    try {
      const output = await new Promise<Buffer>((resolve, reject) => {
        try {
          ffmpeg(tmpFile)
            .setStartTime(0)
            .setDuration(5)
            .fps(4)
            .size('200x200')
            .autopad()
            .format('gif')
            .output(tmpOutput)
            .on('end', () => {
              const outputBuffer = fs.readFileSync(tmpOutput);
              resolve(outputBuffer);
            })
            .on('error', (err) => {
              reject(err);
            })
            .run();
        } catch (err) {
          reject(err);
        }
      });
      return output;
    } finally {
      fs.rmSync(tmpFile);
      fs.rmSync(tmpOutput);
    }
  }

  async storePhoto(photo: Photo) {
    if (!photo.photoData) {
      throw new Error('Missing photo data');
    }
    if (!process.env.GOOGLE_BUCKET_NAME) {
      throw new Error('Missing bucket name');
    }
    const photoUrl = `events/${photo.eventId}/${photo.role}/photos/${photo.photoId}`;
    if (photo.contentType.startsWith('image/')) {
      const thumbnailUrl = `events/${photo.eventId}/${photo.role}/thumbnails/${photo.photoId}`;
      const thumbnailData = await this.generatePhotoThumbnail(photo.photoData);
      await this.storage
        .bucket(process.env.GOOGLE_BUCKET_NAME)
        .file(thumbnailUrl)
        .save(thumbnailData, {
          metadata: { contentType: 'image/jpeg' },
        });
    } else {
      const thumbnailUrl = `events/${photo.eventId}/${photo.role}/thumbnails/${photo.photoId}`;
      const thumbnailData = await this.generateVideoThumbnail(photo.photoData);
      await this.storage
        .bucket(process.env.GOOGLE_BUCKET_NAME)
        .file(thumbnailUrl)
        .save(thumbnailData, {
          metadata: { contentType: 'image/gif' },
        });
    }
    await this.storage
      .bucket(process.env.GOOGLE_BUCKET_NAME)
      .file(photoUrl)
      .save(photo.photoData, {
        metadata: { contentType: photo.contentType },
      });
  }

  async upsertPhoto(photo: Photo): Promise<Photo> {
    const query = `
        INSERT INTO event_photos (event_id, photo_id, role, name, size, content_type, author, author_name, created_date, last_modified, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(), now(), $9)
        ON CONFLICT (photo_id) DO UPDATE
        SET role = $3, 
            name = $4, 
            author = $7,
            author_name = $8, 
             metadata = $9,
            last_modified = NOW()
        RETURNING *;
        `;
    if (photo.photoData) {
      await this.storePhoto(photo);
    }

    const values = [
      photo.eventId,
      photo.photoId,
      photo.role,
      photo.name,
      photo.size,
      photo.contentType,
      photo.author,
      photo.authorName,
      photo.metadata,
    ];
    const results = await this.execQuery(query, values);
    return this.mapper.fromDBRow(results[0]);
  }

  getPhotoReadStream(options: { eventId: string; photoId: string; role: string }): Readable {
    if (!process.env.GOOGLE_BUCKET_NAME) {
      throw new Error('Missing bucket name');
    }
    const url = `events/${options.eventId}/${options.role}/photos/${options.photoId}`;
    return this.storage.bucket(process.env.GOOGLE_BUCKET_NAME).file(url).createReadStream();
  }

  async photoObjectExists(objectPath: string): Promise<[boolean]> {
    if (!process.env.GOOGLE_BUCKET_NAME) {
      throw new Error('Missing bucket name');
    }
    return this.storage.bucket(process.env.GOOGLE_BUCKET_NAME).file(objectPath).exists();
  }

  async getAllPhotosForEvent(eventId: string): Promise<Photo[]> {
    const PAGE_SIZE = 100;
    const photos: Photo[] = [];
    let page = 0;
    for (;;) {
      const result = await this.getPhotos({ eventId }, { page, pageSize: PAGE_SIZE });
      photos.push(...result.data);
      if (result.data.length < PAGE_SIZE) {
        break;
      }
      page += 1;
    }
    return photos;
  }

  private async loadPhotoDataFromUrl(photoUrl: string): Promise<Buffer> {
    if (!process.env.GOOGLE_BUCKET_NAME) {
      throw new Error('Missing bucket name');
    }

    const response = await this.storage
      .bucket(process.env.GOOGLE_BUCKET_NAME)
      .file(photoUrl)
      .download();
    return response[0];
  }

  async loadPhotoData(options: {
    eventId: string;
    photoId: string;
    role: string;
    isThumbnail: boolean;
  }): Promise<Buffer> {
    const url = `events/${options.eventId}/${options.role}/${
      options.isThumbnail ? 'thumbnails' : 'photos'
    }/${options.photoId}`;
    return await this.loadPhotoDataFromUrl(url);
  }

  async getPhotoById(photoId: string): Promise<Photo> {
    const query = `
      SELECT event_photos.*, pf.folder_id as folder_id, ef.name as folder_name
      FROM event_photos
      LEFT JOIN photo_folders pf ON pf.photo_id = event_photos.photo_id
      LEFT JOIN event_folders ef ON ef.folder_id = pf.folder_id
      WHERE event_photos.photo_id = $1::varchar
    `;
    const results = await this.execQuery(query, [photoId]);
    return this.mapper.fromDBRow(results[0]);
  }

  async getPhotos(filter: PhotoFilter, pageInfo: PageInfo): Promise<PageResult<Photo>> {
    const joinClause = `
      LEFT JOIN photo_folders pf ON pf.photo_id = event_photos.photo_id
      LEFT JOIN event_folders ef ON ef.folder_id = pf.folder_id
    `;
    const whereClause = `WHERE
    ($1::timestamp IS NULL OR event_photos.created_date > $1::timestamp) AND
    ($2::timestamp IS NULL OR event_photos.created_date <= $2::timestamp) AND
    ($3::varchar IS NULL OR event_photos.role = $3::varchar) AND
    ($4::varchar IS NULL OR event_photos.content_type LIKE $4::varchar || '%') AND
    ( event_photos.event_id = $5::varchar) AND
    ($6::varchar IS NULL OR event_photos.metadata->'keywords' ? $6::varchar) AND
    ($7::varchar IS NULL OR event_photos.author_name = $7::varchar) AND
    ($8::varchar IS NULL OR pf.folder_id = $8::varchar) `;
    const orderClause = `ORDER BY event_photos.created_date DESC`;
    const countQuery = `SELECT COUNT(*) as count FROM event_photos ${joinClause} ${whereClause}`;
    const filterParams = [
      filter.startDate,
      filter.endDate,
      filter.role,
      filter.type,
      filter.eventId,
      filter.tag,
      filter.author,
      filter.folderId,
    ];
    const countResults = await this.execQuery(countQuery, filterParams);
    const totalCount = parseInt(countResults[0].count, 10);
    const query = `SELECT event_photos.*, pf.folder_id as folder_id, ef.name as folder_name FROM event_photos ${joinClause} ${whereClause} ${orderClause}
    LIMIT $9
    OFFSET $10`;
    const results = await this.execQuery(query, [
      ...filterParams,
      pageInfo.pageSize,
      pageInfo.page * pageInfo.pageSize,
    ]);
    const photos = results.map((row) => this.mapper.fromDBRow(row));
    const data = photos.map((photo) => {
      const isImage = photo.contentType.startsWith('image/');
      return {
        ...photo,
        thumbnailUrl: `${process.env.GOOGLE_BUCKET_PUBLIC_URL}/events/${photo.eventId}/${photo.role}/thumbnails/${photo.photoId}`,

        url: `${process.env.GOOGLE_BUCKET_PUBLIC_URL}/events/${photo.eventId}/${photo.role}/photos/${photo.photoId}`,
      };
    });
    return {
      ...pageInfo,
      total: totalCount,
      data,
    };
  }

  async getUniqueTags(eventId: string): Promise<string[]> {
    const query = `select distinct jsonb_array_elements(metadata->'keywords') as tag from event_photos where event_id = $1::varchar`;
    const results = await this.execQuery(query, [eventId]);
    return results.map((row) => row.tag);
  }

  async getUniquePeople(eventId: string): Promise<string[]> {
    const query = `select distinct jsonb_array_elements(metadata->'people') as people from event_photos where event_id = $1::varchar`;
    const results = await this.execQuery(query, [eventId]);
    return results.map((row) => row.people);
  }

  async getUniqueAuthors(eventId: string): Promise<string[]> {
    const query = `select distinct author_name from event_photos where event_id = $1::varchar and author_name is not null and author_name != ''`;
    const results = await this.execQuery(query, [eventId]);
    return results.map((row) => row.author_name);
  }

  async bulkAddTags(eventId: string, photoIds: string[], tags: string[]): Promise<void> {
    if (photoIds.length === 0 || tags.length === 0) {
      return;
    }
    const query = `
      UPDATE event_photos
      SET metadata = jsonb_set(
        coalesce(metadata, '{}'::jsonb),
        '{keywords}',
        (
          SELECT coalesce(jsonb_agg(DISTINCT kw), '[]'::jsonb)
          FROM jsonb_array_elements_text(coalesce(metadata->'keywords', '[]'::jsonb) || $3::jsonb) AS kw
        )
      ),
      last_modified = now()
      WHERE event_id = $1::varchar AND photo_id = ANY($2::varchar[])
    `;
    await this.execQuery(query, [eventId, photoIds, JSON.stringify(tags)]);
  }

  async bulkUpdateAuthor(eventId: string, photoIds: string[], authorName: string): Promise<void> {
    if (photoIds.length === 0) {
      return;
    }
    const query = `
      UPDATE event_photos
      SET author_name = $3::varchar, last_modified = now()
      WHERE event_id = $1::varchar AND photo_id = ANY($2::varchar[])
    `;
    await this.execQuery(query, [eventId, photoIds, authorName]);
  }

  async getPhotosByIds(eventId: string, photoIds: string[]): Promise<Photo[]> {
    if (photoIds.length === 0) {
      return [];
    }
    const query = `SELECT * FROM event_photos WHERE event_id = $1::varchar AND photo_id = ANY($2::varchar[])`;
    const results = await this.execQuery(query, [eventId, photoIds]);
    return results.map((row) => this.mapper.fromDBRow(row));
  }

  async deletePhotos(eventId: string, photoIds: string[]): Promise<void> {
    if (photoIds.length === 0) {
      return;
    }
    if (!process.env.GOOGLE_BUCKET_NAME) {
      throw new Error('Missing bucket name');
    }
    const photos = await this.getPhotosByIds(eventId, photoIds);
    const bucket = this.storage.bucket(process.env.GOOGLE_BUCKET_NAME);
    await Promise.all(
      photos.map(async (photo) => {
        const photoPath = `events/${photo.eventId}/${photo.role}/photos/${photo.photoId}`;
        const thumbnailPath = `events/${photo.eventId}/${photo.role}/thumbnails/${photo.photoId}`;
        await Promise.allSettled([
          bucket.file(photoPath).delete({ ignoreNotFound: true }),
          bucket.file(thumbnailPath).delete({ ignoreNotFound: true }),
        ]);
      })
    );
    const query = `DELETE FROM event_photos WHERE event_id = $1::varchar AND photo_id = ANY($2::varchar[])`;
    await this.execQuery(query, [eventId, photoIds]);
  }
}
