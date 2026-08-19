const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkBookings() {
  const bookings = await prisma.booking.findMany({
    where: { status: 'Pending' },
    include: { subcategory: true, worker: true }
  });
  console.log("Pending Bookings:", JSON.stringify(bookings, null, 2));
  
  const workers = await prisma.worker.findMany({
    include: { subcategories: true }
  });
  console.log("\nWorkers:", JSON.stringify(workers, null, 2));
}

checkBookings().catch(console.error).finally(() => prisma.$disconnect());
