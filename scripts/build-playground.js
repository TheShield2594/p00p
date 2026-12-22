// Packs the compiler, examples and page into one file: dist/index.html. Run it with: npm run playground
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { VERSION } from '../src/reference.js';
import { examples, pictures, spec, titles } from './shared.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const plain = (path) =>
  read(path)
    .replace(/^import .*;\n/gm, '')
    .replace(/^export \{ \w+ \};\n/gm, '')
    .replace(/^export /gm, '');
const json = (x) => JSON.stringify(x, null, 1).replace(/</g, '\\u003c');

export function buildPlayground() {
  const compiler = `
const P00P = (() => {
${plain('src/kit.js')}
${plain('src/compiler.js')}
${plain('src/reference.js')}
const SPEC = ${json(spec)};
return { compile, applyFix, css, mount, engine, WORDS, TOP, esc, REF, SPEC };
})();
`;
  if (/<\/script/i.test(compiler)) throw new Error('The compiler source has a closing script tag. Write it as <\\/script>.');
  const named = Object.fromEntries(Object.entries(examples).map(([slug, code]) => [titles[slug], code]));
  const fill = (html, mark, text) => {
    if (!html.includes(mark)) throw new Error(`playground/index.html is missing ${mark}`);
    return html.replace(mark, () => text);
  };
  let html = read('playground/index.html');
  html = fill(html, '/*COMPILER*/', compiler);
  html = fill(html, '/*FILES*/{}', json(pictures));
  html = fill(html, '/*EXAMPLES*/{}', json(named));
  return fill(html, '<!--VERSION-->', VERSION);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../dist/index.html', import.meta.url), buildPlayground());
  console.log('Wrote dist/index.html');
}
