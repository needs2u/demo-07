const fs = require('fs');
const code = fs.readFileSync('temp_apk/assets/index.android.bundle', 'utf8');

// Find the string 'HomeScreen'
let index = code.indexOf('function HomeScreen');
if (index === -1) {
  index = code.indexOf('var HomeScreen=');
}
if (index === -1) {
  index = code.indexOf('const HomeScreen=');
}
if (index === -1) {
  index = code.indexOf('HomeScreen=function');
}

if (index !== -1) {
    // extract 10000 chars before and 20000 chars after
    const start = Math.max(0, index - 2000);
    const end = Math.min(code.length, index + 30000);
    const chunk = code.substring(start, end);
    fs.writeFileSync('extracted_homescreen.js', chunk);
    console.log('Extracted around index:', index);
} else {
    console.log('HomeScreen not found directly. Let us try just finding the string HomeScreen.');
    const matches = [...code.matchAll(/HomeScreen/g)];
    if (matches.length > 0) {
        const start = Math.max(0, matches[0].index - 2000);
        const end = Math.min(code.length, matches[0].index + 30000);
        fs.writeFileSync('extracted_homescreen.js', code.substring(start, end));
        console.log('Found ', matches.length, 'occurrences of HomeScreen, extracted around first.');
    } else {
        console.log('HomeScreen not found at all.');
    }
}
