const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function list() {
  const bookings = await prisma.booking.findMany({
    select: { id: true, status: true, cancelReason: true }
  });
  console.log("Bookings:", bookings);
}

list()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
