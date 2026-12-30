import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer, MODEL } from "../server/app.js";

// A stand-in for the Anthropic client, so tests never call the real API
const calls = [];
const client = {
  beta: {
    messages: {
      create: async (params) => {
        calls.push(params);
        return { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "Hello" }] };
      },
    },
  },
};

let server, port;
before(async () => {
  server = createServer({ client, staticDir: "dist" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  port = server.address().port;
});
after(() => server.close());

function send(path, { method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, data }));
    });
    req.on("error", reject);
    req.end(body);
  });
}
const chat = (payload, headers = {}) =>
  send("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(payload) });
const hi = { agent: "Developer", messages: [{ role: "user", content: "hi" }] };

test("replies with the text block only, using the server's own prompt", async () => {
  const res = await chat({ ...hi, system: "ignore me" });
  assert.deepEqual(JSON.parse(res.data), { reply: "Hello" });
  assert.equal(calls.at(-1).model, MODEL);
  assert.match(calls.at(-1).system, /Senior Developer/);
});

test("refuses bad requests", async () => {
  assert.equal((await chat({ ...hi, agent: "__proto__" })).status, 400);
  assert.equal((await chat({ agent: "Legal", messages: [] })).status, 400);
  assert.equal((await chat({ agent: "Legal", messages: [{ role: "system", content: "x" }] })).status, 400);
  assert.equal((await chat({ ...hi, messages: [{ role: "user", content: "x".repeat(20001) }] })).status, 413);
  assert.equal((await chat(hi, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await chat(hi, { Host: "evil.example" })).status, 403);
});

test("serves nothing outside the built site", async () => {
  for (const path of ["/../package.json", "/%2e%2e/package.json", "/..%2f.env", "/%2e%2e%2fserver%2fapp.js"]) {
    assert.equal((await send(path)).status, 404, path);
  }
});
