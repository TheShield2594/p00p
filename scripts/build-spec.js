// Writes SPEC.md from src/reference.js. Run it with: npm run spec
import { writeFileSync } from 'node:fs';
import { spec } from './shared.js';

writeFileSync(new URL('../SPEC.md', import.meta.url), spec);
console.log('Wrote SPEC.md');
