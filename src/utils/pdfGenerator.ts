export const generatePdfFromHtml = async (html: string): Promise<Buffer> => {
  // Dynamically import ESM modules
  const puppeteer = (await import('puppeteer-core')).default;
  const chromium = (await import('@sparticuz/chromium')).default as any;

  const isLocal = process.env.NODE_ENV !== 'production';
  
  let executablePath: string | undefined;
  if (isLocal) {
    // Default Windows Chrome path, can be overridden by env variable
    executablePath = process.env.CHROME_EXECUTABLE_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  } else {
    executablePath = await chromium.executablePath();
  }

  const browser = await puppeteer.launch({
    args: isLocal ? puppeteer.defaultArgs() : (await Promise.resolve(chromium.args)) as any,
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
