# event-photos backend

## Resumable uploads

Photos and videos are uploaded straight from the browser to Google Cloud Storage, so large files never pass through (or sit in the memory of) this server:

1. `POST /events/:eventId/photos/uploads` registers the photo as `pending` and returns a GCS resumable-upload session URL. It is idempotent on `photoId`: repeating it returns the same session, or `{ "status": "complete" }` if the photo already finished. Send `"restart": true` to replace an expired session.
2. The browser `PUT`s the file to that URL in 8 MiB chunks and, after any interruption, asks the session how many bytes it has and continues from there.
3. `POST /events/:eventId/photos/:photoId/complete` checks the object's size and first bytes, makes the thumbnail (videos are read over HTTP range requests, so only the start of the file is fetched; a placeholder is used if that fails) and publishes the photo. Also idempotent. Only `complete` photos appear in the gallery, ordered by `completed_date`.

The old multipart `POST /events/:eventId/photos` still works (capped at 250 MB) for pages loaded before this change.

### Limits

| Setting | Default | Env var |
| --- | --- | --- |
| Photo size | 50 MB | `UPLOAD_MAX_PHOTO_BYTES` |
| Video size | 1 GB | `UPLOAD_MAX_VIDEO_BYTES` |

In-app camera recordings stop automatically after 10 minutes (a UI constant in `PhotoUploader.tsx`).

### One-time bucket setup: CORS

The browser talks to the bucket directly, so the bucket must allow it. Save this as `cors.json`, replacing the origins with the site's real origin(s):

```json
[
  {
    "origin": ["https://your-site.example.com"],
    "method": ["PUT", "POST", "GET", "HEAD"],
    "responseHeader": ["Content-Type", "Content-Range", "Range", "Location"],
    "maxAgeSeconds": 3600
  }
]
```

and apply it:

```sh
gcloud storage buckets update gs://YOUR_BUCKET --cors-file=cors.json
```

`Range` must be exposed: the browser reads it to learn how many bytes the bucket has stored, which is what makes resuming work. Without it uploads can still start but cannot resume.

### Service account permissions

The service account in `GOOGLE_APPLICATION_CREDENTIALS` needs to create, read and delete objects in the bucket (`roles/storage.objectAdmin` on the bucket is enough). It signs the short-lived read URLs used for video thumbnails, which works with a key file as configured; when running with default credentials instead (e.g. on Cloud Run) it also needs `roles/iam.serviceAccountTokenCreator` on itself.

### Cleaning up abandoned uploads

Uploads that were started and never finished leave a `pending` row (and sometimes part of a file). Remove ones older than N days, ideally from a daily cron:

```sh
npm run cleanup-uploads -- --days=7 --dry-run   # list only
npm run cleanup-uploads -- --days=7
```

### Tests

```sh
npm test                      # backend: validation and start/complete idempotency
cd ../../ui/event-photos && npm run test:uploads   # browser uploader and resume storage
```

## TODOs

- **Migrate to ESM.** This project currently compiles to CommonJS (`"module": "commonjs"` in `tsconfig.json`). Some npm packages (e.g. `archiver` as of v8) are dropping CommonJS support and shipping ESM-only, which breaks under `require()` at runtime (not caught by `tsc --noEmit`, since that only checks types, not module resolution shape). We're currently pinned to `archiver@^7.0.1` (last CJS-compatible major) as a workaround. Migrating to `"module": "nodenext"` + `"type": "module"` would resolve this class of issue going forward, but requires updating all relative import paths (explicit `.js` extensions under NodeNext resolution), ESM loader flags for `ts-node`/`ts-node-dev`, and auditing other CJS-only dependencies.

\_\_
