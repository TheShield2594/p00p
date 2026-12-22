#!/usr/bin/env node
// The p00p command.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { compile } from './compiler.js';

const HELP = `Usage:
  p00p build <file.p00p> [--out <folder>]   Make the HTML (default folder: dist)
  p00p check <file.p00p>                    Look for mistakes without writing anything

Add --json to either one to get the result as data, for scripts and AI agents.`;

const TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

// Pictures that sit next to the source and are named in it get packed into the page.
function pictures(file, source) {
  const dir = dirname(resolve(file));
  const found = readdirSync(dir).filter((f) => TYPES[extname(f).toLowerCase()] && source.includes(f));
  return Object.fromEntries(
    found.map((f) => [f, `data:${TYPES[extname(f).toLowerCase()]};base64,${readFileSync(join(dir, f)).toString('base64')}`]),
  );
}

function main(args) {
  const json = args.includes('--json');
  const rest = args.filter((a) => a !== '--json');
  let out = 'dist';
  const at = rest.indexOf('--out');
  if (at >= 0) out = rest.splice(at, 2)[1];
  const [command, file, ...extra] = rest;
  if (command === 'help' || command === '--help') {
    console.log(HELP);
    return 0;
  }
  if (!['build', 'check'].includes(command) || !file || !out || extra.length) {
    console.error(HELP);
    return 2;
  }

  let source;
  try {
    source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    if (json) console.log(JSON.stringify({ ok: false, problem: `Can't read ${file}` }));
    else console.error(`Can't read ${file}`);
    return 2;
  }

  let result;
  try {
    result = compile(source, pictures(file, source));
  } catch (e) {
    if (e.line === undefined) throw e; // a bug in P00P, not in the program
    const code = source.split('\n')[e.line - 1];
    if (json)
      console.log(JSON.stringify({ ok: false, file, line: e.line, code, problem: e.message, hint: e.hint, fix: e.fix }, null, 2));
    else console.error(`${basename(file)}, line ${e.line}: ${e.message}\n\n  ${code.trim()}\n\n${e.hint}`);
    return 1;
  }

  const files = result.pages.map((p) => join(out, p.file));
  if (command === 'build') {
    mkdirSync(out, { recursive: true });
    result.pages.forEach((p, i) => writeFileSync(files[i], p.html));
  }
  if (json) console.log(JSON.stringify({ ok: true, checks: result.checks, files: command === 'build' ? files : [] }, null, 2));
  else {
    const checks = result.checks ? ` ${result.checks} check${result.checks === 1 ? '' : 's'} passed.` : '';
    console.log(command === 'build' ? `Made ${files.join(', ')}.${checks}` : `No mistakes found.${checks}`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
