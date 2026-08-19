const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const subcategories = await prisma.subcategory.findMany({ select: { id: true, name: true, categoryId: true } });
  console.log('Subcategories:', JSON.stringify(subcategories, null, 2));
}
main().finally(() => prisma.$disconnect());


