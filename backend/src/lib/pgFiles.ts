import crypto from 'crypto';
import { Response } from 'express';
import { fileExists, putFile, readFile, removeFiles } from './fileStore';

// Private files of PG management: photos of tenants' ID proofs and of signed
// rental agreements. They are NOT in the public /uploads folder: each one is
// served only through a signed-in route that checks it belongs to the PG
// owner or to that tenant (routes/pgManagement.ts, routes/pgTenant.ts).
//
// Stored through lib/fileStore.ts (area 'private', "<pgId>/<file>"): in
// Supabase Storage live, on this server's disk in local development.

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 6;
const KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const folderOf = (propertyId: string) => {
  if (!/^[0-9a-zA-Z-]{1,64}$/.test(propertyId)) throw new Error('Bad PG id');
  return propertyId;
};

// The image's type from its first bytes, never from what the sender says.
const extensionOf = (buf: Buffer): string | null => {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
};

// Saves a base64 image ("data:image/jpeg;base64,…" or bare base64) and
// returns its file name, or an error message to show.
export const savePrivateImage = async (propertyId: string, value: unknown): Promise<{ key: string } | { error: string }> => {
  const raw = String(value ?? '').replace(/^data:[^;,]*;base64,/, '');
  if (!raw) return { error: 'No photo was sent.' };
  if (raw.length > Math.ceil((MAX_BYTES * 4) / 3) + 8) return { error: 'The photo is too large (8 MB at most).' };
  const buf = Buffer.from(raw, 'base64');
  const ext = extensionOf(buf);
  if (!ext) return { error: 'Only JPEG, PNG or WebP photos can be added.' };
  const key = `${crypto.randomUUID()}.${ext}`;
  await putFile('private', `${folderOf(propertyId)}/${key}`, buf, TYPES[ext]);
  return { key };
};

// The list of file names a tenant or agreement may keep: each one must be a
// file saved for this PG. null when the list is not acceptable.
export const validPrivateKeys = async (propertyId: string, value: unknown): Promise<string[] | null> => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_FILES) return null;
  const keys = [...new Set(value.map(String))];
  for (const key of keys) {
    if (!KEY_RE.test(key)) return null;
    if (!(await fileExists('private', `${folderOf(propertyId)}/${key}`))) return null;
  }
  return keys;
};

export const removePrivateFiles = async (propertyId: string, keys: string[]) => {
  const folder = folderOf(propertyId);
  await removeFiles('private', keys.filter((key) => KEY_RE.test(key)).map((key) => `${folder}/${key}`));
};

// Sends one file; the caller has already checked who may see it.
export const sendPrivateFile = async (res: Response, propertyId: string, key: string) => {
  const body = KEY_RE.test(key) ? await readFile('private', `${folderOf(propertyId)}/${key}`) : null;
  if (!body) {
    res.status(404).json({ message: 'File not found.' });
    return;
  }
  res.setHeader('Content-Type', TYPES[key.split('.').pop() as string]);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(body);
};
