// Minimal, safe Markdown to HTML for model output.
// Everything is HTML-escaped first; code is set aside so that the text
// formatting rules never touch it.

export function escHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function parseMarkdown(input) {
  const kept = [];
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`;

  let text = escHtml(String(input).replace(/\u0000/g, ""));

  // Fenced code blocks: newlines stay as real newlines so Copy keeps them
  text = text.replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g, (_, lang, code) => {
    const label = lang ? `<span class="code-lang">${lang}</span>` : "";
    const body = code.replace(/^\n+/, "").replace(/\s+$/, "");
    return keep(
      `<div class="code-block">${label}<pre><code>${body}</code></pre><button type="button" class="copy-code-btn">Copy</button></div>`
    );
  });
  // Inline code
  text = text.replace(/`([^`\n]+)`/g, (_, code) => keep(`<code class="inline-code">${code}</code>`));

  // Headers
  text = text.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  text = text.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  text = text.replace(/^# (.+)$/gm, "<h1>$1</h1>");
  // Bold, then italic. The markers must hug the text, so "2 * 3 * 4" is left alone.
  text = text.replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(?<![\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, "<em>$1</em>");
  // Line breaks
  text = text.replace(/\n/g, "<br/>");

  return (
    text
      .replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)])
      // Headings and code blocks have their own spacing, so drop the breaks around them
      .replace(/(<br\/>)+(?=<h[1-3]>|<div class="code-block">)/g, "")
      .replace(/(<\/h[1-3]>|<\/button><\/div>)(<br\/>)+/g, "$1")
  );
}
