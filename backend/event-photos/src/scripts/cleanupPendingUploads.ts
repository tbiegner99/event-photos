import { Pool } from 'postgresql-client';
import { Storage } from '@google-cloud/storage';
import { PhotosDatsource } from '../entities/photos/PhotosDatasource';

/**
 * Removes uploads that were started but never completed: the pending database row and any bytes
 * or thumbnail already in the bucket. Run it from a daily cron.
 *
 *   npm run cleanup-uploads -- --days=7            (default 7)
 *   npm run cleanup-uploads -- --days=7 --dry-run  (only list what would be removed)
 */
function parseArgs(): { days: number; dryRun: boolean } {
  const args = process.argv.slice(2);
  const daysArg = args.find((a) => a.startsWith('--days='))?.split('=')[1];
  const days = daysArg ? Number(daysArg) : 7;
  if (!Number.isFinite(days) || days < 1) {
    throw new Error('--days must be a number of at least 1');
  }
  return { days, dryRun: args.includes('--dry-run') };
}

async function main() {
  const { days, dryRun } = parseArgs();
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
    max: 2,
    idleTimeoutMillis: 15000,
  });
  const storage = new Storage({
    projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
    keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  });
  const bucket = storage.bucket(bucketName);

  try {
    const result = await pool.query(
      `SELECT event_id, photo_id, role FROM event_photos
       WHERE status = 'pending' AND created_date < now() - ($1::int * interval '1 day')`,
      { params: [days], objectRows: true }
    );
    const stale = (result.rows || []) as { event_id: string; photo_id: string; role: string }[];
    console.log(`Found ${stale.length} upload(s) pending for more than ${days} day(s).`);

    let removed = 0;
    for (const row of stale) {
      const ref = { eventId: row.event_id, photoId: row.photo_id, role: row.role };
      if (dryRun) {
        console.log(`would remove ${row.event_id}/${row.photo_id}`);
        continue;
      }
      try {
        await bucket.file(PhotosDatsource.objectPath(ref)).delete({ ignoreNotFound: true });
        await bucket.file(PhotosDatsource.thumbnailPath(ref)).delete({ ignoreNotFound: true });
        // the status check keeps a photo that completed after the query from being deleted
        await pool.query(
          `DELETE FROM event_photos WHERE photo_id = $1::varchar AND status = 'pending'`,
          { params: [row.photo_id] }
        );
        removed += 1;
      } catch (err) {
        console.error(`Failed to remove ${row.event_id}/${row.photo_id}`, err);
      }
    }
    console.log(dryRun ? 'Dry run, nothing removed.' : `Removed ${removed} of ${stale.length}.`);
  } finally {
    await pool.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
