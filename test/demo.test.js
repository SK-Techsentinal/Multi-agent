import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMPTS } from "../prompts.js";
import { sampleReply, FALLBACK } from "../demo.js";
import { parseMarkdown } from "../markdown.js";

test("every suggested prompt has its own sample reply", () => {
  const all = Object.values(PROMPTS).flat();
  assert.equal(all.length, 12);
  for (const prompt of all) {
    const reply = sampleReply(prompt);
    assert.notEqual(reply, FALLBACK, prompt);
    assert.ok(!parseMarkdown(reply).includes("```"), `unclosed code block: ${prompt}`);
  }
});

test("anything else gets the fallback", () => {
  assert.equal(sampleReply("hello"), FALLBACK);
  assert.equal(sampleReply("constructor"), FALLBACK);
});
