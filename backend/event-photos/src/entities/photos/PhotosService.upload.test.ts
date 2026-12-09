import test from 'node:test';
import assert from 'node:assert/strict';
import { PhotosService } from './PhotosService';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const photoId = '2f0f0e0e-3b5e-4c43-9d2a-6d1b8c0a1e11';
const request = { photoId, contentType: 'image/jpeg', size: 6, metadata: {} } as any;

/** In-memory stand-in for the datasource: one row, one bucket object. */
const build = (object: { size: number; head: Buffer } | null) => {
  let row: any = null;
  const calls: string[] = [];
  const datasource: any = {
    async createPendingUpload(photo: any) {
      row = row || { photo, status: 'pending', uploadSessionUri: null };
      return row;
    },
    async getUploadRow() {
      return row;
    },
    async createUploadSession() {
      calls.push('createSession');
      return `https://upload.test/${calls.length}`;
    },
    async saveUploadSessionUri(_id: string, uri: string) {
      row.uploadSessionUri = row.uploadSessionUri || uri;
      return row.uploadSessionUri;
    },
    async clearUploadSession() {
      calls.push('clearSession');
      row.uploadSessionUri = null;
    },
    async getObjectInfo() {
      return object && { size: object.size };
    },
    async readObjectHead() {
      return object!.head;
    },
    async deleteObject() {
      calls.push('deleteObject');
    },
    async downloadObject() {
      return Buffer.from('data');
    },
    async generatePhotoThumbnail() {
      calls.push('thumbnail');
      return Buffer.from('thumb');
    },
    async saveThumbnail() {
      calls.push('saveThumbnail');
    },
    async markUploadComplete() {
      calls.push('markComplete');
      row.status = 'complete';
    },
  };
  const events: any = {
    getEventById: async (id: string) => (id === 'e1' ? { eventId: id } : null),
  };
  return { service: new PhotosService(datasource, events), calls, row: () => row };
};

test('start is idempotent: repeating it returns the same session', async () => {
  const { service, calls } = build(null);
  const first = await service.startUpload('e1', request);
  const second = await service.startUpload('e1', request);
  assert.equal(first.status, 'pending');
  assert.equal(second.uploadUrl, first.uploadUrl);
  assert.equal(calls.filter((c) => c === 'createSession').length, 1);
});

test('restart replaces the session', async () => {
  const { service } = build(null);
  const first = await service.startUpload('e1', request);
  const second = await service.startUpload('e1', { ...request, restart: true });
  assert.notEqual(second.uploadUrl, first.uploadUrl);
});

test('start rejects an unknown event and a photo id owned by another event', async () => {
  const { service } = build(null);
  await assert.rejects(() => service.startUpload('nope', request), { status: 404 });
  await service.startUpload('e1', request);
  const other: any = { getEventById: async () => ({}) };
  (service as any).eventsDatasource = other;
  await assert.rejects(() => service.startUpload('e2', request), { status: 409 });
});

test('complete publishes once and is safe to repeat', async () => {
  const { service, calls } = build({ size: 6, head: JPEG });
  await service.startUpload('e1', request);
  await service.completeUpload('e1', photoId);
  await service.completeUpload('e1', photoId);
  assert.equal(calls.filter((c) => c === 'markComplete').length, 1);
  assert.equal(calls.filter((c) => c === 'thumbnail').length, 1);
  const again = await service.startUpload('e1', request);
  assert.equal(again.status, 'complete');
});

test('complete before the bytes arrive is a conflict', async () => {
  const { service } = build(null);
  await service.startUpload('e1', request);
  await assert.rejects(() => service.completeUpload('e1', photoId), { status: 409 });
});

test('complete rejects a wrong size or non-image bytes and resets the upload', async () => {
  const wrongSize = build({ size: 7, head: JPEG });
  await wrongSize.service.startUpload('e1', request);
  await assert.rejects(() => wrongSize.service.completeUpload('e1', photoId), { status: 400 });
  assert.ok(wrongSize.calls.includes('deleteObject'));
  assert.equal(wrongSize.row().uploadSessionUri, null);

  const notImage = build({ size: 6, head: Buffer.from('<html>') });
  await notImage.service.startUpload('e1', request);
  await assert.rejects(() => notImage.service.completeUpload('e1', photoId), { status: 400 });
  assert.equal(notImage.row().status, 'pending');
});

test('complete only works for the event that owns the photo', async () => {
  const { service } = build({ size: 6, head: JPEG });
  await service.startUpload('e1', request);
  await assert.rejects(() => service.completeUpload('e2', photoId), { status: 404 });
});

test('a failing thumbnail falls back to a placeholder instead of failing the upload', async () => {
  const { service, calls } = build({ size: 6, head: JPEG });
  (service as any).datasource.generatePhotoThumbnail = async () => {
    throw new Error('cannot decode');
  };
  (service as any).datasource.placeholderThumbnail = async () => Buffer.from('placeholder');
  await service.startUpload('e1', request);
  await service.completeUpload('e1', photoId);
  assert.ok(calls.includes('saveThumbnail'));
  assert.ok(calls.includes('markComplete'));
});
