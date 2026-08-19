const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log("No users found.");
    return;
  }

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: 'Booking Confirmed!',
      message: 'Your electrician booking for tomorrow has been confirmed by the worker. They will arrive at the scheduled time.',
      type: 'booking',
      isRead: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: 'Welcome to Needs2U',
      message: 'Thank you for joining our platform. Browse our services to get started!',
      type: 'system',
      isRead: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: 'Special Discount!',
      message: 'Get 20% off your next deep cleaning service using code CLEAN20.',
      type: 'promo',
      isRead: true
    }
  });

  console.log('Seeded notifications for user:', user.name);
}

seed()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
