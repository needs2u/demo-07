// LOCAL DEVELOPMENT ONLY. Copies the live system's public B2B business
// listings into the LOCAL test database, so B2B browsing and the admin's
// "Categories typed by owners" list can be tried locally.
//
// Without their owners: every copied listing has no user (userId empty), and
// its phone, alternate phone, WhatsApp and email are left out. Only what any
// visitor sees in the app is copied: name, category, sub-category, address,
// map position, photos, description, hours, rating, verified. No reviews,
// quotes, chats, plans or items.
//
// The live system is only READ, through the same public list the app loads
// (GET /api/b2b, 100 at a time). No sign-in, nothing written back. The target
// must be a database on this PC.
//
//   npx ts-node src/scripts/copyB2BListingsFromMain.ts
//
// Safe to re-run: listings are upserted by id.
import 'dotenv/config';
import prisma from '../prismaClient';

const MAIN_API = 'https://backend-production-e4c3.up.railway.app/api';
const PAGE = 100;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const getPage = async (offset: number): Promise<any[]> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(`${MAIN_API}/b2b?limit=${PAGE}&offset=${offset}`, { headers: { accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`GET /b2b: ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    await pause(300);
  }
};

const main = async () => {
  const target = process.env.DATABASE_URL || '';
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(target)) throw new Error('Refusing to copy: DATABASE_URL is not a local database.');

  let saved = 0;
  let failed = 0;
  for (let offset = 0; offset < 20_000; offset += PAGE) {
    const page = await getPage(offset);
    for (const b of page) {
      const data = {
        name: String(b.name),
        category: String(b.category || 'Other'),
        subCategory: b.subCategory ?? null,
        businessType: b.businessType ?? null,
        location: String(b.location || ''),
        locationLink: b.locationLink ?? null,
        lat: typeof b.lat === 'number' ? b.lat : null,
        lng: typeof b.lng === 'number' ? b.lng : null,
        description: b.description ?? null,
        images: Array.isArray(b.images) ? b.images : [],
        logo: b.logo ?? null,
        coverImage: b.coverImage ?? null,
        rating: Number(b.rating) || 0,
        reviews: Number(b.reviews) || 0,
        isVerified: !!b.isVerified,
        openingTime: b.openingTime ?? null,
        closingTime: b.closingTime ?? null,
        workingDays: Array.isArray(b.workingDays) ? b.workingDays : [],
        tags: Array.isArray(b.tags) ? b.tags : [],
        highlights: Array.isArray(b.highlights) ? b.highlights : [],
        // Every listing in the public list is visible on live (bought plan or
        // free listing); here it has no plan, so it is marked a free listing
        // to stay visible the same way.
        freeListing: true,
        // No owner and no contact details.
        userId: null,
        phone: null,
        altPhone: null,
        whatsapp: null,
        email: null,
        brochure: null,
      };
      try {
        await prisma.b2BBusiness.upsert({ where: { id: String(b.id) }, create: { id: String(b.id), ...data, ...(b.createdAt ? { createdAt: new Date(b.createdAt) } : {}) }, update: data });
        saved += 1;
      } catch (error: any) {
        failed += 1;
        if (failed <= 2) console.warn(`  ${b.id}: ${String(error.message).split('\n').pop()}`);
      }
    }
    if (page.length < PAGE) break;
  }
  const custom = await prisma.b2BBusiness.groupBy({ by: ['category'], _count: { _all: true } });
  console.log(`Copied ${saved} B2B listing(s) from the main system (read only, no owners or contact details)${failed ? `, ${failed} failed` : ''}.`);
  console.log(`Local listings now use ${custom.length} different category names.`);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
