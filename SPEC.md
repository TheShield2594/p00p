# P00P 0.3: the whole language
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
- Text uses double quotes. Inside it, {name} or {price * 2} inserts a value; write \{ for a real brace.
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
page "About" at "/about" { }
    A page. Leave out at and it becomes the home page.
h1 "Big"   h2 "Medium"   h3 "Small"
    Headings.
text "Hello"   quote "Wise words"
    A paragraph, or a highlighted quote.
link "Home" to "/"
    A link to one of your pages or a full web address. Dead links to your own pages are errors.
image "duck.svg", alt: "A duck"
    A picture. The alt text is required. golf.svg, toast.svg and duck.svg are built in here; pictures from other sites only show once you copy the HTML out.
button "Hi" -> say "Hello!"
    A button. After the arrow comes one thing to do, or several in { }.
card { }  row { }  list { }  nav { }  footer { }
    Boxes that hold other things. A list holds items: item "Milk".
let age = 8
    A value you can reuse. Text, numbers, true, false, [lists] and { name: "records" }.
text "I am {age}"
    Braces drop a value into text. Math works too: "{age + 1}".
part Hello(name) { }
Hello("Sam")
    Your own reusable piece, then how to use it.
for game in games { }
    Repeat for everything in a list.
if age > 5 { } else { }
    Show one thing or another. You can also use ==, !=, and, or, not. Text and numbers never mix by accident.
state score = 0
saved best = 0
    A value that can change. saved also remembers it after the page closes. A value keeps its kind: a number stays a number.
score += 1
duck.y = 20
add "Milk" to shopping
drop thing from things
say "Hi"
    Ways to change things. They only work in a button, do, every or on.
do restart() { }
restart()
    Your own action, then how to run it. Actions can use let, if, for and other actions.
fun double(n) {
  give n * 2
  check double(4) == 8
}
    A fun works out an answer and changes nothing. Checks run on every build, and a failed check stops it.
every frame { }
every 2 seconds { }
    Do something again and again. A frame is 1/60 of a second.
on tap { }
on key "space" { }
    React to a tap on the stage, or to a key: "space", "enter", "left", "right", "up", "down", a letter or a digit.
stage 480 by 270, alt: "A pond" { }
    A place to draw. 0, 0 is the top left corner. It stretches to fit the page.
box at 50, 40 size 30, 20 color "red" round 4
circle at 50, 40 size 30 color "gold"
oval at 50, 40 size 30, 20 color "#2e9bd6"
triangle at 50, 40 size 20 color "tan" turn 90
words "Hi" at 50, 40 size 18 color "black"
    Shapes for a stage. at is always the middle, size is width then height. turn is in degrees and works on any of them.
group at 100, 80 turn 10 { }
    Move and turn several shapes together. Inside, 0, 0 is the middle of the group.
random(1, 6)  pick(list)  count(list)
round(n)  abs(n)  min(a, b)  max(a, b)  wave(n)
    Built-in funs. random and pick only work where things happen. wave goes smoothly between -1 and 1. % gives a remainder.
theme "pink"
    Pick pink, mint, lemon or sky.
// a note
    A comment. P00P skips it.

## Example: a page
theme "pink"

let games = [
  { name: "Moon Golf", cover: "golf.svg", hours: 12 },
  { name: "Toast Rush", cover: "toast.svg", hours: 3 },
  { name: "Duck Dash", cover: "duck.svg", hours: 27 }
]

part Game(g) {
  card {
    image g.cover, alt: "{g.name} cover art"
    h2 "{g.name}"
    if g.hours > 10 {
      text "{g.hours} hours. A favorite!"
    } else {
      text "{g.hours} hours so far."
    }
    button "Play" -> say "Starting {g.name}..."
  }
}

page "My games" {
  h1 "My games"
  row {
    for game in games {
      Game(game)
    }
  }
}

## Example: a page that changes
// The smallest page that changes.
theme "lemon"

state score = 0
saved best = 0

page "Counter" {
  h1 "Score: {score}"
  text "Best ever: {best}"
  row {
    button "Add one" -> {
      score += 1
      best = max(best, score)
    }
    button "Start over" -> score = 0
  }
}

## Example: a small game
// A tiny game: tap the button when the dot is in the green.
theme "mint"

state x = 20
state speed = 4
state score = 0

fun inGreen(place) {
  give abs(place - 200) < 40
  check inGreen(200)
  check not inGreen(20)
}

do grab() {
  if inGreen(x) {
    score += 1
    say "Got it!"
  } else {
    score = 0
    say "Missed."
  }
}

every frame {
  x += speed
  if x > 380 or x < 20 {
    speed = 0 - speed
  }
}

on tap { grab() }
on key "space" { grab() }

page "Catch the dot" {
  h1 "Score: {score}"
  stage 400 by 120, alt: "A dot sliding past a green zone. Score {score}." {
    box at 200, 60 size 400, 120 color "#35190f"
    box at 200, 60 size 80, 120 color "#3fbf7f"
    circle at x, 60 size 32 color "#ffe14d"
  }
  button "Grab" -> grab()
}

## Errors
If the user pastes an error, it is JSON with line, code, problem, hint and maybe a suggested fix. Change only what is needed and return the full program.
