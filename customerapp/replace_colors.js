const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

const replacements = [
    { regex: /#5B5CEB/ig, replacement: '#063970' },
    { regex: /#2563EB/ig, replacement: '#063970' },
    { regex: /#1a56db/ig, replacement: '#063970' },
    { regex: /#10b981/ig, replacement: '#2ea01b' },
    // Tailwind classes replacement
    { regex: /text-emerald-500/g, replacement: 'text-[#2ea01b]' },
    { regex: /text-emerald-600/g, replacement: 'text-[#2ea01b]' },
    { regex: /bg-emerald-50\/50/g, replacement: 'bg-[#eaf5e8]/50' }, // special tailwind opacity
    { regex: /bg-emerald-50/g, replacement: 'bg-[#eaf5e8]' }, // light green
    { regex: /bg-emerald-100/g, replacement: 'bg-[#d5ecd1]' },
    { regex: /bg-emerald-500/g, replacement: 'bg-[#2ea01b]' },
    { regex: /bg-emerald-600/g, replacement: 'bg-[#2ea01b]' },
    { regex: /border-emerald-500/g, replacement: 'border-[#2ea01b]' },
    
    // Replace indigo with primary
    { regex: /text-indigo-600/g, replacement: 'text-primary-600' },
    { regex: /text-indigo-500/g, replacement: 'text-primary-500' },
    { regex: /bg-indigo-600/g, replacement: 'bg-primary-600' },
    { regex: /bg-indigo-500/g, replacement: 'bg-primary-500' },
    { regex: /bg-indigo-50/g, replacement: 'bg-primary-50' },
    { regex: /text-indigo-800/g, replacement: 'text-primary-800' },
    
    // Replace blue with primary
    { regex: /bg-blue-600/g, replacement: 'bg-primary-600' },
    { regex: /text-blue-600/g, replacement: 'text-primary-600' },
    { regex: /bg-blue-500/g, replacement: 'bg-primary-500' },
    { regex: /text-blue-500/g, replacement: 'text-primary-500' },
    { regex: /bg-blue-50/g, replacement: 'bg-primary-50' },
    { regex: /text-blue-800/g, replacement: 'text-primary-800' },
];

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else {
            if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.js') || file.endsWith('.jsx')) {
                results.push(file);
            }
        }
    });
    return results;
}

const files = walk(srcDir);
let changedFiles = 0;

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;
    
    replacements.forEach(r => {
        content = content.replace(r.regex, r.replacement);
    });

    if (content !== original) {
        fs.writeFileSync(file, content, 'utf8');
        changedFiles++;
    }
});

console.log(`Replaced colors in ${changedFiles} files.`);
