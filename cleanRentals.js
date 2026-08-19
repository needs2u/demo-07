const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function clean() {
  await prisma.propertyMessage.deleteMany({});
  await prisma.propertyChat.deleteMany({});
  await prisma.property.deleteMany({});
  console.log('Cleaned rentals data!');
}
clean().finally(() => prisma.$disconnect());
