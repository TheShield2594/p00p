// Turns P00P source into HTML: text -> tokens (lex) -> tree (parse) -> checked names (lint) -> pages (compile).
import { kit } from './kit.js';

const K = kit();
const { TAGS, BOXES, SHAPES, Oops, esc, near, own, FN, file } = K;
export const WORDS = [
  ...Object.keys(TAGS),
  ...Object.keys(BOXES),
  'link',
  'image',
  'button',
  'stage',
  'group',
  ...SHAPES,
  'for',
  'if',
];
export const TOP = ['page', 'part', 'let', 'theme', 'state', 'saved', 'do', 'fun', 'every', 'on'];
const ACTS = ['let', 'if', 'for', 'say', 'add', 'drop'];
const THEMES = { pink: '#ff9cc6', mint: '#8fe3c0', lemon: '#ffe14d', sky: '#9ad4ff' };
function lex(src, line = 1) {
  const out = [];
  let i = 0;
  const re =
    /([ \t\r]+)|(\n)|(\/\/[^\n]*)|("(?:\\[^\n]|[^"\\\n])*"?)|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(->|==|!=|<=|>=|\+=|-=|[{}()\[\],:.=<>+\-*\/%])/y;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m)
      throw new Oops(
        line,
        `P00P doesn't know the character ${src[i]}`,
        src[i] === "'" || /[“”]/.test(src[i])
          ? ['Use straight double quotes: "like this".', { do: 'quotes', label: 'Fix the quotes' }]
          : 'Delete it, or put it inside quotes.',
      );
    i = re.lastIndex;
    if (m[2]) line++;
    else if (m[4]) {
      if (m[4].length < 2 || !/^"(?:\\.|[^"\\])*"$/.test(m[4]))
        throw new Oops(line, 'This text never ends', 'Add a closing " at the end of it.', {
          do: 'endquote',
          label: 'Add the closing quote',
        });
      out.push({ t: 'str', v: m[4].slice(1, -1), line });
    } else if (m[5]) out.push({ t: 'num', v: +m[5], line });
    else if (m[6]) out.push({ t: 'id', v: m[6], line });
    else if (m[7]) out.push({ t: 'op', v: m[7], line });
  }
  out.push({ t: 'end', v: 'the end of the file', line });
  return out;
}
export function parse(src, only = 0) {
  const T = lex(src, only || 1);
  let i = 0;
  const pk = () => T[i],
    is = (v) => T[i].t !== 'str' && T[i].v === v,
    eat = (v) => is(v) && T[i++];
  const show = (k) => (k.t === 'end' ? k.v : `"${k.v}"`);
  const need = (v, why) =>
    eat(v) ||
    (() => {
      throw new Oops(
        T[i].t === 'end' || (T[i - 1] && T[i].line > T[i - 1].line) ? T[Math.max(0, i - 1)].line : T[i].line,
        `Expected ${v} but found ${show(T[i])}`,
        why,
      );
    })();
  const name = (what) => {
    if (pk().t !== 'id') throw new Oops(pk().line, `Expected ${what} but found ${show(pk())}`);
    return T[i++].v;
  };
  function tpl(s, line) {
    const v = [];
    let at = 0,
      m;
    const re = /\\(.)|\{([^{}]*)\}/g,
      push = (x) => {
        if (typeof x === 'string' && typeof v[v.length - 1] === 'string') v[v.length - 1] += x;
        else if (x !== '') v.push(x);
      };
    while ((m = re.exec(s))) {
      push(s.slice(at, m.index));
      at = re.lastIndex;
      if (m[1]) push(m[1] === 'n' ? '\n' : m[1]);
      else {
        let e;
        try {
          e = parse(m[2], line);
        } catch {
          throw new Oops(
            line,
            `Can't read {${m[2]}}`,
            'Braces hold a name or some math, like {game.name} or {price * 2}. For a real brace, write \\{.',
          );
        }
        push(e);
      }
    }
    push(s.slice(at));
    return v.length === 0
      ? { k: 'lit', v: '' }
      : v.length === 1 && typeof v[0] === 'string'
        ? { k: 'lit', v: v[0] }
        : { k: 'tpl', v, line };
  }
  const args = () => {
    const a = [];
    while (!is(')')) {
      a.push(expr());
      if (!eat(',')) break;
    }
    need(')', 'Close the bracket you opened.');
    return a;
  };
  const params = () => {
    const ps = [];
    if (eat('(')) {
      while (!is(')')) {
        ps.push(name('a name'));
        if (!eat(',')) break;
      }
      need(')', 'Close the bracket you opened.');
    }
    return ps;
  };
  function prim() {
    const k = T[i++];
    if (k.t === 'str') return tpl(k.v, k.line);
    if (k.t === 'num') return { k: 'lit', v: k.v };
    if (k.t === 'id') {
      if (k.v === 'true' || k.v === 'false') return { k: 'lit', v: k.v === 'true' };
      if (k.v === 'not') return { k: 'not', a: expr(2) };
      if (eat('(')) return { k: 'call', n: k.v, args: args(), line: k.line };
      const path = [k.v];
      while (is('.')) {
        i++;
        path.push(name('a field name'));
      }
      return { k: 'path', path, line: k.line };
    }
    if (k.t === 'op') {
      if (k.v === '(') {
        const e = expr();
        need(')', 'Close the bracket you opened.');
        return e;
      }
      if (k.v === '-') return { k: 'bin', op: '-', a: { k: 'lit', v: 0 }, b: prim(), line: k.line };
      if (k.v === '[') {
        const v = [];
        while (!is(']')) {
          v.push(expr());
          if (!eat(',')) break;
        }
        need(']', 'Lists end with ] and have commas between things.');
        return { k: 'list', v };
      }
      if (k.v === '{') {
        const v = [];
        while (!is('}')) {
          const n = name('a field name');
          need(':', `Write it like ${n}: "something".`);
          v.push([n, expr()]);
          if (!eat(',')) break;
        }
        need('}', 'Put commas between fields, and end with }.');
        return { k: 'rec', v };
      }
    }
    i--;
    throw new Oops(
      k.t === 'end' && T[i - 1] ? T[i - 1].line : k.line,
      `Expected a value but found ${show(k)}`,
      'A value is "text", a number, a name or a [list].',
    );
  }
  const LV = [['or'], ['and'], ['==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
  function expr(l = 0) {
    if (l === LV.length) return prim();
    let a = expr(l + 1);
    while (pk().t !== 'str' && LV[l].includes(pk().v)) {
      const o = T[i++];
      a = { k: 'bin', op: o.v, a, b: expr(l + 1), line: o.line };
    }
    return a;
  }
  function val(k, eg) {
    if (pk().line !== k.line || pk().t === 'end' || is('}'))
      throw new Oops(k.line, `"${k.v}" needs something to show`, `Try: ${eg}`);
    return expr();
  }
  function block(k, one = stmt) {
    need('{', `"${k.v}" needs a { block } after it.`);
    const b = [];
    while (!is('}')) {
      if (pk().t === 'end')
        throw new Oops(k.line, `This "${k.v}" is never closed`, 'Add a } where it should end.', {
          do: 'append',
          text: '}',
          label: 'Add } at the end',
        });
      b.push(one());
    }
    i++;
    return b;
  }
  const loop = (line, k, one) => {
    const n = name('a name, as in: for game in games');
    need('in', 'Write it like: for game in games { }');
    return { k: 'for', n, a: expr(), body: block(k, one), line };
  };
  const cond = (line, k, one) => {
    const c = expr(),
      body = block(k, one);
    let no = [];
    if (is('else')) {
      const e = T[i++];
      no = is('if') ? [one()] : block(e, one);
    }
    return { k: 'if', c, body, no, line };
  };
  const spot = (line, eg) => {
    need('at', `Say where it goes: ${eg}`);
    const x = expr();
    need(',', 'A place has two numbers: at 100, 50');
    return { x, y: expr(), line };
  };
  function alt(line, what, fix) {
    let a;
    if (eat(',')) {
      need('alt', 'The only extra this takes is alt: "what it shows".');
      need(':');
      a = expr();
    }
    if (!a)
      throw new Oops(
        line,
        `This ${what} has no alt text`,
        `Say what it shows, for people who can't see it: ${what === 'image' ? 'image "cat.jpg"' : 'stage 400 by 200'}, alt: "A sleepy cat"`,
        fix,
      );
    return a;
  }
  // Things you can see
  function stmt() {
    const k = T[i++],
      v = k.v,
      line = k.line;
    if (k.t === 'str')
      throw new Oops(line, "This text doesn't say what it is", `Try: text "${v}"`, {
        do: 'replace',
        old: `"${v}"`,
        new: `text "${v}"`,
        label: 'Make it text',
      });
    if (k.t !== 'id') throw new Oops(line, `Didn't expect ${show(k)} here`);
    if (TAGS[v]) return { k: 'el', tag: v, v: val(k, `${v} "Hello"`), line };
    if (BOXES[v]) return { k: 'box', tag: v, body: block(k), line };
    if (v === 'link') {
      const a = val(k, 'link "Home" to "/"');
      need('to', 'Links say where they go: link "Home" to "/"');
      return { k: 'link', a, to: expr(), line };
    }
    if (v === 'image') {
      const a = val(k, 'image "cat.jpg", alt: "A sleepy cat"');
      return { k: 'image', a, alt: alt(line, 'image', { do: 'endline', text: ', alt: ""', label: 'Add alt text' }), line };
    }
    if (v === 'button') {
      const a = val(k, 'button "Hi" -> say "Hello!"');
      need('->', 'Buttons need something to do: button "Hi" -> say "Hello!"');
      return { k: 'button', a, act: is('{') ? block(k, act) : [act()], line };
    }
    if (v === 'stage') {
      const w = expr();
      need('by', 'Give it a size: stage 400 by 200');
      const h = expr();
      return { k: 'stage', w, h, alt: alt(line, 'stage'), body: block(k), line };
    }
    if (v === 'group') {
      const g = spot(line, 'group at 100, 50 { }');
      if (eat('turn')) g.turn = expr();
      return { ...g, k: 'group', body: block(k) };
    }
    if (SHAPES.includes(v)) {
      const eg = `${v} ${v === 'words' ? '"Hi" ' : ''}at 100, 50 size 40 color "gold"`,
        t = v === 'words' ? val(k, eg) : null,
        s = { ...spot(line, eg), k: 'shape', tag: v, t };
      while (['size', 'color', 'turn', 'round'].some(is)) {
        const o = T[i++].v;
        if (o === 'size') {
          s.w = expr();
          if (eat(',')) s.h = expr();
        } else s[o] = expr();
      }
      for (const [f, n] of [
        ['w', 'size'],
        ['color', 'color'],
      ])
        if (!s[f]) throw new Oops(line, `This ${v} has no ${n}`, `Try: ${eg}`);
      return s;
    }
    if (v === 'for') return loop(line, k, stmt);
    if (v === 'if') return cond(line, k, stmt);
    if (eat('(')) return { k: 'call', n: v, args: args(), line };
    if (is('=') || is('+=') || is('-='))
      throw new Oops(
        line,
        `"${v}" can't change while the page is being drawn`,
        'Change it in a button, a do, an every or an on.',
      );
    if (TOP.includes(v))
      throw new Oops(line, `"${v}" can't go inside another block`, 'Move it to the top level, outside every { }.');
    throw new Oops(line, `P00P doesn't have a word "${v}"`, near(v, WORDS) || `Words you can use here: ${WORDS.join(', ')}.`);
  }
  // Things that happen
  function act() {
    const k = T[i++],
      v = k.v,
      line = k.line;
    if (k.t !== 'id')
      throw new Oops(line, `Didn't expect ${show(k)} here`, 'This is a place for things that happen, like: score += 1');
    if (v === 'let') {
      const n = name('a name');
      need('=', `Write it like: let ${n} = 5`);
      return { k: 'let', n, v: expr(), line };
    }
    if (v === 'for') return loop(line, k, act);
    if (v === 'if') return cond(line, k, act);
    if (v === 'say') return { k: 'say', v: val(k, 'say "Hello!"'), line };
    if (v === 'give' || v === 'check') return { k: v, v: expr(), line };
    if (v === 'add' || v === 'drop') {
      const x = val(k, v === 'add' ? 'add "Milk" to shopping' : 'drop thing from things'),
        w = v === 'add' ? 'to' : 'from';
      need(w, `Write it like: ${v} thing ${w} things`);
      const p = expr();
      if (p.k !== 'path') throw new Oops(line, `"${v}" needs the name of a list`);
      return { k: v, v: x, path: p.path, line };
    }
    if (eat('(')) return { k: 'run', n: v, args: args(), line };
    const path = [v];
    while (eat('.')) path.push(name('a field name'));
    for (const op of ['=', '+=', '-=']) if (eat(op)) return { k: 'set', path, op, v: expr(), line };
    throw new Oops(
      line,
      WORDS.includes(v) ? `"${v}" shows something, so it belongs in a page or a part` : `P00P doesn't know how to do "${v}"`,
      WORDS.includes(v)
        ? 'Here you can change values, say, add, drop or run a do.'
        : near(v, ACTS) || `Try: ${v} = 5, or ${v}() to run a do.`,
    );
  }
  if (only) {
    const e = expr();
    if (pk().t !== 'end') throw new Oops(only, 'extra');
    return e;
  }
  const prog = { lets: [], states: [], parts: {}, dos: {}, funs: {}, every: [], ons: [], pages: [], theme: 'pink' },
    taken = new Set();
  const claim = (n, line) => {
    if (WORDS.includes(n) || TOP.includes(n) || own(FN, n))
      throw new Oops(line, `"${n}" is already a P00P word`, 'Pick another name.');
    if (taken.has(n)) throw new Oops(line, `Two things are called "${n}"`, 'Rename one of them.');
    taken.add(n);
    return n;
  };
  while (pk().t !== 'end') {
    const k = T[i++],
      line = k.line,
      v = k.v;
    if (is('(') || !TOP.includes(v) || k.t !== 'id')
      throw new Oops(
        line,
        WORDS.includes(v) && k.t === 'id' ? `"${v}" has to be inside a page or a part` : `Didn't expect ${show(k)} here`,
        near(String(v), TOP) || 'Start with: page "My page" { }',
      );
    if (v === 'let' || v === 'state' || v === 'saved') {
      const n = claim(name('a name'), line);
      need('=', `Write it like: ${v} ${n} = 5`);
      (v === 'let' ? prog.lets : prog.states).push({ n, v: expr(), line, saved: v === 'saved' });
    } else if (v === 'theme') {
      const c = T[i++];
      if (c.t !== 'str' || !own(THEMES, c.v))
        throw new Oops(
          line,
          "That isn't a theme",
          `Pick one: ${Object.keys(THEMES)
            .map((x) => `"${x}"`)
            .join(', ')}.`,
        );
      prog.theme = c.v;
    } else if (v === 'part' || v === 'do' || v === 'fun') {
      const n = claim(name('a name'), line);
      prog[v + 's'][n] = { n, ps: params(), body: block(k, v === 'part' ? stmt : act), line };
    } else if (v === 'every') {
      let frames = 1;
      if (!eat('frame')) {
        const c = T[i++];
        if (c.t !== 'num' || c.v < 0.05)
          throw new Oops(line, '"every" needs a time', 'Try: every frame { } or every 2 seconds { }');
        frames = Math.max(1, Math.round(c.v * 60));
        eat('seconds') || need('second', 'Try: every 2 seconds { }');
      }
      prog.every.push({ frames, body: block(k, act), line });
    } else if (v === 'on') {
      if (eat('tap')) prog.ons.push({ what: 'tap', body: block(k, act), line });
      else {
        need('key', 'Try: on tap { } or on key "space" { }');
        const c = T[i++];
        if (c.t !== 'str' || !/^(space|left|right|up|down|enter|[a-z0-9])$/.test(c.v))
          throw new Oops(
            line,
            "That isn't a key P00P knows",
            'Use "space", "enter", "left", "right", "up", "down", or one small letter or digit.',
          );
        prog.ons.push({ what: 'key', key: c.v, body: block(k, act), line });
      }
    } else {
      const t = T[i++];
      if (t.t !== 'str') throw new Oops(line, 'Every page needs a title', 'Try: page "My page" { }');
      let path = '/';
      if (eat('at')) {
        const a = T[i++];
        if (a.t !== 'str' || !/^\/[\w-]*$/.test(a.v))
          throw new Oops(line, "That isn't a page address", 'Addresses look like "/" or "/about".');
        path = a.v;
      }
      if (prog.pages.some((p) => p.path.toLowerCase() === path.toLowerCase()))
        throw new Oops(line, `Two pages both live at ${path}`, 'Give this one its own address: page "About" at "/about" { }');
      prog.pages.push({ title: tpl(t.v, line), path, body: block(k), line });
    }
  }
  if (!prog.pages.length) throw new Oops(1, 'There is no page yet', 'Start with: page "My page" { }');
  lint(prog);
  return prog;
}
// Checks every name in every block, even code that hasn't run yet.
function lint(prog) {
  const base = new Set([...prog.lets, ...prog.states].map((x) => x.n)),
    states = new Set(prog.states.map((x) => x.n));
  let buttons = 0;
  const count = (f, n, s) => {
    if (f.length !== s.args.length)
      throw new Oops(
        s.line,
        `${n} wants ${f.length} value${f.length === 1 ? '' : 's'} but got ${s.args.length}`,
        Array.isArray(f) ? `It looks like: ${n}(${f.join(', ')})` : '',
      );
  };
  const find = (o, n, line, what, eg) => {
    if (own(o, n)) return o[n];
    const other = { do: prog.dos, fun: prog.funs, part: prog.parts },
      w = Object.keys(other).find((x) => own(other[x], n));
    throw new Oops(
      line,
      w ? `${n} is a ${w}, so it can't be used here` : `There is no ${what} called ${n}`,
      w
        ? {
            do: 'Run it from a button, a do, an every or an on.',
            fun: 'A fun gives a value, so use it like: let x = ' + n + '()',
            part: 'A part shows something, so use it in a page.',
          }[w]
        : near(n, Object.keys(o)) || eg,
    );
  };
  function E(e, sc, m) {
    if (!e || typeof e !== 'object') return;
    if (e.k === 'path') {
      if (!sc.has(e.path[0]))
        throw new Oops(
          e.line,
          `Nothing is called "${e.path[0]}" here`,
          near(e.path[0], [...sc]) || `Make it first: let ${e.path[0]} = "something"`,
        );
    } else if (e.k === 'tpl') e.v.forEach((x) => E(x, sc, m));
    else if (e.k === 'list') e.v.forEach((x) => E(x, sc, m));
    else if (e.k === 'rec') e.v.forEach((x) => E(x[1], sc, m));
    else if (e.k === 'not') E(e.a, sc, m);
    else if (e.k === 'bin') {
      E(e.a, sc, m);
      E(e.b, sc, m);
    } else if (e.k === 'call') {
      if (own(FN, e.n)) {
        count(FN[e.n][0], e.n, e);
        if ((e.n === 'random' || e.n === 'pick') && m !== 'act')
          throw new Oops(
            e.line,
            `${e.n} can only be used where things happen`,
            'Use it in a state, do, every, on or button. Pages, parts, lets and funs must give the same answer every time.',
          );
      } else count(find(prog.funs, e.n, e.line, 'fun', `Make it with: fun ${e.n}() { give 5 }`).ps, e.n, e);
      e.args.forEach((x) => E(x, sc, m));
    }
  }
  function A(body, up, m) {
    const sc = new Set(up);
    for (const s of body) {
      if (s.k === 'give' && m !== 'fun') throw new Oops(s.line, 'Only a fun can give a value');
      if (s.k === 'check' && m !== 'fun') throw new Oops(s.line, 'A check goes inside a fun');
      if (m === 'fun' && ['set', 'add', 'drop', 'say', 'run'].includes(s.k))
        throw new Oops(s.line, "A fun can't change anything", 'It only works out an answer. To change things, use a do.');
      if (s.k === 'let') {
        E(s.v, sc, m);
        if (sc.has(s.n)) throw new Oops(s.line, `"${s.n}" already means something here`, 'Pick another name.');
        sc.add(s.n);
      } else if (s.k === 'for') {
        E(s.a, sc, m);
        A(s.body, new Set([...sc, s.n]), m);
      } else if (s.k === 'if') {
        E(s.c, sc, m);
        A(s.body, sc, m);
        A(s.no, sc, m);
      } else if (s.k === 'run') {
        count(find(prog.dos, s.n, s.line, 'do', `Make it with: do ${s.n}() { }`).ps, s.n, s);
        s.args.forEach((x) => E(x, sc, m));
      } else {
        E(s.v, sc, m);
        if (s.path) {
          E({ k: 'path', path: s.path, line: s.line }, sc, m);
          if (s.k === 'set' && s.path.length === 1 && !states.has(s.path[0]))
            throw new Oops(
              s.line,
              `"${s.path[0]}" can't change`,
              prog.lets.some((l) => l.n === s.path[0])
                ? 'Things that change start with state instead of let.'
                : 'Only a state can change.',
            );
        }
      }
    }
  }
  function V(body, sc) {
    for (const s of body) {
      for (const f of ['v', 'a', 'to', 'alt', 'c', 'w', 'h', 'x', 'y', 't', 'color', 'turn', 'round'])
        if (s[f]) E(s[f], sc, 'view');
      if (s.k === 'for') V(s.body, new Set([...sc, s.n]));
      else if (s.body) V(s.body, sc);
      if (s.no) V(s.no, sc);
      if (s.k === 'call') {
        count(find(prog.parts, s.n, s.line, 'part', `Make it with: part ${s.n}() { }`).ps, s.n, s);
        s.args.forEach((x) => E(x, sc, 'view'));
      }
      if (s.act) {
        A(s.act, sc, 'act');
        if (s.act.length !== 1 || s.act[0].k !== 'say') buttons++;
      }
    }
  }
  prog.states.forEach((s) => E(s.v, base, 'act'));
  prog.lets.forEach((s) => E(s.v, base, 'let'));
  for (const f of Object.values(prog.funs)) A(f.body, new Set([...base, ...f.ps]), 'fun');
  for (const f of Object.values(prog.dos)) A(f.body, new Set([...base, ...f.ps]), 'act');
  for (const f of [...prog.every, ...prog.ons]) A(f.body, base, 'act');
  for (const f of Object.values(prog.parts)) V(f.body, new Set([...base, ...f.ps]));
  for (const p of prog.pages) {
    E(p.title, base, 'view');
    V(p.body, base);
  }
  prog.live = !!(prog.states.length || prog.every.length || prog.ons.length || buttons);
}
export function css(theme, root) {
  return `${root} { max-width: 720px; margin: 0 auto; padding: 24px; font: 17px/1.6 system-ui, sans-serif; color: #241510; background: #fff; }
h1, h2, h3 { line-height: 1.15; margin: 0 0 12px; }
h1 { font-size: 36px; }
p { margin: 0 0 14px; }
a { color: inherit; text-decoration: underline 3px ${THEMES[theme]}; text-underline-offset: 4px; }
nav { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-bottom: 24px; }
.row { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 16px; }
.row > * { flex: 1 1 200px; margin: 0; }
.row > button { flex: 0 1 auto; }
.card { border: 2px solid #241510; border-radius: 16px; padding: 16px; margin-bottom: 16px; overflow: hidden; }
img { display: block; width: 100%; border-radius: 10px; margin-bottom: 12px; }
.stage { display: block; width: 100%; height: auto; border-radius: 16px; margin-bottom: 16px; font-weight: 700; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
button { font: inherit; font-weight: 600; min-height: 44px; padding: 0 18px; border: 2px solid #241510; border-radius: 12px; background: ${THEMES[theme]}; color: #241510; cursor: pointer; }
blockquote { margin: 0 0 14px; padding: 14px 18px; border-radius: 12px; background: ${THEMES[theme]}; }
footer { margin-top: 32px; font-size: 15px; }`;
}
export function compile(src, assets = {}) {
  const prog = parse(src),
    E = K.engine(prog, { assets });
  let checks = 0;
  prog.key = E.title(prog.pages[0]);
  const walk = (b, f) => {
    for (const s of b) {
      if (s.k === 'check') {
        const ok = E.ev(s.v, E.glob);
        checks++;
        if (ok !== true) {
          const c = s.v,
            got =
              c.k === 'bin' && ['==', '<', '>', '<=', '>=', '!='].includes(c.op)
                ? `The left side came out as ${JSON.stringify(E.ev(c.a, E.glob))}.`
                : 'It came out as false.';
          throw new Oops(s.line, `This check on ${f.n} failed`, got);
        }
      }
      if (s.body) walk(s.body, f);
      if (s.no) walk(s.no, f);
    }
  };
  for (const f of Object.values(prog.funs)) walk(f.body, f);
  const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  return {
    theme: prog.theme,
    prog,
    checks,
    live: prog.live,
    pages: prog.pages.map((p) => {
      const title = E.title(p),
        body = E.render(p.path);
      const tail = prog.live
        ? `<script>\n// The P00P engine, then your program as data.\n${kit}\nkit().mount(document.getElementById("app"), ${json(prog)}, ${json(p.path)}, { assets: ${json(assets)}, store: (() => { try { return localStorage } catch { return null } })() });\n<\/script>\n`
        : body.includes('data-say="')
          ? `<script>\nfor (const b of document.querySelectorAll("[data-say]")) b.onclick = () => alert(b.dataset.say);\n<\/script>\n`
          : '';
      return {
        title,
        path: p.path,
        file: file(p.path),
        body,
        html: `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(title)}</title>\n<style>\n* { box-sizing: border-box; }\n${css(prog.theme, 'body')}\n${prog.live ? `#p00p-say { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 12px 20px; border-radius: 12px; background: #241510; color: #fff; }\n` : ''}</style>\n</head>\n<body>\n${prog.live ? `<div id="app">\n${body}</div>\n` : body}${tail}</body>\n</html>\n`,
      };
    }),
  };
}
// Applies a fix from an error to the source. Returns the new source.
export function applyFix(src, line, f) {
  const L = src.split('\n'),
    l = L[line - 1] ?? '';
  if (f.do === 'append') return src.replace(/\s*$/, '\n') + f.text + '\n';
  if (f.do === 'replace') {
    const q = f.old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    L[line - 1] = l.replace(new RegExp((/^\w/.test(f.old) ? '\\b' : '') + q + (/\w$/.test(f.old) ? '\\b' : '')), () => f.new);
  }
  if (f.do === 'quotes') L[line - 1] = l.replace(/[“”]/g, '"').replace(/'([^'"]*)'/g, '"$1"');
  if (f.do === 'endquote') L[line - 1] = l.replace(/\s*(\{|\})?\s*$/, (m, b) => '"' + (b ? ' ' + b : ''));
  if (f.do === 'endline') L[line - 1] = l.replace(/\s*(\}?)\s*$/, (m, b) => f.text + (b ? ' }' : ''));
  return L.join('\n');
}
export const { mount, engine } = K;
export { esc };
