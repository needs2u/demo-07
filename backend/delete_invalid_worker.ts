import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const worker = await prisma.worker.findFirst({
    where: { phone: '+91' }
  });

  if (worker) {
    const id = worker.id;
    console.log(`Found invalid worker ${worker.name} with ID: ${id}`);
    
    // Delete associated tables first
    await prisma.workerKYC.deleteMany({ where: { workerId: id } });
    await prisma.workerBankInfo.deleteMany({ where: { workerId: id } });
    await prisma.vehicle.deleteMany({ where: { workerId: id } });
    
    // Delete worker
    const delResult = await prisma.worker.delete({ where: { id } });
    console.log("Successfully deleted worker:", delResult.name);
  } else {
    console.log("No invalid worker with phone '+91' found.");
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
