// One-off script: copies Category/Subcategory/SubService rows from
// production (read-only, via Supabase's REST API — never a direct Postgres
// connection, to avoid any repeat of the connection-pooler circuit-breaker
// incident) into whichever database TARGET_DATABASE_URL points at.
//
// Usage:
//   TARGET_DATABASE_URL="<dev or testing pooler connection string>" npx ts-node scripts/copyCatalog.ts
//
// Safe to re-run — every row is upserted by its original id, so re-running
// against the same target just re-syncs it instead of duplicating anything.
// Production is only ever read from (plain GET requests) — nothing here can
// write back to it.

import { PrismaClient } from '@prisma/client';

const PROD_REST_URL = 'https://hwqesmnpetbynylsjeeo.supabase.co/rest/v1';
const PROD_ANON_KEY = 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';

async function fetchAllRows(table: string): Promise<any[]> {
  const res = await fetch(`${PROD_REST_URL}/${table}?select=*&limit=10000`, {
    headers: {
      apikey: PROD_ANON_KEY,
      Authorization: `Bearer ${PROD_ANON_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${table} from production: ${res.status} ${await res.text()}`);
  }
  const rows = (await res.json()) as any[];
  // PostgREST returns timestamps without a timezone suffix (e.g.
  // "2026-07-24T07:10:57.96"), which Prisma's own pre-validation rejects as
  // not strictly ISO-8601 even though JS's Date constructor parses it fine —
  // convert explicitly so create/update get real Date objects instead of
  // those raw strings.
  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt ? new Date(row.createdAt) : row.createdAt,
    updatedAt: row.updatedAt ? new Date(row.updatedAt) : row.updatedAt,
  }));
}

async function main() {
  const targetUrl = process.env.TARGET_DATABASE_URL;
  if (!targetUrl) {
    throw new Error('Set TARGET_DATABASE_URL to the destination (dev or testing) pooler connection string.');
  }

  console.log('Fetching catalog from production (read-only)...');
  const [categories, subcategories, subServices] = await Promise.all([
    fetchAllRows('Category'),
    fetchAllRows('Subcategory'),
    fetchAllRows('SubService'),
  ]);
  console.log(`Fetched: ${categories.length} categories, ${subcategories.length} subcategories, ${subServices.length} sub-services`);

  const prisma = new PrismaClient({ datasources: { db: { url: targetUrl } } });

  try {
    console.log('Writing categories...');
    for (const c of categories) {
      await prisma.category.upsert({ where: { id: c.id }, create: c, update: c });
    }

    console.log('Writing subcategories...');
    for (const s of subcategories) {
      await prisma.subcategory.upsert({ where: { id: s.id }, create: s, update: s });
    }

    console.log('Writing sub-services...');
    for (const ss of subServices) {
      await prisma.subService.upsert({ where: { id: ss.id }, create: ss, update: ss });
    }

    console.log('Done — target database now mirrors production\'s catalog.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
