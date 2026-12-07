import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Where uploaded files are kept.
//
// Live: in Supabase Storage (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY), so
// they survive every redeploy of this server, whichever Railway project runs
// it. Without those (local development): on this server's disk, as before.
//
// Files already on disk keep working: reads look on disk first, then in
// Supabase, and on start every file found on disk that Supabase does not have
// yet is copied up (syncDiskToCloud). Links never change: public files are
// always served by this server at /uploads/<name>.
//
// Two areas:
//   public  - photos anyone with the link may see (listings, profiles, tenant
//             photos...), served at /uploads/<name>;
//   private - PG ID proofs and signed agreements, "<pgId>/<file>", served only
//             through signed-in routes (lib/pgFiles.ts).
// Both buckets are private in Supabase: only this server (service key) reads
// them, so nothing there can be fetched around these checks.

export type Area = 'public' | 'private';

// Public uploads on disk: UPLOADS_DIR (a mounted volume), else backend/uploads.
export const publicDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '../../uploads');

// Private files on disk, never inside the public folder (served to anyone):
// PRIVATE_UPLOADS_DIR, else "private_uploads" next to UPLOADS_DIR, else
// backend/private_uploads.
const privateRoot = (): string => {
  if (process.env.PRIVATE_UPLOADS_DIR) return path.resolve(process.env.PRIVATE_UPLOADS_DIR);
  if (process.env.UPLOADS_DIR) {
    const pub = path.resolve(process.env.UPLOADS_DIR);
    const parent = path.dirname(pub);
    // The volume's root itself as UPLOADS_DIR: no safe sibling on it.
    if (parent !== pub && path.parse(pub).root !== parent) return path.join(parent, 'private_uploads');
  }
  return path.join(__dirname, '../../private_uploads');
};
export const privateDir = privateRoot();

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf', svg: 'image/svg+xml',
};
export const contentTypeOf = (key: string) => CONTENT_TYPES[key.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

let client: SupabaseClient | null | undefined;
const cloud = (): SupabaseClient | null => {
  if (client === undefined) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  }
  return client;
};

// True when files go to Supabase Storage.
export const cloudStorage = (): boolean => cloud() !== null;

const bucketOf = (area: Area) => (area === 'public'
  ? process.env.SUPABASE_UPLOADS_BUCKET || 'uploads'
  : process.env.SUPABASE_PRIVATE_BUCKET || 'pg-private');

// Keys are made by this server: "name.ext" or "<pgId>/name.ext". Anything
// else (.., backslashes, empty parts) is refused before it reaches a path.
const KEY_RE = /^[\w-]+(\.[\w-]+)*(\/[\w-]+(\.[\w-]+)*)?$/;
const checkKey = (key: string) => {
  if (!KEY_RE.test(key) || key.length > 200) throw new Error(`Bad file key: ${key}`);
  return key;
};
const diskPath = (area: Area, key: string) => path.join(area === 'public' ? publicDir : privateDir, ...checkKey(key).split('/'));

// Both buckets, made once if missing (private: not readable without the key).
let bucketsReady: Promise<void> | null = null;
const ensureBuckets = (c: SupabaseClient): Promise<void> => {
  bucketsReady ??= (async () => {
    for (const area of ['public', 'private'] as Area[]) {
      const id = bucketOf(area);
      const found = await c.storage.getBucket(id);
      if (!found.error) continue;
      const made = await c.storage.createBucket(id, { public: false });
      if (made.error && !/exist|duplicate/i.test(made.error.message)) throw new Error(`Could not make the storage bucket "${id}": ${made.error.message}`);
    }
  })().catch((error) => {
    bucketsReady = null;
    throw error;
  });
  return bucketsReady;
};

