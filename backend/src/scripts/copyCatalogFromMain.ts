// LOCAL DEVELOPMENT ONLY. Fills the LOCAL test database with the catalog of
// the main (live) system: categories, services, sub-services and their
// options, B2B categories and sub-categories, settings, subscription plans,
// active coupons, rental costs and rental plans. Never users, partners (workers), admins, bookings, payments,
// chats or listings.
//
// The live system is only READ, through the live backend's public catalog
// endpoints — the same GET requests the live app makes when anyone opens it —
// one at a time. No sign-in, no database connection, nothing written back.
// The target must be a database on this PC.
//
//   npx ts-node src/scripts/copyCatalogFromMain.ts
//
// Safe to re-run: rows are upserted by primary key. Fields the local schema
// does not have are dropped; ones missing get the local default.
import 'dotenv/config';
import { Prisma } from '@prisma/client';
import prisma from '../prismaClient';

const MAIN_API = 'https://backend-production-e4c3.up.railway.app/api';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// GET only, one request at a time.
const get = async (path: string): Promise<any> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(`${MAIN_API}${path}`, { method: 'GET', headers: { accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    await pause(150);
  }
};

const models = new Map(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));
const delegateName = (model: string) => model[0].toLowerCase() + model.slice(1);

// Upserts rows into the local table, keeping only the model's own columns.
const save = async (table: string, rows: any[]) => {
  const model = models.get(table)!;
  const scalar = model.fields.filter((f) => f.kind === 'scalar' || f.kind === 'enum');
  const idField = model.fields.find((f) => f.isId)?.name ?? 'id';
  const delegate = (prisma as any)[delegateName(table)];
  // Other unique columns (a setting's key, a cost's type + band): a local row
  // with the same value but another id gives way to the main one.
  const uniqueGroups = [
    ...scalar.filter((f) => f.isUnique && f.name !== idField).map((f) => [f.name]),
    ...model.uniqueFields.map((g) => [...g]),
  ];
  let saved = 0;
  let failed = 0;
  for (const row of rows) {
    const data: Record<string, any> = {};
    for (const f of scalar) {
      if (!(f.name in row) || row[f.name] === undefined) continue;
      const v = row[f.name];
      data[f.name] = f.type === 'DateTime' && v ? new Date(v) : v;
    }
    const id = data[idField];
    if (id === undefined || id === null) continue;
    try {
      for (const group of uniqueGroups) {
        if (group.some((f) => data[f] === undefined || data[f] === null)) continue;
        const where = Object.fromEntries(group.map((f) => [f, data[f]]));
        await delegate.deleteMany({ where: { ...where, [idField]: { not: id } } });
      }
      const { [idField]: _id, ...rest } = data;
      await delegate.upsert({ where: { [idField]: id }, create: data, update: rest });
      saved += 1;
    } catch (error: any) {
      failed += 1;
      if (failed <= 2) console.warn(`  ${table} ${id}: ${String(error.message).split('\n').pop()}`);
    }
  }
  return `${table.padEnd(16)} ${saved} row(s)${failed ? `, ${failed} failed` : ''}`;
};

const main = async () => {
  const target = process.env.DATABASE_URL || '';
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(target)) throw new Error('Refusing to copy: DATABASE_URL is not a local database.');

  const summary: string[] = [];
  const step = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (error: any) {
      summary.push(`${label.padEnd(16)} skipped (${error.message})`);
    }
  };

  await step('Catalog', async () => {
    const categories: any[] = await get('/categories');
    const subcategories: any[] = [];
    const subServices: any[] = [];
    for (const c of categories) {
      const subs: any[] = await get(`/categories/${encodeURIComponent(c.id)}/subcategories`);
      subcategories.push(...subs);
      for (const s of subs) {
        subServices.push(...(await get(`/categories/${encodeURIComponent(c.id)}/subcategories/${encodeURIComponent(s.id)}/services`)));
      }
    }
    summary.push(await save('Category', categories));
    summary.push(await save('Subcategory', subcategories));
    summary.push(await save('SubService', subServices));
    summary.push(await save('ServiceOption', subServices.flatMap((s) => s.serviceOptions || [])));
  });

  // B2B: the categories themselves are Subcategory rows under 'b2b' (copied
  // above); their sub-categories come from the public B2B category tree.
  // Only admin-managed nodes, never the "custom" names owners typed in,
  // which exist only because live businesses carry them.
  await step('B2BSubCategory', async () => {
    const tree: any[] = await get('/b2b/categories');
    const subs = tree.filter((c) => !c.custom).flatMap((c) => (c.subCategories || []).map((s: any, i: number) => ({
      id: s.id, categoryId: c.id, name: s.name, icon: s.icon ?? null, sortOrder: i, active: true,
    })));
    summary.push(await save('B2BSubCategory', subs));
  });

  await step('Setting', async () => { summary.push(await save('Setting', await get('/settings'))); });
  await step('SubscriptionPlan', async () => { summary.push(await save('SubscriptionPlan', await get('/subscriptions'))); });
  await step('Coupon', async () => { summary.push(await save('Coupon', await get('/coupons'))); });
  await step('Rental costs', async () => {
    const data = await get('/rental-costs');
    const costs = (data.costs || []).flatMap((c: any) => (c.bands || []).map((b: any) => ({
      id: `${c.propertyType}:${b.band}`, propertyType: c.propertyType, band: b.band, price: b.price, minimum: b.minimum,
    })));
    summary.push(await save('RentalCost', costs));
    summary.push(await save('RentalPlan', data.plans || []));
  });

  console.log(`Copied from the main system (read only) into the local database:\n  ${summary.join('\n  ')}`);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
