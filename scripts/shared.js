// Reads the examples folder and makes the spec.
import { readFileSync, readdirSync } from 'node:fs';
import { makeSpec } from '../src/reference.js';

const dir = new URL('../examples/', import.meta.url);
const read = (name) => readFileSync(new URL(name, dir), 'utf8');

export const titles = JSON.parse(read('index.json'));
export const examples = Object.fromEntries(Object.keys(titles).map((slug) => [slug, read(`${slug}.p00p`)]));
export const pictures = Object.fromEntries(
  readdirSync(dir)
    .filter((f) => f.endsWith('.svg'))
    .map((f) => [f, 'data:image/svg+xml,' + encodeURIComponent(read(f).trim())]),
);
export const spec = makeSpec(examples);
