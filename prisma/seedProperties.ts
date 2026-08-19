import { PrismaClient } from '@prisma/client';
// @ts-ignore
import { featuredProperties } from '../../customerapp/src/screens/rentals/data/mockData.js';

const prisma = new PrismaClient();

async function seedProperties() {
  console.log('Seeding properties...');
  
  // Create or find a dummy user for the property owner
  let owner = await prisma.user.findFirst({ where: { email: 'owner@example.com' } });
  if (!owner) {
    owner = await prisma.user.create({
      data: {
        name: 'Property Owner',
        email: 'owner@example.com',
        passwordHash: 'dummyhash',
        phone: '1234567890',
        role: 'customer'
      }
    });
  }

  for (const p of featuredProperties) {
    const existing = await prisma.property.findFirst({ where: { title: p.title } });
    if (!existing) {
      await prisma.property.create({
        data: {
          title: p.title,
          location: p.location,
          price: p.price,
          area: p.area,
          furnishing: p.furnishing,
          rating: p.rating,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          type: p.type,
          verified: p.verified,
          noBrokerage: p.noBrokerage,
          images: p.images,
          description: p.description,
          amenities: p.amenities,
          hostelType: p.hostelType,
          ownerId: owner.id
        }
      });
      console.log(`Created property: ${p.title}`);
    }
  }

  console.log('Properties seeded successfully.');
}

seedProperties()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
