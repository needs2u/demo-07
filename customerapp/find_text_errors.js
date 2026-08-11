const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(dirPath);
  });
}

const tsxFiles = [];
walkDir(path.join(__dirname, 'src'), function(filePath) {
  if (filePath.endsWith('.tsx')) {
    tsxFiles.push(filePath);
  }
});

let found = false;
tsxFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  // Check for expressions like {stringVar && <...>}
  // Look for any && outside of <Text> tags. We'll just print all && inside {}
  const lines = content.split('\n');
  lines.forEach((line, index) => {
    if (line.match(/\{.*&&\s*</)) {
      if (!line.includes('.length > 0') && !line.includes('===') && !line.includes('!==') && !line.includes('!')) {
         console.log(`Potential issue in ${file}:${index + 1}`);
         console.log(line);
         found = true;
      }
    }
    // Also check for raw strings outside Text
    // This is harder with regex, but let's check for > followed by letters then <
    // but not <Text> or </Text>
    const matches = line.match(/>([^<{}]+)</g);
    if (matches) {
       matches.forEach(m => {
          const text = m.substring(1, m.length - 1).trim();
          if (text.length > 0) {
             // Check if it's inside Text
             // Rough heuristic: if line contains <Text or </Text>, ignore
             if (!line.includes('<Text') && !line.includes('</Text>')) {
                console.log(`Possible raw text in ${file}:${index + 1}`);
                console.log(line);
                found = true;
             }
          }
       });
    }
  });
});
if (!found) console.log('No potential issues found with simple heuristic.');
