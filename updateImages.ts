import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const b2bImages: Record<string, string> = {
  'Pharmaceuticals': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&q=80&w=600',
  'Logistics & Freight': 'https://images.unsplash.com/photo-1586528116311-ad8ed7c156f7?auto=format&fit=crop&q=80&w=600',
  'Software & AI': 'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&q=80&w=600',
  'Agriculture': 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&q=80&w=600',
  'Solar & Renewable': 'https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&q=80&w=600',
  'Machinery': 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600',
  'Medical Equipment': 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=600',
  'Textiles': 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=600',
  'Electronics': 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600',
  'Furniture': 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&q=80&w=600',
  'Packaging': 'https://images.unsplash.com/photo-1577705998148-6da4f3963bc8?auto=format&fit=crop&q=80&w=600',
  'Jewellery': 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&q=80&w=600',
  'Toys': 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&q=80&w=600',
  'Food Processing': 'https://images.unsplash.com/photo-1587595431973-160d0d94add1?auto=format&fit=crop&q=80&w=600',
  'Healthcare': 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&q=80&w=600',
  'Medical Coding / BPO': 'https://images.unsplash.com/photo-1590650153855-d9e808231d41?auto=format&fit=crop&q=80&w=600',
  'Legal & CA': 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&q=80&w=600',
  'Education & Training': 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&q=80&w=600'
};

const rentalImages: Record<string, string> = {
  'Villa': 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800',
  'Apartment': 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800',
  'PG/Hostel': 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800',
  'PG / Hostel': 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800',
  'Commercial Space': 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',
  'Commercial': 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',
  'House': 'https://images.unsplash.com/photo-1518780664697-55e3ad937233?w=800',
  'Warehouse': 'https://images.unsplash.com/photo-1586528116311-ad8ed7c156f7?w=800',
  'Coworking': 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?w=800'
};

async function main() {
  console.log('Fetching subcategories...');
  const subcats = await prisma.subcategory.findMany({
    include: { category: true }
  });

  for (const sub of subcats) {
    if (sub.category.title.toLowerCase().includes('b2b')) {
      const img = b2bImages[sub.name];
      if (img) {
        console.log(`Updating ${sub.name}`);
        await prisma.subcategory.update({
          where: { id: sub.id },
          data: { imageKey: img }
        });
      }
    } else if (sub.category.title.toLowerCase().includes('rental')) {
      const img = rentalImages[sub.name];
      if (img) {
        console.log(`Updating ${sub.name}`);
        await prisma.subcategory.update({
          where: { id: sub.id },
          data: { imageKey: img }
        });
      }
    }
  }
  console.log('Done!');
}

main().catch(console.error).finally(() => prisma.$disconnect());
