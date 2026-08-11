const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (dirPath.includes('node_modules')) return;
    isDirectory ? walkDir(dirPath, callback) : callback(dirPath);
  });
}

const tsxFiles = [];
walkDir(path.join(__dirname, 'src'), function(filePath) {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    tsxFiles.push(filePath);
  }
});

tsxFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  try {
    const ast = parser.parse(content, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
    });

    traverse(ast, {
      JSXText(path) {
        // Find JSXText that has non-whitespace characters
        const text = path.node.value;
        if (text.trim().length > 0) {
          // Check if parent is JSXElement and its name is NOT Text
          const parent = path.parent;
          if (parent && parent.type === 'JSXElement') {
            const nameNode = parent.openingElement.name;
            if (nameNode.type === 'JSXIdentifier' && nameNode.name !== 'Text') {
              console.log(`Found raw text inside <${nameNode.name}> in ${file}:${path.node.loc.start.line}`);
              console.log(`Text: "${text.trim()}"`);
            }
          }
        }
      },
      JSXExpressionContainer(path) {
        // Check for {variable && <Component>} where variable is a string or number
        // We can't know the type of variable statically, but we can look for .length without > 0
        const expression = path.node.expression;
        if (expression.type === 'LogicalExpression' && expression.operator === '&&') {
           const left = expression.left;
           if (left.type === 'MemberExpression' && left.property.name === 'length') {
             console.log(`Found .length && inside { } in ${file}:${path.node.loc.start.line}`);
           }
           // if left is a string literal
           if (left.type === 'StringLiteral') {
             console.log(`Found string literal && inside { } in ${file}:${path.node.loc.start.line}`);
           }
        }
      }
    });
  } catch (e) {
    // console.error(`Error parsing ${file}: ${e.message}`);
  }
});
