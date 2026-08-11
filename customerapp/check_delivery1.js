const fs = require('fs');
const path = require('path');

function checkImageHeader(filePath) {
  const buffer = fs.readFileSync(filePath);
  const header = buffer.toString('hex', 0, 8);
  console.log(`File: ${path.basename(filePath)}`);
  console.log(`Size: ${(buffer.length / 1024 / 1024).toFixed(2)} MB (${buffer.length} bytes)`);
  console.log(`Hex Header: ${header}`);
  
  if (header.startsWith('89504e470d0a1a0a')) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    console.log(`Type: PNG, Resolution: ${width}x${height}`);
  } else if (header.startsWith('ffd8ffe0') || header.startsWith('ffd8ffe1')) {
    console.log(`Type: JPEG/JPG`);
  } else if (header.startsWith('52494646') && buffer.toString('ascii', 8, 12) === 'WEBP') {
    console.log(`Type: WEBP`);
  } else {
    console.log(`Type: Unknown`);
  }
}

checkImageHeader('c:\\Users\\ADMIN\\Desktop\\helpkart2\\customerapp\\assets\\n2pics\\delivery1.png');
