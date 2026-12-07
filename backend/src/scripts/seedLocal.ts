// LOCAL DEVELOPMENT ONLY. Fills the local database with made-up test data so
// the apps and admin panel work on this PC without touching live data:
//   - the app's built-in categories and a few sample services
//   - an admin panel login (all pages)
//   - a test PG owner with a PG listing (for PG Management)
//
//   npx ts-node src/scripts/seedLocal.ts
//
// Safe to re-run: nothing is duplicated. Refuses to run against any database
// that is not on this PC.
//
// Sign in to the customer app with mobile 9000000001 (the OTP is printed in
// the backend terminal, LOCAL_DEV_LOG_OTP=true in backend/.env) and to the
// local admin panel with admin / admin123.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import prisma from '../prismaClient';
import { ALL_PAGE_KEYS } from '../lib/adminPages';

const OWNER_PHONE = '9000000001';

// The categories the apps have their own screens for (customerapp's
// lib/categoryRouting.ts), with their fixed ids.
const CATEGORIES = [
  { id: 'house-workers', title: 'House Workers', subtitle: 'Maids, cooks, nannies and more', icon: 'Home' },
  { id: 'skilled-professionals', title: 'Skilled Professionals', subtitle: 'Electricians, plumbers, carpenters', icon: 'Wrench' },
  { id: 'daily-workers', title: 'Daily Workers', subtitle: 'Helpers by the day', icon: 'HardHat' },
  { id: 'apartment-community', title: 'Apartment Community', subtitle: 'Services for your society', icon: 'Building2' },
  { id: 'rentals', title: 'Rentals', subtitle: 'Houses, flats and PGs', icon: 'KeyRound' },
  { id: 'b2b', title: 'B2B', subtitle: 'Businesses near you', icon: 'Briefcase' },
];

const SERVICES = [
  { id: 'local-maid', categoryId: 'house-workers', name: 'Maid', description: 'Sweeping, mopping and dishes', icon: 'Sparkles', price: 3000, subs: [['Daily cleaning', 3000], ['Deep cleaning', 1500]] },
  { id: 'local-cook', categoryId: 'house-workers', name: 'Cook', description: 'Home-style meals', icon: 'ChefHat', price: 4000, subs: [['Two meals a day', 4000], ['Party cooking', 2500]] },
  { id: 'local-electrician', categoryId: 'skilled-professionals', name: 'Electrician', description: 'Wiring, fans, switches and repairs', icon: 'Zap', price: 299, subs: [['Fan installation', 299], ['Switch board repair', 199]] },
  { id: 'local-plumber', categoryId: 'skilled-professionals', name: 'Plumber', description: 'Taps, leaks and fittings', icon: 'Droplets', price: 249, subs: [['Tap repair', 249], ['Leak fixing', 399]] },
  { id: 'local-helper', categoryId: 'daily-workers', name: 'Helper', description: 'Loading, shifting and odd jobs', icon: 'HardHat', price: 800, subs: [['Full day helper', 800]] },
];

const main = async () => {
  const url = process.env.DATABASE_URL || '';
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
    throw new Error('Refusing to seed: DATABASE_URL is not a local database.');
  }

  // Catalog
  for (const c of CATEGORIES) {
    await prisma.category.upsert({ where: { id: c.id }, update: {}, create: c });
  }
  // Sample services only while there is no real catalog (copyCatalogFromMain.ts).
  const realServices = await prisma.subcategory.count({ where: { NOT: { id: { startsWith: 'local-' } } } });
  for (const s of realServices ? [] : SERVICES) {
    await prisma.subcategory.upsert({
      where: { id: s.id },
      update: {},
      create: { id: s.id, categoryId: s.categoryId, name: s.name, description: s.description, icon: s.icon, price: s.price },
    });
    for (const [i, [name, price]] of s.subs.entries()) {
      const id = `${s.id}-${i + 1}`;
      await prisma.subService.upsert({ where: { id }, update: {}, create: { id, subcategoryId: s.id, name: String(name), price: Number(price) } });
    }
  }

  // Admin panel login with every page.
  const role = await prisma.role.upsert({
    where: { name: 'Local Super Admin' },
    update: { permissions: ALL_PAGE_KEYS },
    create: { name: 'Local Super Admin', permissions: ALL_PAGE_KEYS },
  });
  await prisma.adminUser.upsert({
    where: { username: 'admin' },
    update: {},
    create: { username: 'admin', passwordHash: await bcrypt.hash('admin123', 10), roleId: role.id },
  });

  // PG owner and a PG listing.
  const owner = await prisma.user.upsert({
    where: { email: 'pg-owner@local.test' },
    update: {},
    create: {
      name: 'Test PG Owner',
      email: 'pg-owner@local.test',
      phone: OWNER_PHONE,
      passwordHash: await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10),
    },
  });
  const existing = await prisma.property.findFirst({ where: { ownerId: owner.id, type: 'PG/Hostel' } });
  const property = existing ?? await prisma.property.create({
    data: {
      title: 'Sri Sai Boys PG (Local Test)',
      location: '123 Main Road, Hyderabad',
      price: 6000,
      type: 'PG/Hostel',
      hostelType: 'Boys',
      tenantPreference: 'Bachelor Boys',
      amenities: ['Wi-Fi', 'Food', 'Laundry', 'Parking'],
      images: [],
      verified: true,
      listingPayment: 'Free',
      ownerId: owner.id,
      ownerName: 'Test PG Owner',
      ownerPhone: OWNER_PHONE,
    },
  });

  console.log(realServices ? 'Catalog: real catalog already there, no samples added' : `Catalog: ${CATEGORIES.length} categories, ${SERVICES.length} sample services`);
  console.log('Admin panel: admin / admin123');
  console.log(`App owner:   mobile ${OWNER_PHONE} (OTP in the backend terminal)`);
  console.log(`PG:          ${property.title}`);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