// Saves a new file. Never replaces one: every key is new.
export const putFile = async (area: Area, key: string, body: Buffer, contentType = contentTypeOf(key)): Promise<void> => {
  checkKey(key);
  const c = cloud();
  if (c) {
    await ensureBuckets(c);
    const { error } = await c.storage.from(bucketOf(area)).upload(key, body, { contentType, upsert: false, cacheControl: '31536000' });
    if (error) throw new Error(`Could not save ${key} to storage: ${error.message}`);
    return;
  }
  const file = diskPath(area, key);
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(file, body, { flag: 'wx' });
};

// A file's bytes, or null when there is no such file.
export const readFile = async (area: Area, key: string): Promise<Buffer | null> => {
  try {
    return await fs.promises.readFile(diskPath(area, key));
  } catch {
    // Not on this disk: in Supabase.
  }
  const c = cloud();
  if (!c) return null;
  const { data, error } = await c.storage.from(bucketOf(area)).download(key);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
};

export const fileExists = async (area: Area, key: string): Promise<boolean> => {
  if (fs.existsSync(diskPath(area, key))) return true;
  const c = cloud();
  if (!c) return false;
  try {
    const { data } = await c.storage.from(bucketOf(area)).exists(key);
    return data === true;
  } catch {
    return false;
  }
};

export const removeFiles = async (area: Area, keys: string[]): Promise<void> => {
  const ok = keys.filter((k) => KEY_RE.test(k));
  for (const key of ok) await fs.promises.unlink(diskPath(area, key)).catch(() => undefined);
  const c = cloud();
  if (!c || ok.length === 0) return;
  const { error } = await c.storage.from(bucketOf(area)).remove(ok);
  if (error) console.warn('[Uploads] Could not delete from storage:', error.message);
};

// Files on disk under root, as keys ("name" or "folder/name"; two levels at
// most, as this server saves them). Hidden files (.gitkeep) are skipped.
const keysOnDisk = (root: string, depth: number, prefix = ''): string[] => {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((e) => {
    if (e.name.startsWith('.')) return [];
    const key = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) return depth > 1 ? keysOnDisk(path.join(root, e.name), depth - 1, key) : [];
    return e.isFile() && KEY_RE.test(key) ? [key] : [];
  });
};

const namesInCloud = async (c: SupabaseClient, area: Area, folder: string): Promise<Set<string>> => {
  const names = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await c.storage.from(bucketOf(area)).list(folder, { limit: 1000, offset });
    if (error) throw new Error(`Could not list storage: ${error.message}`);
    for (const item of data ?? []) names.add(item.name);
    if (!data || data.length < 1000) return names;
  }
};

// On start (with Supabase on): copies every file on this server's disk that
// Supabase does not have yet, so its link keeps working once the disk is
// wiped. Only adds; never deletes or replaces anything.
export const syncDiskToCloud = async (): Promise<{ copied: number; already: number; failed: number } | null> => {
  const c = cloud();
  if (!c) return null;
  await ensureBuckets(c);
  let copied = 0, already = 0, failed = 0;
  for (const [area, root, depth] of [['public', publicDir, 1], ['private', privateDir, 2]] as [Area, string, number][]) {
    const byFolder = new Map<string, string[]>();
    for (const key of keysOnDisk(root, depth)) {
      const folder = key.includes('/') ? key.slice(0, key.lastIndexOf('/')) : '';
      byFolder.set(folder, [...(byFolder.get(folder) ?? []), key]);
    }
    for (const [folder, keys] of byFolder) {
      const have = await namesInCloud(c, area, folder);
      for (const key of keys) {
        if (have.has(key.slice(folder ? folder.length + 1 : 0))) { already++; continue; }
        try {
          const body = await fs.promises.readFile(path.join(root, ...key.split('/')));
          const { error } = await c.storage.from(bucketOf(area)).upload(key, body, { contentType: contentTypeOf(key), upsert: false, cacheControl: '31536000' });
          if (error && !/exist|duplicate/i.test(error.message)) throw new Error(error.message);
          copied++;
        } catch (error: any) {
          failed++;
          console.warn(`[Uploads] Could not copy ${area} file ${key} to storage:`, error?.message || error);
        }
      }
    }
  }
  return { copied, already, failed };
};
