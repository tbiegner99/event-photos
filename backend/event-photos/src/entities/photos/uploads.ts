import Joi from 'joi';
import { HTTPStatus } from '../../utils/constants';
import { HttpError } from '../../utils/HttpError';

export const MAX_PHOTO_BYTES = Number(process.env.UPLOAD_MAX_PHOTO_BYTES) || 50 * 1024 * 1024;
export const MAX_VIDEO_BYTES = Number(process.env.UPLOAD_MAX_VIDEO_BYTES) || 1024 * 1024 * 1024;
/** Uploads are sent in chunks of this size (must be a multiple of 256 KiB for GCS). */
export const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;

export const ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/heic',
  'image/heif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
];

export interface StartUploadRequest {
  photoId: string;
  contentType: string;
  size: number;
  name?: string;
  metadata: any;
  author?: string;
  authorName?: string;
  /** Discard any existing upload session and start a fresh one (e.g. the old one expired) */
  restart?: boolean;
}

const startUploadSchema = Joi.object({
  photoId: Joi.string().guid().required(),
  contentType: Joi.string().required(),
  size: Joi.number().integer().min(1).required(),
  name: Joi.string().max(255).allow(null, '').optional(),
  metadata: Joi.object().unknown(true).default({}),
  author: Joi.string().allow(null, '').optional(),
  authorName: Joi.string().allow(null, '').optional(),
  restart: Joi.boolean().optional(),
}).unknown(true);

/** Content types arrive as e.g. "video/webm;codecs=vp9"; only the type itself matters. */
export const normalizeContentType = (contentType: string): string =>
  contentType.split(';')[0].trim().toLowerCase();

export const maxBytesFor = (contentType: string): number =>
  contentType.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;

const formatLimit = (bytes: number) =>
  bytes >= 1024 * 1024 * 1024
    ? `${bytes / (1024 * 1024 * 1024)}GB`
    : `${Math.round(bytes / (1024 * 1024))}MB`;

export const parseStartUpload = (body: any): StartUploadRequest => {
  const { error, value } = startUploadSchema.validate(body);
  if (error) {
    throw new HttpError(HTTPStatus.BAD_REQUEST, error.message);
  }
  const contentType = normalizeContentType(value.contentType);
  if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
    throw new HttpError(HTTPStatus.BAD_REQUEST, `Unsupported file type: ${contentType}`);
  }
  const max = maxBytesFor(contentType);
  if (value.size > max) {
    const kind = contentType.startsWith('video/') ? 'Videos' : 'Photos';
    throw new HttpError(
      HTTPStatus.PAYLOAD_TOO_LARGE,
      `${kind} can be at most ${formatLimit(max)}.`
    );
  }
  return { ...value, contentType };
};

/**
 * Looks at the first bytes of a file and reports whether it is an image or a video.
 * Used to check the bytes really match the content type the client claimed.
 */
export const sniffMediaKind = (head: Buffer): 'image' | 'video' | null => {
  const startsWith = (...bytes: number[]) =>
    head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
  const ascii = (start: number, end: number) => head.subarray(start, end).toString('latin1');

  if (startsWith(0xff, 0xd8, 0xff)) return 'image'; // JPEG
  if (startsWith(0x89, 0x50, 0x4e, 0x47)) return 'image'; // PNG
  if (ascii(0, 4) === 'GIF8') return 'image';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image';
  if (startsWith(0x1a, 0x45, 0xdf, 0xa3)) return 'video'; // WebM / Matroska
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    return ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)
      ? 'image'
      : 'video'; // MP4, MOV (qt), M4V, 3gp ...
  }
  if (['moov', 'mdat', 'wide', 'free'].includes(ascii(4, 8))) return 'video'; // older MOV
  return null;
};

export const kindOfContentType = (contentType: string): 'image' | 'video' =>
  contentType.startsWith('video/') ? 'video' : 'image';
