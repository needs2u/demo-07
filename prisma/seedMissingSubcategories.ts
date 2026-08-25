// One-time migration: creates the 4 subcategories that were previously only
// fabricated client-side (in workerapp's OnboardingScreen/RegisteredServicesScreen/
// App.tsx, 3 near-identical copies each) because they never actually existed
// in the database. Everything else those copies "patched in" (apt-babysitter,
// apt-adult-care, maid, apt-car-wash/apt-housekeeping renames) already has a
// real equivalent in the DB — see workerapp cleanup for that half of the fix.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const MISSING_SUBCATEGORIES = [
  {
    id: 'pest_control_house',
    categoryId: 'house-workers',
    name: 'Pest Control',
    description: 'Professional termite, bedbug, and general pest control services.',
    price: 999,
    icon: 'Bug',
  },
  {
    id: 'pest_control_skilled',
    categoryId: 'skilled-professionals',
    name: 'Pest Control',
    description: 'Advanced commercial and residential chemical pest treatment.',
    price: 1499,
    icon: 'Bug',
  },
  {
    id: 'pest_control_daily',
    categoryId: 'daily-workers',
    name: 'Pest Control',
    description: 'Professional general pest control and pest spraying helper.',
    price: 799,
    icon: 'Bug',
  },
  {
    id: 'lift_maintenance',
    categoryId: 'skilled-professionals',
    name: 'Lift Maintenance',
    description: 'Elevator diagnostics, routine servicing, and safety checks.',
    price: 2499,
    icon: 'ArrowUpDown',
  },
];

async function main() {
  for (const sub of MISSING_SUBCATEGORIES) {
    const parent = await prisma.category.findUnique({ where: { id: sub.categoryId } });
    if (!parent) {
      console.warn(`Skipping "${sub.id}" — no matching Category "${sub.categoryId}" found.`);
      continue;
    }
    await prisma.subcategory.upsert({
      where: { id: sub.id },
      update: { name: sub.name, description: sub.description, price: sub.price, icon: sub.icon, categoryId: sub.categoryId },
      create: sub,
    });
    console.log(`Upserted "${sub.id}" under "${sub.categoryId}".`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
