const fs = require('fs');
const file = 'e:/OHG Projects/customerapp/admin/src/routes/bookings.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace literal "\`" with "`"
content = content.replace(/\\`/g, '`');

// Replace literal "\$" with "$"
content = content.replace(/\\\$/g, '$');

fs.writeFileSync(file, content);
