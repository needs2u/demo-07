const fs = require('fs');
const path = require('path');

const srcDir = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\a235d3b4-39e5-4745-ab07-77f3609a0eb8';
const destDir = 'c:\\Users\\ADMIN\\Desktop\\helpkart2\\customerapp\\assets';

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

const fileMap = {
  'media__1779084432707.png': 'onboarding_people.png',
  'media__1779084470101.png': 'register_people.png',
  'media__1779108592958.png': 'home_people.png'
};

Object.entries(fileMap).forEach(([srcFile, destFile]) => {
  const srcPath = path.join(srcDir, srcFile);
  const destPath = path.join(destDir, destFile);
  
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Successfully synced: ${srcFile} -> ${destFile}`);
  } else {
    console.error(`Source file not found: ${srcPath}`);
  }
});

console.log('Media asset synchronization complete!');
