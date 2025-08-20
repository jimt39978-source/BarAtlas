import fs from 'fs';

// Read the file and check the actual bytes
const content = fs.readFileSync('attached_assets/recipes_library.json_1755722657521.json', 'utf-8');

// Find the problematic line
const lines = content.split('\n');
const problematicLine = lines.find(line => line.includes('10') && line.includes('13'));

if (problematicLine) {
  console.log('Found problematic line:');
  console.log(problematicLine);
  
  // Convert to bytes to see what's actually there
  const bytes = Buffer.from(problematicLine, 'utf-8');
  console.log('\nBytes around the character:');
  console.log(bytes);
  
  // Find the byte pattern around "10" and "13"
  const str = problematicLine;
  const index10 = str.indexOf('10');
  const index13 = str.indexOf('13');
  
  if (index10 !== -1 && index13 !== -1) {
    const problematicSection = str.substring(index10, index13 + 2);
    console.log('\nProblematic section:', JSON.stringify(problematicSection));
    
    // Try different replacement strategies
    const fixed1 = problematicSection.replace(/\uFFFD/g, '-');
    const fixed2 = problematicSection.replace(/[^\x20-\x7E]/g, '-'); // Replace non-ASCII
    
    console.log('Fixed with \\uFFFD:', JSON.stringify(fixed1));
    console.log('Fixed with non-ASCII:', JSON.stringify(fixed2));
  }
}