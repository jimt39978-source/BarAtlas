import fs from 'fs';

// Read the file and fix all encoding issues
const content = fs.readFileSync('attached_assets/recipes_library.json_1755722657521.json', 'utf-8');

// Fix all encoding issues
let fixedContent = content
  .replace(/\uFFFD/g, '-') // Replace replacement characters with dashes
  .replace(/â€™/g, "'") // Fix curly apostrophes
  .replace(/â€œ/g, '"') // Fix left curly quotes
  .replace(/â€/g, '"') // Fix right curly quotes  
  .replace(/â€"/g, '-') // Fix em dashes
  .replace(/â€¦/g, '...') // Fix ellipsis
  .replace(/â€˜/g, "'") // Fix left single quote
  .replace(/â€™/g, "'") // Fix right single quote
  .replace(/â€"/g, '-') // Fix en dash
  .replace(/â€"/g, '-') // Fix em dash
  .replace(/Ã©/g, 'e') // Fix accented e
  .replace(/Ã¨/g, 'e') // Fix accented e
  .replace(/Ã /g, 'a') // Fix accented a
  .replace(/[^\x20-\x7E\r\n\t]/g, '-'); // Replace any remaining non-ASCII with dash

// Write the fixed content back
fs.writeFileSync('attached_assets/recipes_library.json_1755722657521.json', fixedContent, 'utf-8');

console.log('✅ Fixed encoding issues in recipe library');
console.log('Replaced replacement characters and non-ASCII characters with proper symbols');