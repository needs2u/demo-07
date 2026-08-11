const fs = require('fs');
const path = require('path');

const srcDir = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\a235d3b4-39e5-4745-ab07-77f3609a0eb8';
const destDir = 'c:\\Users\\ADMIN\\Desktop\\helpkart2\\customerapp\\assets\\services';

// Ensure destination directory exists
if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

const fileMap = {
  'hourly_bookings_1779167405822.png': 'hourly_bookings.png',
  'bathroom_cleaning_1779167425090.png': 'bathroom_cleaning.png',
  'fridge_cleaning_1779167444440.png': 'fridge_cleaning.png',
  'packing_unpacking_1779167461302.png': 'packing_unpacking.png',
  'utensils_1779167483240.png': 'utensils.png',
  'kitchen_prep_1779167503794.png': 'kitchen_prep.png',
  'dusting_wiping_1779167524375.png': 'dusting_wiping.png',
  'sweeping_mopping_1779167545513.png': 'sweeping_mopping.png',
  'pre_party_clean_1779167563296.png': 'pre_party_clean.png',
  'wardrobe_cleaning_1779167581827.png': 'wardrobe_cleaning.png',
  'after_party_clean_1779167598574.png': 'after_party_clean.png',
  'ironing_folding_1779167614805.png': 'ironing_folding.png',
  'window_cleaning_1779167634416.png': 'window_cleaning.png',
  'laundry_1779167652094.png': 'laundry.png',
  'kitchen_cleaning_1779167669681.png': 'kitchen_cleaning.png',
  'balcony_cleaning_1779167687024.png': 'balcony_cleaning.png',
  'fan_cleaning_1779167703135.png': 'fan_cleaning.png'
};

Object.entries(fileMap).forEach(([srcFile, destFile]) => {
  const srcPath = path.join(srcDir, srcFile);
  const destPath = path.join(destDir, destFile);
  
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Successfully copied ${srcFile} -> ${destFile}`);
  } else {
    console.error(`Source file not found: ${srcPath}`);
  }
});

console.log('Asset synchronization completed successfully!');
