const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testBooking() {
  try {
    const user = await prisma.user.findFirst();
    const subcat = await prisma.subcategory.findFirst();
    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        subcategoryId: subcat.id,
        date: "Today",
        time: "10:00 AM",
        address: "Test Address",
        totalAmount: 500,
        status: "Pending"
      }
    });
    console.log("Successfully created general booking:", booking.id);
  } catch (e) {
    console.error("Failed to create general booking:", e);
  }
}

testBooking().finally(() => prisma.$disconnect());
