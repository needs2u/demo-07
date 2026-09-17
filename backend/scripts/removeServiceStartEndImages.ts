// One-off cleanup: removes every booking's service start/end proof photos
// (beforeImage/afterImage) — both the actual file in Supabase Storage and
// the reference on the Booking row. Run with:
//   cd backend && npx ts-node scripts/removeServiceStartEndImages.ts
//
// Two separate layers, handled together since clearing only one leaves the
// other behind (a dangling file in Storage still counting against quota,
// or a DB reference pointing at a file that no longer exists):
//   1. Supabase Storage: deletes the actual file from the 'images' bucket.
//   2. Postgres (via Prisma): nulls out beforeImage/afterImage on the row.
//
// Uses the same Supabase project/bucket/publishable key already hardcoded
// in customerapp/src/lib/supabase.ts and workerapp/src/lib/api.ts (both
// upload here via `supabase.storage.from('images').upload(...)`). Storage
// deletion is best-effort: if the publishable key's bucket policy doesn't
// permit deletes (only insert/read), those calls will fail with 403 and
// get logged, but the DB fields still get cleared regardless — re-run
// storage cleanup separately with a service-role key if needed.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import fetch from 'node-fetch';

const SUPABASE_URL = 'https://hwqesmnpetbynylsjeeo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';
const BUCKET = 'images';
const PUBLIC_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;

const prisma = new PrismaClient();

function extractStoragePath(url: string | null): string | null {
  if (!url || !url.startsWith(PUBLIC_PREFIX)) return null;
  return url.slice(PUBLIC_PREFIX.length);
}

async function deleteFromStorage(paths: string[]): Promise<{ deleted: number; failed: number }> {
  if (paths.length === 0) return { deleted: 0, failed: 0 };

  // Supabase Storage's batch-delete endpoint accepts up to 1000 paths per
  // call in practice, but chunk conservatively to keep each request small.
  const CHUNK_SIZE = 100;
  let deleted = 0;
  let failed = 0;

  for (let i = 0; i < paths.length; i += CHUNK_SIZE) {
    const chunk = paths.slice(i, i + CHUNK_SIZE);
    try {
      const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_KEY}`,
          apikey: SUPABASE_KEY,
        },
        body: JSON.stringify({ prefixes: chunk }),
      });
      if (res.ok) {
        deleted += chunk.length;
      } else {
        const body = await res.text();
        console.warn(`[Storage] Batch delete failed (${res.status}): ${body}`);
        failed += chunk.length;
      }
    } catch (err: any) {
      console.warn('[Storage] Batch delete request error:', err.message);
      failed += chunk.length;
    }
  }

  return { deleted, failed };
}

async function main() {
  const bookings = await prisma.booking.findMany({
    where: {
      OR: [{ beforeImage: { not: null } }, { afterImage: { not: null } }],
    },
    select: { id: true, beforeImage: true, afterImage: true },
  });

  console.log(`Found ${bookings.length} booking(s) with a start/end service image set.`);

  if (bookings.length === 0) {
    console.log('Nothing to do.');
    return;
  }

  const storagePaths: string[] = [];
  for (const b of bookings) {
    const beforePath = extractStoragePath(b.beforeImage);
    const afterPath = extractStoragePath(b.afterImage);
    if (beforePath) storagePaths.push(beforePath);
    if (afterPath) storagePaths.push(afterPath);
  }

  console.log(`Attempting to delete ${storagePaths.length} file(s) from Supabase Storage ('${BUCKET}' bucket)...`);
  const { deleted, failed } = await deleteFromStorage(storagePaths);
  console.log(`Storage: ${deleted} deleted, ${failed} failed.`);

  const result = await prisma.booking.updateMany({
    where: {
      OR: [{ beforeImage: { not: null } }, { afterImage: { not: null } }],
    },
    data: { beforeImage: null, afterImage: null },
  });

  console.log(`Database: cleared beforeImage/afterImage on ${result.count} booking(s).`);
}

main()
  .catch((err) => {
    console.error('Cleanup script failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
