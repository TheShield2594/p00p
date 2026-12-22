# P00P

A small language you and your AI can both read. It makes web pages and simple games.

```
state score = 0

page "Counter" {
  h1 "Score: {score}"
  button "Add one" -> score += 1
}
```

P00P takes ideas that work in other languages and leaves out what trips people up:

- **Mistakes stop the build and explain themselves.** Often they come with a fix.
- **It never guesses.** Text and numbers don't mix by accident.
- **Showing, changing and calculating are kept apart.** A `part` shows, a `do` changes, a `fun` works out an answer.
- **The whole language fits on one page.** Give [SPEC.md](SPEC.md) to any AI and it can write P00P.

It's early (version 0.3), so expect the language to change. [WHY.md](WHY.md) covers when to use it instead of HTML, and when not to.

## Try it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing else to install.

```sh
node src/cli.js build examples/duck-dash.p00p
```

Then open `dist/index.html` and play. [Duck Dash](examples/duck-dash.p00p) is a whole game in about 200 lines.

| Command | What it does |
|---|---|
| `node src/cli.js build <file>` | Makes the HTML |
| `node src/cli.js check <file>` | Looks for mistakes |
| `npm test` | Runs the tests |
| `npm run spec` | Rebuilds `SPEC.md` |
| `npm run playground` | Builds the live editor as one file, `dist/index.html` |

Add `--json` to `build` or `check` to get errors as data.

## What's where

- `src/kit.js`: the engine that runs a program. It is copied into every live page.
- `src/compiler.js`: turns P00P into HTML
- `src/reference.js`: the list of every feature. `SPEC.md` is made from it.
- `src/cli.js`: the command
- `examples/`, `playground/`, `tests/`

## Not there yet

Sound, text boxes, holding a key down, splitting a program into several files, and editor highlighting.
