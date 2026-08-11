const fs = require('fs');
const https = require('https');

const content = fs.readFileSync('src/constants/ServiceIcons.ts', 'utf8');
const urls = [];
const regex = /'https:\/\/img\.icons8\.com\/fluency\/96\/([^']+)'/g;
let match;
while ((match = regex.exec(content)) !== null) {
  urls.push({ name: match[1], url: `https://img.icons8.com/color/96/${match[1]}` });
}

async function checkUrls() {
  const invalid = [];
  for (const item of urls) {
    await new Promise((resolve) => {
      https.get(item.url, (res) => {
        if (res.statusCode !== 200) {
          invalid.push(`${item.name} (${res.statusCode})`);
        }
        res.resume();
        resolve();
      }).on('error', (err) => {
        invalid.push(`${item.name} (Error: ${err.message})`);
        resolve();
      });
    });
  }
  console.log('Invalid Icons in COLOR pack:', invalid);
}

checkUrls();
