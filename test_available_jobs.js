const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkJobs() {
  const worker = await prisma.worker.findFirst({
    include: { subcategories: true }
  });
  console.log("Worker:", worker?.name, "Subcategories:", worker?.subcategories.map(s => s.id));
  
  const subcategoryIds = worker?.subcategories.map(s => s.id) || [];
  
  let whereClause = { 
    status: 'Pending', 
    OR: [
      { workerId: null },
      { workerId: worker.id }
    ]
  };
  
  if (subcategoryIds.length > 0) {
    whereClause.subcategoryId = { in: subcategoryIds };
  }
  
  const bookings = await prisma.booking.findMany({
    where: whereClause,
    include: { user: true, subcategory: true }
  });
  
  console.log("Available Bookings for this worker:", bookings.length);
  
  // also get all bookings
  const allBookings = await prisma.booking.findMany();
  console.log("All pending bookings in DB:", allBookings.filter(b => b.status === 'Pending').length);
}

checkJobs().finally(() => prisma.$disconnect());
