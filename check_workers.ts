import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const workers = await prisma.worker.findMany({
    include: {
      kyc: true,
      bankInfo: true,
      vehicles: true
    }
  });
  console.log("All workers in DB:", JSON.stringify(workers, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
