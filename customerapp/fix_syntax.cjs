const fs = require('fs');

const files = [
  'e:/OHG Projects/customerapp/src/screens/BookingsScreen.tsx',
  'e:/OHG Projects/customerapp/workerapp/src/screens/JobHistoryScreen.tsx'
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  content = content.replace(/\\`/g, '`');
  content = content.replace(/\\\$/g, '$');
  fs.writeFileSync(file, content);
  console.log(`Fixed ${file}`);
}
