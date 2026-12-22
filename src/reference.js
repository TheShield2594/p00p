// Every feature of P00P, in one place. SPEC.md, the playground and "Copy for AI" are all made from this file.
export const VERSION = '0.3';

// [how to write it, what it does]
export const REF = [
  ['page "About" at "/about" { }', 'A page. Leave out at and it becomes the home page.'],
  ['h1 "Big"   h2 "Medium"   h3 "Small"', 'Headings.'],
  ['text "Hello"   quote "Wise words"', 'A paragraph, or a highlighted quote.'],
  ['link "Home" to "/"', 'A link to one of your pages or a full web address. Dead links to your own pages are errors.'],
  [
    'image "duck.svg", alt: "A duck"',
    'A picture. The alt text is required. golf.svg, toast.svg and duck.svg are built in here; pictures from other sites only show once you copy the HTML out.',
  ],
  ['button "Hi" -> say "Hello!"', 'A button. After the arrow comes one thing to do, or several in { }.'],
  ['card { }  row { }  list { }  nav { }  footer { }', 'Boxes that hold other things. A list holds items: item "Milk".'],
  ['let age = 8', 'A value you can reuse. Text, numbers, true, false, [lists] and { name: "records" }.'],
  ['text "I am {age}"', 'Braces drop a value into text. Math works too: "{age + 1}".'],
  ['part Hello(name) { }\nHello("Sam")', 'Your own reusable piece, then how to use it.'],
  ['for game in games { }', 'Repeat for everything in a list.'],
  [
    'if age > 5 { } else { }',
    'Show one thing or another. You can also use ==, !=, and, or, not. Text and numbers never mix by accident.',
  ],
  [
    'state score = 0\nsaved best = 0',
    'A value that can change. saved also remembers it after the page closes. A value keeps its kind: a number stays a number.',
  ],
  [
    'score += 1\nduck.y = 20\nadd "Milk" to shopping\ndrop thing from things\nsay "Hi"',
    'Ways to change things. They only work in a button, do, every or on.',
  ],
  ['do restart() { }\nrestart()', 'Your own action, then how to run it. Actions can use let, if, for and other actions.'],
  [
    'fun double(n) {\n  give n * 2\n  check double(4) == 8\n}',
    'A fun works out an answer and changes nothing. Checks run on every build, and a failed check stops it.',
  ],
  ['every frame { }\nevery 2 seconds { }', 'Do something again and again. A frame is 1/60 of a second.'],
  [
    'on tap { }\non key "space" { }',
    'React to a tap on the stage, or to a key: "space", "enter", "left", "right", "up", "down", a letter or a digit.',
  ],
  ['stage 480 by 270, alt: "A pond" { }', 'A place to draw. 0, 0 is the top left corner. It stretches to fit the page.'],
  [
    'box at 50, 40 size 30, 20 color "red" round 4\ncircle at 50, 40 size 30 color "gold"\noval at 50, 40 size 30, 20 color "#2e9bd6"\ntriangle at 50, 40 size 20 color "tan" turn 90\nwords "Hi" at 50, 40 size 18 color "black"',
    'Shapes for a stage. at is always the middle, size is width then height. turn is in degrees and works on any of them.',
  ],
  ['group at 100, 80 turn 10 { }', 'Move and turn several shapes together. Inside, 0, 0 is the middle of the group.'],
  [
    'random(1, 6)  pick(list)  count(list)\nround(n)  abs(n)  min(a, b)  max(a, b)  wave(n)',
    'Built-in funs. random and pick only work where things happen. wave goes smoothly between -1 and 1. % gives a remainder.',
  ],
  ['theme "pink"', 'Pick pink, mint, lemon or sky.'],
  ['// a note', 'A comment. P00P skips it.'],
];

export const makeSpec = (examples) => `# P00P ${VERSION}: the whole language
P00P compiles to HTML. Everything it can do is on this page. If a word is not listed here, it does not exist: do not use HTML, CSS or JavaScript.
Reply with one P00P program in a code block.

## Why use this instead of HTML
- One small language covers structure, looks and behavior. HTML needs CSS and JavaScript for that.
- The compiler stops on mistakes that HTML hides, and says how to fix them.
- Alt text, words in links and buttons, and working links between your pages are required, not remembered.
- There is one way to do each thing, so there is less to choose and less to read.
- If the job needs something not listed here, say so. HTML is the better choice for that job.

## Rules
- Top level allows only: theme, let, state, saved, fun, do, every, on, part, page. There must be at least one page.
- Three kinds of block. part and page show things. do shows nothing and changes things. fun gives an answer and changes nothing.
- All visible things go inside a page or a part.
- One statement per line. Blocks use { }. Indent 2 spaces. No semicolons.
- Text uses double quotes. Inside it, {name} or {price * 2} inserts a value; write \\{ for a real brace.
- Text and numbers never mix: + is only for numbers, and == needs the same kind on both sides.
- Every image needs alt text that is not empty.
- A link starting with / must match a page in this file. Other links need a full https:// or mailto: address.
- item only goes inside list, and list holds only items (for, if and parts are fine too).
- let never changes. Only state and saved change, and only inside a button, do, every or on.
- Every name at the top level must be different, and none can be a P00P word.
- There are no text inputs, no sounds, no network and no custom styling outside a stage.
- A stage needs alt text and holds only shapes and groups (for, if and parts are fine too).
- The page redraws by itself after every change.
- Images that show in the playground preview: "golf.svg", "toast.svg", "duck.svg".

## Words
${REF.map(([c, d]) => c.replace(/\n/g, '\n') + '\n    ' + d).join('\n')}

## Example: a page
${examples['game-shelf'].split('\n').slice(1).join('\n')}
## Example: a page that changes
${examples.counter}
## Example: a small game
${examples['catch-the-dot']}
## Errors
If the user pastes an error, it is JSON with line, code, problem, hint and maybe a suggested fix. Change only what is needed and return the full program.
`;
