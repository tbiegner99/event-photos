import { Pool } from 'postgresql-client';
import { Storage } from '@google-cloud/storage';
import { PhotosDatsource } from '../entities/photos/PhotosDatasource';

type Mode = 'fix' | 'rollback' | 'purge-backups';

function parseArgs(): { eventId: string; mode: Mode } {
  const args = process.argv.slice(2);
  const eventIdArg = args.find((a) => a.startsWith('--eventId='));
  const modeArg = args.find((a) => a.startsWith('--mode='));

  const eventId = eventIdArg?.split('=')[1];
  const mode = (modeArg?.split('=')[1] || 'fix') as Mode;

  if (!eventId) {
    throw new Error('Missing required --eventId=<id> argument');
  }
  if (!['fix', 'rollback', 'purge-backups'].includes(mode)) {
    throw new Error(`Invalid --mode=${mode}. Must be one of fix, rollback, purge-backups`);
  }
  return { eventId, mode };
}

function thumbnailPath(eventId: string, role: string, photoId: string): string {
  return `events/${eventId}/${role}/thumbnails/${photoId}`;
}

function backupPath(eventId: string, role: string, photoId: string): string {
  return `events/${eventId}/${role}/thumbnails-backup/${photoId}`;
}

function photoPath(eventId: string, role: string, photoId: string): string {
  return `events/${eventId}/${role}/photos/${photoId}`;
}

async function fixPhoto(
  storage: Storage,
  photosDatasource: PhotosDatsource,
  bucketName: string,
  eventId: string,
  role: string,
  photoId: string
): Promise<void> {
  const bucket = storage.bucket(bucketName);
  const thumbFile = bucket.file(thumbnailPath(eventId, role, photoId));
  const backupFile = bucket.file(backupPath(eventId, role, photoId));

  const [backupExists] = await backupFile.exists();
  if (!backupExists) {
    const [thumbExists] = await thumbFile.exists();
    if (thumbExists) {
      await thumbFile.copy(backupFile);
    }
  }

  const [photoData] = await bucket.file(photoPath(eventId, role, photoId)).download();
  const newThumbnail = await photosDatasource.generatePhotoThumbnail(photoData);
  await thumbFile.save(newThumbnail, { metadata: { contentType: 'image/jpeg' } });
}

async function rollbackPhoto(
  storage: Storage,
  bucketName: string,
  eventId: string,
  role: string,
  photoId: string
): Promise<boolean> {
  const bucket = storage.bucket(bucketName);
  const backupFile = bucket.file(backupPath(eventId, role, photoId));
  const [backupExists] = await backupFile.exists();
  if (!backupExists) {
    return false;
  }
  await backupFile.copy(bucket.file(thumbnailPath(eventId, role, photoId)));
  return true;
}

async function purgeBackup(
  storage: Storage,
  bucketName: string,
  eventId: string,
  role: string,
  photoId: string
): Promise<boolean> {
  const bucket = storage.bucket(bucketName);
  const backupFile = bucket.file(backupPath(eventId, role, photoId));
  const [backupExists] = await backupFile.exists();
  if (!backupExists) {
    return false;
  }
  await backupFile.delete();
  return true;
}

async function main() {
  const { eventId, mode } = parseArgs();
  const bucketName = process.env.GOOGLE_BUCKET_NAME;
  if (!bucketName) {
    throw new Error('Missing GOOGLE_BUCKET_NAME env var');
  }

  const pool = new Pool({
    host: process.env.DATABASE_URL,
    port: Number.parseInt(process.env.DATABASE_PORT || ''),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_SCHEMA,
    min: 1,
    max: 5,
    idleTimeoutMillis: 15000,
  });
  const storage = new Storage({
    projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
    keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  });
  const photosDatasource = new PhotosDatsource(pool, storage);

  const PAGE_SIZE = 100;
  const rows: { photo_id: string; role: string }[] = [];
  let offset = 0;
  for (;;) {
    const result = await pool.query(
      `SELECT photo_id, role FROM event_photos WHERE event_id = $1::varchar AND content_type LIKE 'image/%' ORDER BY photo_id LIMIT $2 OFFSET $3`,
      { params: [eventId, PAGE_SIZE, offset], objectRows: true }
    );
    const page = (result.rows || []) as { photo_id: string; role: string }[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
    offset += PAGE_SIZE;
  }

  console.log(`Found ${rows.length} image photo(s) for event ${eventId}. Mode: ${mode}`);

  let succeeded = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    const { photo_id: photoId, role } = row;
    try {
      if (mode === 'fix') {
        await fixPhoto(storage, photosDatasource, bucketName, eventId, role, photoId);
        succeeded++;
        console.log(`[fix] ${photoId}: OK`);
      } else if (mode === 'rollback') {
        const didRollback = await rollbackPhoto(storage, bucketName, eventId, role, photoId);
        if (didRollback) {
          succeeded++;
          console.log(`[rollback] ${photoId}: OK`);
        } else {
          skipped++;
          console.log(`[rollback] ${photoId}: skipped (no backup found)`);
        }
      } else {
        const didPurge = await purgeBackup(storage, bucketName, eventId, role, photoId);
        if (didPurge) {
          succeeded++;
          console.log(`[purge-backups] ${photoId}: OK`);
        } else {
          skipped++;
          console.log(`[purge-backups] ${photoId}: skipped (no backup found)`);
        }
      }
    } catch (err) {
      failed++;
      console.error(`[${mode}] ${photoId}: FAILED - ${(err as Error).message}`);
    }
  }

  console.log(`\nDone. succeeded=${succeeded} skipped=${skipped} failed=${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
