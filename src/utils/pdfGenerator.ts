export const generatePdfFromHtml = async (html: string): Promise<Buffer> => {
  // Dynamically import ESM modules
  const puppeteer = (await import('puppeteer-core')).default;
  const chromium = (await import('@sparticuz/chromium')).default as any;

  // NODE_ENV isn't reliably set to 'production' in every deployment environment
  // (e.g. Railway doesn't set it by default), which previously left this on the
  // Windows-only Chrome path in production and silently broke every PDF
  // (and therefore every invoice/payout email, since they're sent only after
  // the PDF is generated) on the Linux server. Detect by actual OS instead.
  const isWindows = process.platform === 'win32';

  let executablePath: string | undefined;
  if (isWindows) {
    // Default Windows Chrome path, can be overridden by env variable
    executablePath = process.env.CHROME_EXECUTABLE_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  } else {
    executablePath = await chromium.executablePath();
  }

  const browser = await puppeteer.launch({
    args: isWindows ? puppeteer.defaultArgs() : (await Promise.resolve(chromium.args)) as any,
    defaultViewport: (await Promise.resolve(chromium.defaultViewport)) as any,
    executablePath,
    headless: (await Promise.resolve(chromium.headless)) as any,
  });

  const page = await browser.newPage();
  
  await page.setContent(html, { waitUntil: 'domcontentloaded' });
  
  const pdfBuffer = await page.pdf({
    format: 'A4',
    printBackground: true,
    margin: {
      top: '20px',
      right: '20px',
      bottom: '20px',
      left: '20px'
    }
  });

  await browser.close();
  
  return Buffer.from(pdfBuffer);
};
