// @ts-nocheck
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const mockB2BBusinesses = [
  { name: 'Apex Manufacturing Solutions', category: 'Manufacturing', rating: 4.8, reviews: 124, location: 'Mumbai, MH', email: 'contact@apex.com', description: 'Leading manufacturer of customized plastic injection molds and automotive spare parts.', images: ['https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600'], isSponsored: true, isVerified: true },
  { name: 'Global Logistics Hub', category: 'Logistics & Freight', rating: 4.5, reviews: 89, location: 'Delhi, DL', email: 'info@globallogistics.com', description: 'Door-to-door bulk transportation, container storage, and international customs clearance.', images: ['https://images.unsplash.com/photo-1586528116311-ad8ed7c156f7?auto=format&fit=crop&q=80&w=600'], isSponsored: true, isVerified: true },
  { name: 'TechPro IT Services', category: 'Software & AI', rating: 4.9, reviews: 210, location: 'Bangalore, KA', email: 'sales@techpro.in', description: 'Enterprise software consulting, machine learning integrations, and dedicated support teams.', images: ['https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&q=80&w=600'], isSponsored: false, isVerified: true },
  { name: 'MedLife Pharma', category: 'Pharmaceuticals', rating: 4.6, reviews: 310, location: 'Hyderabad, TS', email: 'supply@medlife.com', description: 'Wholesale distributor of certified medical formulations, tablets, syrups, and surgical masks.', images: ['https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&q=80&w=600'], isSponsored: false, isVerified: true },
  { name: 'AgriCorp Ltd', category: 'Agriculture', rating: 4.2, reviews: 50, location: 'Vijayawada, AP', email: 'contact@agricorp.org', description: 'Organic farm seeds, pesticide formulations, tractor parts, and wholesale farming supplies.', images: ['https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&q=80&w=600'], isSponsored: false, isVerified: false },
  { name: 'SolarFuture Energy', category: 'Solar & Renewable', rating: 4.7, reviews: 75, location: 'Pune, MH', email: 'quotes@solarfuture.com', description: 'Wholesale supplier of monocrystalline silicon solar panels, grid-tie inverters, and battery banks.', images: ['https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&q=80&w=600'], isSponsored: true, isVerified: true }
];

async function main() {
  console.log('Seeding B2B Businesses...');
  
  // Clean existing B2B Businesses first
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "B2BBusiness" RESTART IDENTITY CASCADE;');

  for (const biz of mockB2BBusinesses) {
    await (prisma as any).b2BBusiness.create({
      data: biz
    });
  }

  console.log('B2B Businesses seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
