const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();

  // Navigate to the checkout page
  const url = 'http://localhost:5000/public/checkout.html?amount=100&currency=INR&key_id=rzp_test_TO1jGyTHvnPMqU&bookingId=test_booking';
  console.log('Navigating to checkout URL:', url);
  await page.goto(url, { waitUntil: 'networkidle2' });

  console.log('Waiting for Razorpay modal...');
  
  try {
    // Razorpay creates an iframe, wait for it
    await page.waitForSelector('iframe.razorpay-checkout-frame', { timeout: 15000 });
    console.log('Razorpay iframe found. We cannot easily interact with the cross-origin iframe to type card details automatically via this simple script due to Razorpay security and CAPTCHAs.');
    console.log('However, the modal successfully loaded, proving that /create-order works and the frontend script initialized!');
  } catch (err) {
    console.error('Failed to find Razorpay modal:', err.message);
  }

  await browser.close();
})();
