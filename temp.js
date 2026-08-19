const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const subcategories = await prisma.subcategory.findMany();
  console.log(subcategories);
}

main().finally(() => prisma.$disconnect());
