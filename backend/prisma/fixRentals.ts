import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Update Category
  await prisma.category.updateMany({
    where: { id: 'rentals' },
    data: {
      title: 'Rentals',
      subtitle: 'Find properties & flats to rent',
      icon: 'Key',
      image: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=80&w=300&auto=format&fit=crop'
    }
  });

  // Clear imageKey for Rental subcategories to force vector icons
  await prisma.subcategory.updateMany({
    where: { categoryId: 'rentals' },
    data: {
      imageKey: ''
    }
  });

  console.log("Successfully updated Rentals category and subcategories in the database.");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
