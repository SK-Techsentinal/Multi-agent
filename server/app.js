import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPTS } from "./agents.js";

export const MODEL = "claude-sonnet-5-6";
const MAX_BODY_BYTES = 200_000;
const MAX_MESSAGES = 60;
const MAX_CHARS = 20_000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(body));
}

// This server spends your API credit, so it only answers requests addressed to
// a host name you expect. That blocks DNS-rebinding pages from reaching it.
function hostAllowed(req, allowedHosts) {
  const host = (req.headers.host || "").replace(/:\d+$/, "").toLowerCase();
  return allowedHosts.includes(host);
}

async function readJson(req) {
  if (!(req.headers["content-type"] || "").startsWith("application/json")) {
    throw new HttpError(415, "Send JSON.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "That conversation is too long. Clear the chat and try again.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

export function validateChat(body) {
  const { agent, messages } = body ?? {};
  if (!Object.hasOwn(SYSTEM_PROMPTS, agent)) throw new HttpError(400, "Unknown agent.");
  if (!Array.isArray(messages) || messages.length === 0) throw new HttpError(400, "No messages.");
  const clean = messages.slice(-MAX_MESSAGES).map((m) => {
    if (!["user", "assistant"].includes(m?.role) || typeof m.content !== "string" || !m.content.trim()) {
      throw new HttpError(400, "Invalid message.");
    }
    if (m.role === "user" && m.content.length > MAX_CHARS) {
      throw new HttpError(413, `Keep each message under ${MAX_CHARS} characters.`);
    }
    return { role: m.role, content: m.content };
  });
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length || clean.at(-1).role !== "user") throw new HttpError(400, "The last message must be yours.");
  return { agent, messages: clean };
}

export function replyText(response) {
  if (response.stop_reason === "refusal") return "I can't help with that request.";
  // A reply can hold thinking blocks too; only the text blocks are for the reader.
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  if (response.stop_reason === "max_tokens") return `${text}\n\n*(Reply cut off at the length limit. Ask me to continue.)*`;
  return text || "No response.";
}

async function chat(client, { agent, messages }) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    system: SYSTEM_PROMPTS[agent],
    messages,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  return replyText(response);
}

function describeError(err) {
  if (err instanceof HttpError) return [err.status, err.message];
  if (err instanceof Anthropic.AuthenticationError || /authentication method/i.test(err?.message)) {
    return [500, "The server has no valid Anthropic API key. See the README."];
  }
  if (err instanceof Anthropic.RateLimitError) return [429, "Rate limit reached. Wait a moment and try again."];
  if (err instanceof Anthropic.APIError) return [502, `The model service returned an error (${err.status ?? "network"}).`];
  return [500, "Something went wrong on the server."];
}

async function serveStatic(req, res, root) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return sendJson(res, 400, { error: "Bad address." });
  }
  const file = path.join(root, pathname === "/" ? "index.html" : pathname);
  if (!file.startsWith(root + path.sep)) return sendJson(res, 404, { error: "Not found." });
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
    });
    res.end(data);
  } catch {
    sendJson(res, 404, { error: "Not found." });
  }
}

export function createServer({ client, staticDir, allowedHosts = ["localhost", "127.0.0.1"] }) {
  const root = path.resolve(staticDir);
  return http.createServer(async (req, res) => {
    if (!hostAllowed(req, allowedHosts)) return sendJson(res, 403, { error: "Host not allowed." });
    if (req.url === "/api/chat" && req.method === "POST") {
      try {
        const reply = await chat(client, validateChat(await readJson(req)));
        return sendJson(res, 200, { reply });
      } catch (err) {
        const [status, message] = describeError(err);
        if (status >= 500) console.error(err?.message);
        return sendJson(res, status, { error: message });
      }
    }
    if (req.method === "GET") return serveStatic(req, res, root);
    sendJson(res, 404, { error: "Not found." });
  });
}
