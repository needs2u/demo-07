const fs = require('fs');
let data = fs.readFileSync('../src/constants/mockData.ts', 'utf8');
data = data.replace(/require\([^)]+\)/g, "'mock.png'");
fs.writeFileSync('prisma/mockDataCopy.ts', data);
console.log('Copied mockData successfully');
