import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown } from "../markdown.js";

test("raw HTML from the model is escaped", () => {
  const out = parseMarkdown('<img src=x onerror=alert(1)> `<script>` **<b>**\n```html\n<script>x</script>\n```');
  assert.ok(!/<(img|script|b)\b/.test(out));
});

test("code blocks keep newlines and symbols", () => {
  const out = parseMarkdown("```bash\n# update first\nnmap -p* 10.0.0.1 *.txt\necho `date`\n```");
  assert.ok(out.includes("<code># update first\nnmap -p* 10.0.0.1 *.txt\necho `date`</code>"));
});

test("lone asterisks are not turned into italics", () => {
  assert.equal(parseMarkdown("2 * 3 * 4"), "2 * 3 * 4");
  assert.equal(parseMarkdown("an *important* **point**"), "an <em>important</em> <strong>point</strong>");
});

test("no blank gaps around headings and code blocks", () => {
  const out = parseMarkdown("## Title\n\nText\n\n```js\nx\n```\n\nMore");
  assert.ok(out.startsWith("<h2>Title</h2>Text<div"));
  assert.ok(out.endsWith("</div>More"));
});
