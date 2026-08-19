const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log("No users found");
    return;
  }
  
  const subcategory = await prisma.subcategory.findFirst();

  console.log("Creating a test booking...");
  const booking = await prisma.booking.create({
    data: {
      userId: user.id,
      subcategoryId: subcategory?.id,
      date: "2026-10-10",
      time: "10:00 AM",
      address: "123 Test St",
      totalAmount: 100,
      status: "Pending"
    }
  });

  console.log("Booking created with status:", booking.status);

  console.log("Updating status to Cancelled...");
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "Cancelled", cancelReason: "Changed my mind" }
  });

  console.log("Booking updated status:", updated.status, "reason:", updated.cancelReason);

  const check = await prisma.booking.findUnique({ where: { id: booking.id } });
  console.log("Refetched booking status:", check.status);
}

test()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
