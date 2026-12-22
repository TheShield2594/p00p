# Why P00P instead of HTML

HTML was built to show *something* no matter how broken the code is. That is great for browsers and bad for whoever writes the code, person or AI, because mistakes stay hidden. P00P compiles to HTML, but it stops on those mistakes first.

## The problems, and what P00P does

| Problem in HTML | Home pages with it | In P00P |
|---|---|---|
| Text that is hard to read against its background | 83.9% | Built-in page styles use dark text on light colors. Drawings on a stage aren't checked. |
| Images with no alt text | 53.1% | Won't build |
| Form boxes with no label | 51% | No form boxes yet. When they come, a label should be required. |
| Links with no words | 46.3% | Won't build |
| Buttons with no words | 30.6% | Won't build |
| No page language set | 13.5% | Always set, but only to English for now |

The percentages are from the [WebAIM Million 2026](https://webaim.org/projects/million/), a yearly automatic check of the top one million home pages.

You can see these for yourself:

| Problem in HTML | In P00P |
|---|---|
| A misspelled tag like `<buton>` gives no error | Stops and asks if you meant `button` |
| A link to a missing page looks fine until someone clicks it | Stops and lists the pages you have |
| Plain HTML can't loop over a list or reuse a header by itself | `part` and `for` |
| Changing what's on the page takes JavaScript, and you update each spot by hand | Change a `state` and the page redraws itself |
| Structure, looks and behavior are three languages | One language |

## Why that matters to an AI agent

- **It finds mistakes right away.** `check --json` gives the line, the problem and often the exact fix. Broken HTML usually says nothing.
- **It has less to learn.** The whole language is one page, [SPEC.md](SPEC.md).
- **It writes less.** Here is the same counter in both. P00P takes 228 characters and HTML takes 821, and the P00P one is styled too.

```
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
```

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Counter</title>
</head>
<body>
<h1>Score: <span id="score">0</span></h1>
<p>Best ever: <span id="best">0</span></p>
<button type="button" id="add">Add one</button>
<button type="button" id="reset">Start over</button>
<script>
let score = 0;
let best = Number(localStorage.getItem("best")) || 0;
function show() {
  document.getElementById("score").textContent = score;
  document.getElementById("best").textContent = best;
}
document.getElementById("add").onclick = () => {
  score += 1;
  best = Math.max(best, score);
  localStorage.setItem("best", best);
  show();
};
document.getElementById("reset").onclick = () => {
  score = 0;
  show();
};
show();
</script>
</body>
</html>
```

## What isn't proven yet

- **Total tokens.** The program is shorter, but the agent also has to read SPEC.md. On a tiny page that costs more than it saves. P00P needs a benchmark before anyone claims it is cheaper or faster.
- **Quality of AI code.** AI models have seen a huge amount of HTML and almost no P00P. The compiler's errors should help, but nobody has measured it.

## When to use HTML instead

Use HTML or a framework today if you need:

- Forms or text boxes
- Data from a server, or logins
- Your own visual design
- A page in a language other than English
- A program split over several files
