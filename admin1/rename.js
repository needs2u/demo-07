import fs from 'fs';
import path from 'path';

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

const dirToWalk = path.resolve('src');
walkDir(dirToWalk, (filePath) => {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;
    content = content.replace(/HelpKart/g, 'needs2u');
    content = content.replace(/helpkart/g, 'needs2u');
    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated: ${filePath}`);
    }
  }
});

let indexHtmlPath = path.resolve('index.html');
if (fs.existsSync(indexHtmlPath)) {
  let content = fs.readFileSync(indexHtmlPath, 'utf8');
  let original = content;
  content = content.replace(/HelpKart/g, 'needs2u');
  content = content.replace(/helpkart/g, 'needs2u');
  if (content !== original) {
    fs.writeFileSync(indexHtmlPath, content, 'utf8');
    console.log(`Updated: ${indexHtmlPath}`);
  }
}
