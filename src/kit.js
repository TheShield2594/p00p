// The P00P engine. It runs a parsed program: works out values, draws pages, handles taps, keys and time.
// kit() is copied as text into every live page, so it must stand alone: no imports, nothing from outside.
export function kit() {
  const TAGS = { h1: 'h1', h2: 'h2', h3: 'h3', text: 'p', quote: 'blockquote', item: 'li' };
  const BOXES = { card: ['section', 'card'], row: ['div', 'row'], list: ['ul', ''], nav: ['nav', ''], footer: ['footer', ''] };
  const SHAPES = ['box', 'circle', 'oval', 'triangle', 'words'];
  class Oops extends Error {
    constructor(line, msg, hint = '', fix = null) {
      super(msg);
      this.line = line;
      this.hint = Array.isArray(hint) ? hint[0] : hint;
      this.fix = Array.isArray(hint) ? hint[1] : fix;
    }
  }
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function near(w, list) {
    const d = (a, b) => {
      let r = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) {
        let p = r[0];
        r[0] = i;
        for (let j = 1; j <= b.length; j++) {
          const t = r[j];
          r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1));
          p = t;
        }
      }
      return r[b.length];
    };
    const best = list.map((x) => [d(w.toLowerCase(), x.toLowerCase()), x]).sort((a, b) => a[0] - b[0])[0];
    return best && best[0] <= 2 && best[0] < w.length
      ? [`Did you mean "${best[1]}"?`, { do: 'replace', old: w, new: best[1], label: `Change to ${best[1]}` }]
      : '';
  }
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const kind = (x) =>
    typeof x === 'string'
      ? 'text'
      : typeof x === 'number'
        ? 'a number'
        : typeof x === 'boolean'
          ? 'true/false'
          : Array.isArray(x)
            ? 'a list'
            : 'a record';
  const copy = (v) => {
    if (Array.isArray(v)) return v.map(copy);
    if (v && typeof v === 'object') {
      const o = Object.create(null);
      for (const k of Object.keys(v)) o[k] = copy(v[k]);
      return o;
    }
    return v;
  };
  const freeze = (v) => {
    if (v && typeof v === 'object') {
      Object.values(v).forEach(freeze);
      Object.freeze(v);
    }
    return v;
  };
  // Built-in functions: what each wants (n number, l list, c list or text), then the work.
  const FN = {
    random: ['nn', (a, b) => a + Math.floor(Math.random() * (b - a + 1))],
    pick: ['l', (l) => l[Math.floor(Math.random() * l.length)]],
    count: ['c', (l) => l.length],
    round: ['n', Math.round],
    abs: ['n', Math.abs],
    min: ['nn', Math.min],
    max: ['nn', Math.max],
    wave: ['n', Math.sin],
  };
  const file = (p) => (p === '/' ? 'index.html' : p.slice(1) + '.html');
  const num = (n) => Math.round(n * 100) / 100;

  function engine(prog, { assets = {}, store = null } = {}) {
    let steps = 0,
      depth = 0,
      handlers = [];
    const glob = Object.create(null),
      paths = prog.pages.map((p) => p.path),
      names = (o) => {
        const a = [];
        for (const k in o) a.push(k);
        return a;
      };
    const tick = (line) => {
      if (++steps > 200000)
        throw new Oops(line, 'This never seems to finish', 'Try a shorter list, or look for something that calls itself.');
    };
    const str = (v, line) => {
      if (v !== null && typeof v === 'object')
        throw new Oops(
          line,
          `${Array.isArray(v) ? 'A whole list' : 'A whole record'} can't be shown as text`,
          Array.isArray(v) ? 'Go through it with: for thing in list { }' : `Pick one field: ${Object.keys(v).join(', ')}.`,
        );
      return typeof v === 'number' ? String(+v.toFixed(10)) : String(v);
    };
    function field(v, path, j, line) {
      const f = path[j];
      if (v === null || typeof v !== 'object' || Array.isArray(v) || !own(v, f)) {
        const ks = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : [];
        throw new Oops(
          line,
          `"${path.slice(0, j).join('.')}" has no "${f}"`,
          near(f, ks) || (ks.length ? `It has: ${ks.join(', ')}.` : "It doesn't have any fields."),
        );
      }
      return v[f];
    }
    function look(path, sc, line) {
      if (!(path[0] in sc))
        throw new Oops(
          line,
          `Nothing is called "${path[0]}" here`,
          near(path[0], names(sc)) || `Make it first: let ${path[0]} = "something"`,
        );
      let v = sc[path[0]];
      for (let j = 1; j < path.length; j++) v = field(v, path, j, line);
      return v;
    }
    function call(f, args, line) {
      if (++depth > 60) {
        depth = 0;
        throw new Oops(line, `${f.n} keeps using itself forever`, 'Give it a way to stop.');
      }
      const sc = Object.create(glob);
      f.ps.forEach((p, i) => (sc[p] = args[i]));
      const r = exec(f.body, sc);
      depth--;
      return r;
    }
    function ev(e, sc) {
      switch (e.k) {
        case 'lit':
          return e.v;
        case 'tpl': {
          let o = '';
          for (const p of e.v) o += typeof p === 'string' ? p : str(ev(p, sc), e.line);
          return o;
        }
        case 'path':
          return look(e.path, sc, e.line);
        case 'list':
          return e.v.map((x) => ev(x, sc));
        case 'rec': {
          const o = Object.create(null);
          for (const [n, x] of e.v) o[n] = ev(x, sc);
          return o;
        }
        case 'not':
          return !ev(e.a, sc);
        case 'call': {
          tick(e.line);
          const a = e.args.map((x) => ev(x, sc));
          if (own(FN, e.n)) {
            const [w, f] = FN[e.n];
            [...w].forEach((t, i) => {
              const v = a[i];
              if (t === 'n' ? typeof v !== 'number' : t === 'l' ? !Array.isArray(v) : !Array.isArray(v) && typeof v !== 'string')
                throw new Oops(
                  e.line,
                  `${e.n} got ${kind(v)}`,
                  `It wants ${{ n: 'a number', l: 'a list', c: 'a list or text' }[t]}.`,
                );
            });
            if (e.n === 'pick' && !a[0].length) throw new Oops(e.line, "Can't pick from an empty list");
            return f(...a);
          }
          const r = call(prog.funs[e.n], a, e.line);
          if (!r) throw new Oops(e.line, `${e.n} finished without giving a value`, 'End it with: give something');
          return r.v;
        }
        case 'bin': {
          const a = ev(e.a, sc);
          if (e.op === 'and') return a && ev(e.b, sc);
          if (e.op === 'or') return a || ev(e.b, sc);
          const b = ev(e.b, sc);
          if (e.op === '==' || e.op === '!=') {
            if (kind(a) !== kind(b))
              throw new Oops(
                e.line,
                `This compares ${kind(a)} with ${kind(b)}`,
                'They can never be equal. Numbers have no quotes: 5, not "5".',
              );
            const same = typeof a === 'object' ? JSON.stringify(a) === JSON.stringify(b) : a === b;
            return e.op === '==' ? same : !same;
          }
          if (e.op === '+' && (typeof a === 'string' || typeof b === 'string'))
            throw new Oops(
              e.line,
              '"+" is only for adding numbers',
              'To join text, put values in braces: "You have {count} games".',
            );
          if (typeof a !== 'number' || typeof b !== 'number')
            throw new Oops(e.line, `"${e.op}" only works on numbers`, 'Numbers have no quotes: 5, not "5".');
          if ((e.op === '/' || e.op === '%') && b === 0) throw new Oops(e.line, "Can't divide by zero");
          switch (e.op) {
            case '+':
              return a + b;
            case '-':
              return a - b;
            case '*':
              return a * b;
            case '/':
              return a / b;
            case '%':
              return ((a % b) + b) % b;
            case '<':
              return a < b;
            case '>':
              return a > b;
            case '<=':
              return a <= b;
            default:
              return a >= b;
          }
        }
      }
    }
    const eachOf = (s, sc) => {
      const l = ev(s.a, sc);
      if (!Array.isArray(l)) throw new Oops(s.line, '"for" needs a list to go through', 'A list looks like ["one", "two"].');
      return l.slice();
    };
    let say = () => {};
    function exec(body, up) {
      const sc = Object.create(up);
      for (const s of body) {
        tick(s.line);
        if (s.k === 'let') sc[s.n] = ev(s.v, sc);
        else if (s.k === 'if') {
          const r = exec(ev(s.c, sc) ? s.body : s.no, sc);
          if (r) return r;
        } else if (s.k === 'for') {
          for (const x of eachOf(s, sc)) {
            const c = Object.create(sc);
            c[s.n] = x;
            const r = exec(s.body, c);
            if (r) return r;
          }
        } else if (s.k === 'give') return { v: ev(s.v, sc) };
        else if (s.k === 'say') say(str(ev(s.v, sc), s.line));
        else if (s.k === 'run')
          call(
            prog.dos[s.n],
            s.args.map((a) => ev(a, sc)),
            s.line,
          );
        else if (s.k === 'set') {
          const p = s.path,
            last = p[p.length - 1],
            box = p.length === 1 ? glob : look(p.slice(0, -1), sc, s.line),
            old = p.length === 1 ? glob[last] : field(box, p, p.length - 1, s.line);
          let v = ev(s.v, sc);
          if (Object.isFrozen(box))
            throw new Oops(
              s.line,
              `"${p.join('.')}" can't change, because it comes from a let`,
              'Things that change start with state.',
            );
          if (s.op !== '=') {
            if (typeof old !== 'number' || typeof v !== 'number') throw new Oops(s.line, `"${s.op}" only works on numbers`);
            v = s.op === '+=' ? old + v : old - v;
          }
          if (kind(old) !== kind(v))
            throw new Oops(
              s.line,
              `"${p.join('.')}" holds ${kind(old)}, so it can't become ${kind(v)}`,
              'A value keeps the kind it started with.',
            );
          box[last] = copy(v);
        } else if (s.k === 'add' || s.k === 'drop') {
          const l = look(s.path, sc, s.line),
            v = ev(s.v, sc);
          if (!Array.isArray(l)) throw new Oops(s.line, `"${s.path.join('.')}" isn't a list`);
          if (Object.isFrozen(l))
            throw new Oops(s.line, "This list can't change, because it comes from a let", 'Things that change start with state.');
          if (s.k === 'add') l.push(copy(v));
          else {
            const i = l.indexOf(v);
            if (i >= 0) l.splice(i, 1);
          }
        }
      }
    }
    // Links, buttons and headings with no words are invisible to screen readers.
    function named(s, words) {
      if (words.trim()) return words;
      const what = s.tag || s.k;
      throw new Oops(
        s.line,
        `This ${what} has no words in it`,
        `Say what it is: ${{ link: 'link "Home" to "/"', button: 'button "Save" -> say "Saved"' }[what] || `${what} "My title"`}`,
      );
    }
    function run(body, sc, d, cx) {
      const pad = '  '.repeat(d);
      let out = '';
      for (const s of body) {
        tick(s.line);
        const v = (x) => str(ev(x, sc), s.line),
          n = (x) => {
            const r = ev(x, sc);
            if (typeof r !== 'number') throw new Oops(s.line, `This needs a number but got ${kind(r)}`);
            return num(r);
          };
        const flow = s.k === 'for' || s.k === 'if' || s.k === 'call',
          draws = s.k === 'shape' || s.k === 'group';
        if (cx.list && !flow && s.tag !== 'item')
          throw new Oops(s.line, 'Only an item can go straight into a list', 'Try: item "Milk"');
        if (cx.stage && !flow && !draws)
          throw new Oops(
            s.line,
            `"${s.tag || s.k}" can't go on a stage`,
            `A stage holds shapes: ${SHAPES.join(', ')} and group.`,
          );
        if (draws && !cx.stage)
          throw new Oops(s.line, `"${s.tag || s.k}" has to be on a stage`, 'Try: stage 400 by 200, alt: "What it shows" { }');
        if (s.k === 'el') {
          if (s.tag === 'item' && !cx.list)
            throw new Oops(s.line, 'An item has to be inside a list', 'Try: list { item "Milk" }');
          out += `${pad}<${TAGS[s.tag]}>${esc(/^h\d$/.test(s.tag) ? named(s, v(s.v)) : v(s.v))}</${TAGS[s.tag]}>\n`;
        } else if (s.k === 'box') {
          const [t, c] = BOXES[s.tag];
          out += `${pad}<${t}${c ? ` class="${c}"` : ''}>\n${run(s.body, sc, d + 1, { ...cx, list: s.tag === 'list' })}${pad}</${t}>\n`;
        } else if (s.k === 'link') {
          let to = v(s.to);
          if (to[0] === '/' && to[1] !== '/') {
            if (!paths.includes(to))
              throw new Oops(
                s.line,
                `This link goes nowhere: there is no page at ${to}`,
                near(to, paths) || `Your pages: ${paths.join(', ')}. Add one with: page "Title" at "${to}" { }`,
                /^\/[\w-]+$/.test(to)
                  ? {
                      do: 'append',
                      text: `\npage "${to.slice(1)}" at "${to}" {\n  h1 "${to.slice(1)}"\n}`,
                      label: `Add a ${to} page`,
                    }
                  : null,
              );
            to = file(to);
          } else if (!/^(https?:\/\/[^\s/]|mailto:.)/i.test(to))
            throw new Oops(
              s.line,
              `"${to}" isn't a full web address`,
              'Use https://example.com, or "/about" for one of your own pages.',
            );
          out += `${pad}<a href="${esc(to)}">${esc(named(s, v(s.a)))}</a>\n`;
        } else if (s.k === 'image') {
          const alt = v(s.alt);
          if (!alt.trim()) throw new Oops(s.line, 'This alt text is empty', 'Say what the picture shows.');
          const u = v(s.a);
          if (/^\s*(javascript|vbscript):/i.test(u)) throw new Oops(s.line, "That isn't an image address");
          out += `${pad}<img src="${esc(own(assets, u) ? assets[u] : u)}" alt="${esc(alt)}">\n`;
        } else if (s.k === 'button') {
          out += `${pad}<button type="button" ${prog.live ? `data-do="${handlers.push([s.act, sc]) - 1}"` : `data-say="${esc(v(s.act[0].v))}"`}>${esc(named(s, v(s.a)))}</button>\n`;
        } else if (s.k === 'for')
          for (const x of eachOf(s, sc)) {
            const c = Object.create(sc);
            c[s.n] = x;
            out += run(s.body, c, d, cx);
          }
        else if (s.k === 'if') out += run(ev(s.c, sc) ? s.body : s.no, sc, d, cx);
        else if (s.k === 'call') {
          const p = prog.parts[s.n];
          if (cx.depth > 40) throw new Oops(s.line, `${s.n} keeps using itself forever`, 'Take it out of its own block.');
          const c = Object.create(glob);
          p.ps.forEach((q, j) => (c[q] = ev(s.args[j], sc)));
          out += run(p.body, c, d, { ...cx, depth: cx.depth + 1 });
        } else if (s.k === 'stage') {
          const alt = v(s.alt);
          if (!alt.trim()) throw new Oops(s.line, 'This alt text is empty', 'Say what the stage shows.');
          out += `${pad}<svg class="stage" viewBox="0 0 ${n(s.w)} ${n(s.h)}" role="img" aria-label="${esc(alt)}">\n${run(s.body, sc, d + 1, { ...cx, stage: true })}${pad}</svg>\n`;
        } else if (s.k === 'group')
          out += `${pad}<g transform="translate(${n(s.x)} ${n(s.y)})${s.turn ? ` rotate(${n(s.turn)})` : ''}">\n${run(s.body, sc, d + 1, cx)}${pad}</g>\n`;
        else if (s.k === 'shape') {
          const x = n(s.x),
            y = n(s.y),
            w = n(s.w),
            h = s.h ? n(s.h) : w,
            c = v(s.color);
          if (w < 0 || h < 0) throw new Oops(s.line, "A size can't be less than zero");
          if (!/^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(c))
            throw new Oops(s.line, `"${c}" isn't a color`, 'Use a name like "gold" or a code like "#ffcc00".');
          const f = `fill="${c}"${s.turn ? ` transform="rotate(${n(s.turn)} ${x} ${y})"` : ''}`;
          out +=
            pad +
            {
              circle: () => `<circle cx="${x}" cy="${y}" r="${num(w / 2)}" ${f}/>`,
              oval: () => `<ellipse cx="${x}" cy="${y}" rx="${num(w / 2)}" ry="${num(h / 2)}" ${f}/>`,
              box: () =>
                `<rect x="${num(x - w / 2)}" y="${num(y - h / 2)}" width="${w}" height="${h}"${s.round ? ` rx="${n(s.round)}"` : ''} ${f}/>`,
              triangle: () =>
                `<polygon points="${x},${num(y - h / 2)} ${num(x + w / 2)},${num(y + h / 2)} ${num(x - w / 2)},${num(y + h / 2)}" ${f}/>`,
              words: () =>
                `<text x="${x}" y="${y}" font-size="${w}" text-anchor="middle" dominant-baseline="central" ${f}>${esc(v(s.t))}</text>`,
            }[s.tag]() +
            '\n';
        }
      }
      return out;
    }
    const fresh = (f) => {
      steps = 0;
      depth = 0;
      return f();
    };
    const key = (n) => `p00p:${prog.key}:${n}`;
    fresh(() => {
      for (const l of prog.lets) glob[l.n] = freeze(copy(ev(l.v, glob)));
      for (const s of prog.states) {
        let v = copy(ev(s.v, glob));
        if (s.saved && store)
          try {
            const o = JSON.parse(store.getItem(key(s.n)));
            if (o !== null && kind(o) === kind(v)) v = copy(o);
          } catch {}
        glob[s.n] = v;
      }
    });
    const save = () => {
      if (store)
        for (const s of prog.states)
          if (s.saved)
            try {
              store.setItem(key(s.n), JSON.stringify(glob[s.n]));
            } catch {}
    };
    return {
      glob,
      ev,
      set say(f) {
        say = f;
      },
      title: (p) => fresh(() => str(ev(p.title, glob), p.line)),
      render: (path) =>
        fresh(() => {
          handlers = [];
          return run(prog.pages.find((p) => p.path === path).body, glob, 1, { depth: 0, list: false, stage: false });
        }),
      act: (body) =>
        fresh(() => {
          exec(body, glob);
        }),
      press: (i) =>
        fresh(() => {
          const h = handlers[i];
          if (h) exec(h[0], h[1]);
        }),
      save,
    };
  }
  // Change only what is different, so a button is never swapped out mid-click.
  function morph(a, b) {
    const A = [...a.childNodes],
      B = [...b.childNodes];
    B.forEach((n, i) => {
      const o = A[i];
      if (!o) a.append(n);
      else if (o.nodeName !== n.nodeName) o.replaceWith(n);
      else if (n.nodeType !== 1) {
        if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
      } else {
        for (const t of [...o.attributes]) if (!n.hasAttribute(t.name)) o.removeAttribute(t.name);
        for (const t of n.attributes) if (o.getAttribute(t.name) !== t.value) o.setAttribute(t.name, t.value);
        morph(o, n);
      }
    });
    A.slice(B.length).forEach((n) => n.remove());
  }
  // Runs a page that changes: draws it, listens for taps and keys, keeps time.
  function mount(root, prog, path, opts = {}) {
    const E = engine(prog, opts),
      tpl = document.createElement('template');
    let last = '',
      raf = 0,
      dead = false;
    E.say =
      opts.say ||
      ((t) => {
        let b = document.getElementById('p00p-say');
        if (!b) {
          b = document.createElement('div');
          b.id = 'p00p-say';
          b.setAttribute('role', 'status');
          document.body.append(b);
        }
        b.textContent = t;
        clearTimeout(b.t);
        b.t = setTimeout(() => b.remove(), 2600);
      });
    const draw = () => {
      const h = E.render(path);
      if (h !== last) {
        last = h;
        tpl.innerHTML = h;
        morph(root, tpl.content);
      }
    };
    const stop = () => {
      dead = true;
      cancelAnimationFrame(raf);
      root.removeEventListener('click', click);
      root.removeEventListener('pointerdown', tap);
      document.removeEventListener('keydown', key);
    };
    const go = (f) => {
      if (dead) return;
      try {
        f();
        draw();
        E.save();
      } catch (e) {
        stop();
        (
          opts.fail ||
          ((x) => {
            console.error(x);
            E.say(`Line ${x.line}: ${x.message}`);
          })
        )(e);
      }
    };
    const click = (e) => {
      const b = e.target.closest('[data-do]');
      if (b) go(() => E.press(+b.dataset.do));
    };
    const on = (what, k) => prog.ons.filter((o) => o.what === what && o.key === k);
    const tap = (e) => {
      if (e.button === 0 && e.target.closest('.stage')) {
        const h = on('tap');
        if (h.length) go(() => h.forEach((o) => E.act(o.body)));
      }
    };
    const key = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.composedPath()[0],
        k =
          { ' ': 'space', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter' }[e.key] ||
          e.key.toLowerCase();
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.nodeName) || (/^(BUTTON|A)$/.test(t.nodeName) && (k === 'space' || k === 'enter')))
        return;
      const h = on('key', k);
      if (h.length) {
        e.preventDefault();
        go(() => h.forEach((o) => E.act(o.body)));
      }
    };
    root.addEventListener('click', click);
    root.addEventListener('pointerdown', tap);
    document.addEventListener('keydown', key);
    if (prog.every.length) {
      let was = 0,
        owed = 0,
        n = 0;
      const loop = (t) => {
        if (dead) return;
        raf = requestAnimationFrame(loop);
        owed = Math.min(owed + (was ? t - was : 0), 100);
        was = t;
        if (owed < 1000 / 60) return;
        go(() => {
          while (owed >= 1000 / 60) {
            owed -= 1000 / 60;
            n++;
            for (const v of prog.every) if (n % v.frames === 0) E.act(v.body);
          }
        });
      };
      raf = requestAnimationFrame(loop);
    }
    go(() => {});
    return { stop, engine: E };
  }
  return { TAGS, BOXES, SHAPES, Oops, esc, near, own, FN, file, engine, mount };
}
