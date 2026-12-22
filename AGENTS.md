# Working on P00P

P00P is a small language that compiles to HTML. `SPEC.md` is the whole language on one page. Read it first.

## Rules

1. A feature only gets in if it makes P00P easier to read. When unsure, leave it out and ask.
2. One way to do each thing. Don't add a second spelling.
3. Every language change updates `src/reference.js` (then run `npm run spec`) and adds a test.
4. Never guess what the user meant. Stop with an error that names the line, says what is wrong in plain words, and shows what to write instead. Add a `fix` when there is one safe fix.
5. Keep the three kinds of block apart: `page` and `part` show, `do` changes, `fun` answers.
6. No dependencies.

## Things that will bite you

- `kit()` in `src/kit.js` is copied into live pages with `toString()`. It can't import or use anything outside itself.
- Don't edit `SPEC.md` by hand.
- Never write a closing script tag in `src/`. Write `<\/script>`.
- Text from a program must go through `esc()` before it joins HTML.
- `scripts/build-playground.js` joins the source files by removing simple one-line `import` and `export` lines. Two files in `src/` can't use the same top-level name.

## Before you finish

Run `npm test`. If results changed on purpose, run `npm run test:update` and read the diff.
