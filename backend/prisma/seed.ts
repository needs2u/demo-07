import { PrismaClient } from '@prisma/client';
import { MOCK_CATEGORIES, MOCK_SUBCATEGORIES, MOCK_WORKERS } from './mockDataCopy';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Database...');

  // Clean existing data
  await prisma.bookingMessage.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.message.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.workerKYC.deleteMany();
  await prisma.workerBankInfo.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.worker.deleteMany();
  await prisma.subcategory.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.company.deleteMany();

  // 1. Seed Categories
  for (const cat of MOCK_CATEGORIES) {
    await prisma.category.create({
      data: {
        id: cat.id,
        title: cat.title,
        subtitle: cat.subtitle,
        icon: cat.icon,
        image: cat.image || '',
      }
    });
  }

  // 2. Seed Subcategories
  for (const subcat of MOCK_SUBCATEGORIES) {
    await prisma.subcategory.create({
      data: {
        id: subcat.id,
        categoryId: subcat.categoryId,
        name: subcat.name,
        description: subcat.description,
        icon: subcat.icon,
        imageKey: subcat.imageKey || '',
        price: 500, // Default mock price
        estimatedTime: '2 hrs' // Default mock time
      }
    });
  }

  // 3. Seed Workers
  for (const subcategoryId of Object.keys(MOCK_WORKERS)) {
    const workers = MOCK_WORKERS[subcategoryId];
    for (const w of workers) {
      // Create worker and link to subcategory
      await prisma.worker.upsert({
        where: { id: w.id },
        update: {
          subcategories: {
            connect: { id: subcategoryId }
          }
        },
        create: {
          id: w.id,
          name: w.name,
          phone: w.phoneNumber || '+910000000000',
          rating: w.rating,
          reviews: w.reviewsCount,
          completedJobs: w.jobsCompleted,
          isAvailable: w.availability === 'Available',
          avatar: w.avatar,
          subcategories: {
            connect: { id: subcategoryId }
          }
        }
      });
    }
  }

  // 4. Seed Subscription Plans
  console.log('Seeding Subscription Plans...');
  const subscriptionPlans = [
    {
      name: 'Silver Plan',
      price: '₹499/mo',
      status: 'Active',
      subs: 42,
      mrr: '₹20,958',
      churn: '2.4%',
    },
    {
      name: 'Gold Plan',
      price: '₹999/mo',
      status: 'Active',
      subs: 128,
      mrr: '₹127,872',
      churn: '1.1%',
    },
    {
      name: 'Platinum Plan',
      price: '₹1,999/mo',
      status: 'Active',
      subs: 8,
      mrr: '₹15,992',
      churn: '4.5%',
    },
    {
      name: 'Basic Trial',
      price: '₹0/mo',
      status: 'Pending',
      subs: 15,
      mrr: '₹0',
      churn: '12.0%',
    },
  ];

  for (const plan of subscriptionPlans) {
    await prisma.subscriptionPlan.create({
      data: plan,
    });
  }

  // 5. Seed Companies (Enterprise Subscriptions)
  console.log('Seeding Enterprise Companies...');
  const companies = [
    {
      name: 'TechSolutions Inc.',
      industry: 'Technology',
      employees: 250,
      contract: '₹45,000/mo',
      sla: '99.9%',
      status: 'Active',
    },
    {
      name: 'Global Retail Corp',
      industry: 'Retail',
      employees: 1200,
      contract: '₹180,000/mo',
      sla: '99.99%',
      status: 'Active',
    },
    {
      name: 'Nexus Logistics',
      industry: 'Logistics',
      employees: 450,
      contract: '₹75,000/mo',
      sla: '99.5%',
      status: 'Renewal',
    },
    {
      name: 'Alpha Finance',
      industry: 'Finance',
      employees: 80,
      contract: '₹25,000/mo',
      sla: '99.9%',
      status: 'Pending',
    },
  ];

  for (const company of companies) {
    await prisma.company.create({
      data: company,
    });
  }

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
