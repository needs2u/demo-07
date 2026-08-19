const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testBookingApi() {
  try {
    const user = await prisma.user.findFirst();
    const subcat = await prisma.subcategory.findFirst();
    // we need an auth token or just bypass auth for test? 
    // better to just see if io.emit fires by adding a test route in backend
  } catch(e) {}
}
