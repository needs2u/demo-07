import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Querying bookings...');
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: {
      subcategory: true
    }
  });

  console.log(`Found ${bookings.length} bookings:`);
  for (const b of bookings) {
    console.log(`ID: ${b.id} | Status: ${b.status} | Subcat: ${b.subcategory?.name || b.subcategoryId} | Created At: ${b.createdAt} | Amount: ₹${b.totalAmount}`);
  }
}

main()
  .catch(e => {
    console.error(e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
