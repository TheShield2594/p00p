// Every .p00p file in tests/pages must make the .html next to it.
// Every .p00p file in tests/errors must fail in the way the .json next to it says.
// To accept new results: npm run test:update, then read the diff before you commit it.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { applyFix, compile, engine } from '../src/compiler.js';
import { REF } from '../src/reference.js';
import { buildPlayground } from '../scripts/build-playground.js';
import { examples, spec } from '../scripts/shared.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const update = process.env.UPDATE === '1';
const cases = (folder) =>
  readdirSync(join(root, 'tests', folder))
    .filter((f) => f.endsWith('.p00p'))
    .map((f) => [f, join(root, 'tests', folder, f)]);
const failure = (source) => {
  try {
    compile(source);
  } catch (e) {
    assert.notEqual(e.line, undefined, `the compiler crashed: ${e.stack}`);
    return e;
  }
  return null;
};
function matches(path, got) {
  if (update || !existsSync(path)) {
    assert.ok(update, `${path} is missing. Make it with: npm run test:update`);
    writeFileSync(path, got);
  } else assert.equal(got, readFileSync(path, 'utf8'));
}

for (const [name, path] of cases('pages'))
  test(`page: ${name}`, () => {
    const { pages } = compile(readFileSync(path, 'utf8'));
    matches(path.replace('.p00p', '.html'), pages.map((p) => `<!-- ${p.file}: ${p.title} -->\n${p.body}`).join('\n'));
  });

for (const [name, path] of cases('errors'))
  test(`error: ${name}`, () => {
    const source = readFileSync(path, 'utf8');
    const e = failure(source);
    assert.ok(e, 'this should have failed, but it compiled');
    matches(
      path.replace('.p00p', '.json'),
      JSON.stringify({ line: e.line, problem: e.message, hint: e.hint, fix: e.fix }, null, 2) + '\n',
    );
    if (e.fix) assert.notEqual(applyFix(source, e.line, e.fix), source, 'the suggested fix changes nothing');
  });

for (const [slug, source] of Object.entries(examples))
  test(`example: ${slug}`, () => {
    const e = failure(source);
    if (slug === 'broken') assert.equal(e?.line, 6);
    else assert.equal(e, null, e && `line ${e.line}: ${e.message}`);
  });

test('buttons change state, and the page shows it', () => {
  const { prog } = compile(examples.counter);
  const game = engine(prog);
  game.render('/');
  game.press(0);
  game.render('/');
  game.press(0);
  assert.match(game.render('/'), /Score: 2[\s\S]*Best ever: 2/);
  game.press(1);
  assert.match(game.render('/'), /Score: 0[\s\S]*Best ever: 2/);
});

test('saved values survive, state does not', () => {
  const box = new Map();
  const store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const { prog } = compile(examples.counter);
  const first = engine(prog, { store });
  first.render('/');
  first.press(0);
  first.save();
  assert.match(engine(prog, { store }).render('/'), /Score: 0[\s\S]*Best ever: 1/);
});

test('a state copied from a let never changes the let', () => {
  const { prog } = compile(
    'let start = { a: 1 }\nstate now = start\ndo go() { now.a += 1 }\npage "p" { text "{start.a} {now.a}" }',
  );
  const e = engine(prog);
  e.act(prog.dos.go.body);
  assert.match(e.render('/'), /1 2/);
});

test('Duck Dash can be played for a minute without losing a heart', () => {
  const { prog } = compile(examples['duck-dash']);
  const game = engine(prog);
  const now = game.glob;
  const press = () => game.act(prog.ons[0].body);
  press();
  for (let frame = 0; frame < 3600; frame++) {
    const pace = Math.min(4 + now.bread / 8, 11);
    const soon = now.things.some((t) => {
      const frames = (t.x - now.duckX) / pace;
      return t.kind !== 'bread' && frames > 0 && frames < (t.kind === 'log' ? 14 : 17);
    });
    if (soon && (now.duck.hops === 0 || (now.duck.hops === 1 && now.duck.fall > 3))) press();
    game.act(prog.every[0].body);
  }
  assert.equal(now.playing, true);
  assert.equal(now.hearts, 3);
  assert.ok(now.bread > 0);
});

test('SPEC.md is up to date (npm run spec)', () => assert.equal(readFileSync(join(root, 'SPEC.md'), 'utf8'), spec));

test('the spec mentions every word in the language', async () => {
  const { WORDS, TOP } = await import('../src/compiler.js');
  const words = REF.map((r) => r.join(' ')).join(' ');
  for (const w of [...WORDS, ...TOP]) assert.match(words, new RegExp(`\\b${w}\\b`), `${w} is not in src/reference.js`);
});

test('the playground builds into one working script', () => {
  const html = buildPlayground();
  const code = html.match(/<script id="compiler">([\s\S]*?)<\/script>/)[1];
  const P00P = new Function(`${code}; return P00P`)();
  assert.match(P00P.compile('page "Hi" { text "yes" }').pages[0].html, /<p>yes<\/p>/);
});

test('command line: build, check and --json', () => {
  const cli = join(root, 'src/cli.js');
  const out = mkdtempSync(join(tmpdir(), 'p00p-'));
  execFileSync('node', [cli, 'build', join(root, 'examples/two-pages.p00p'), '--out', out]);
  assert.deepEqual(readdirSync(out).sort(), ['about.html', 'index.html']);
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /src="data:image\/svg\+xml;base64,/);
  const bad = spawnSync('node', [cli, 'check', join(root, 'examples/broken.p00p'), '--json'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).fix.new, 'text');
});
