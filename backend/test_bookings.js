const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const bookings = await prisma.booking.findMany();
  console.log('Bookings:', bookings);
  
  const workers = await prisma.worker.findMany({ include: { subcategories: true }});
  console.log('Workers:', JSON.stringify(workers, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
