import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  parseStartUpload,
  sniffMediaKind,
  normalizeContentType,
} from './uploads';

const valid = {
  photoId: '2f0f0e0e-3b5e-4c43-9d2a-6d1b8c0a1e11',
  contentType: 'image/jpeg',
  size: 1000,
};

const status = (fn: () => unknown) => {
  try {
    fn();
  } catch (err: any) {
    return err.status;
  }
  return undefined;
};

test('accepts a valid request and defaults metadata', () => {
  const parsed = parseStartUpload(valid);
  assert.equal(parsed.contentType, 'image/jpeg');
  assert.deepEqual(parsed.metadata, {});
});

test('strips codec parameters from the content type', () => {
  assert.equal(normalizeContentType('video/webm;codecs=vp9'), 'video/webm');
  assert.equal(
    parseStartUpload({ ...valid, contentType: 'video/webm;codecs=vp9' }).contentType,
    'video/webm'
  );
});

test('rejects unsupported types and bad ids', () => {
  assert.equal(
    status(() => parseStartUpload({ ...valid, contentType: 'application/pdf' })),
    400
  );
  assert.equal(
    status(() => parseStartUpload({ ...valid, photoId: 'not-a-guid' })),
    400
  );
  assert.equal(
    status(() => parseStartUpload({ ...valid, size: 0 })),
    400
  );
});

test('enforces separate size limits for photos and videos', () => {
  assert.equal(
    status(() => parseStartUpload({ ...valid, size: MAX_PHOTO_BYTES })),
    undefined
  );
  assert.equal(
    status(() => parseStartUpload({ ...valid, size: MAX_PHOTO_BYTES + 1 })),
    413
  );
  const video = { ...valid, contentType: 'video/mp4' };
  assert.equal(
    status(() => parseStartUpload({ ...video, size: MAX_VIDEO_BYTES })),
    undefined
  );
  assert.equal(
    status(() => parseStartUpload({ ...video, size: MAX_VIDEO_BYTES + 1 })),
    413
  );
});

test('sniffs common image and video signatures', () => {
  assert.equal(sniffMediaKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), 'image');
  assert.equal(sniffMediaKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d])), 'image');
  assert.equal(sniffMediaKind(Buffer.from('GIF89a......')), 'image');
  assert.equal(sniffMediaKind(Buffer.from('RIFF....WEBPVP8 ')), 'image');
  assert.equal(sniffMediaKind(Buffer.from('....ftypheic....')), 'image');
  assert.equal(sniffMediaKind(Buffer.from('....ftypisom....')), 'video');
  assert.equal(sniffMediaKind(Buffer.from('....ftypqt  ....')), 'video');
  assert.equal(sniffMediaKind(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01])), 'video');
  assert.equal(sniffMediaKind(Buffer.from('<html>not media')), null);
  assert.equal(sniffMediaKind(Buffer.alloc(0)), null);
});
