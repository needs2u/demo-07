// @ts-nocheck
import { PrismaClient } from '@prisma/client';
import { MOCK_CATEGORIES, MOCK_SUBCATEGORIES } from './mockDataCopy';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Categories & Subcategories Database (Upsert)...');

  // 1. Seed Categories
  for (const cat of MOCK_CATEGORIES) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: {
        title: cat.title,
        subtitle: cat.subtitle,
        icon: cat.icon,
        image: cat.image || '',
      },
      create: {
        id: cat.id,
        title: cat.title,
        subtitle: cat.subtitle,
        icon: cat.icon,
        image: cat.image || '',
      }
    });
  }

  // 2. Seed Subcategories
  const newSubcatIds = MOCK_SUBCATEGORIES.map(s => s.id);
  await prisma.subcategory.deleteMany({
    where: {
      categoryId: 'skilled-professionals',
      id: { notIn: newSubcatIds }
    }
  });

  for (const subcat of MOCK_SUBCATEGORIES) {
    await prisma.subcategory.upsert({
      where: { id: subcat.id },
      update: {
        categoryId: subcat.categoryId,
        name: subcat.name,
        description: subcat.description,
        icon: subcat.icon,
        imageKey: subcat.imageKey || '',
        price: 500, // Default mock price
        estimatedTime: '2 hrs' // Default mock time
      },
      create: {
        id: subcat.id,
        categoryId: subcat.categoryId,
        name: subcat.name,
        description: subcat.description,
        icon: subcat.icon,
        imageKey: subcat.imageKey || '',
        price: 500,
        estimatedTime: '2 hrs'
      }
    });
  }

  console.log('Categories & Subcategories seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
