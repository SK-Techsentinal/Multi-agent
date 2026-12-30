# MultiAgent

A chat dashboard with four specialist AI agents, each with its own instructions and its own conversation.

| Agent | What it helps with |
| --- | --- |
| Developer | Node.js, TypeScript, APIs, cloud deployment, Docker, CI/CD |
| Legal | South African labour law: LRA, BCEA, CCMA procedures, disciplinary hearings (information, not legal advice) |
| Reporter | Content strategy, hooks, captions and hashtags (no live access to the web or social platforms) |
| Security | Authorised security testing and learning with common Kali Linux tools |

Built with React and Vite, with a small Node.js server that calls the Claude API (`claude-sonnet-5-6`).

## Demo

**[Try the live demo](https://sk-techsentinal.xyz/Multi-agent/)**

The demo shows the interface with prewritten sample replies. It needs no API key and calls no AI model.

To run it yourself: `npm install && npm run demo`

## Screenshots

| Developer | Legal | Reporter | Security |
| --- | --- | --- | --- |
| <img src="docs/screenshots/developer.png" alt="Developer agent start screen on a phone" width="200"> | <img src="docs/screenshots/legal.png" alt="Legal agent start screen on a phone" width="200"> | <img src="docs/screenshots/reporter.png" alt="Reporter agent start screen on a phone" width="200"> | <img src="docs/screenshots/security.png" alt="Security agent start screen on a phone" width="200"> |

## Run it

You need Node.js 22.12 or later and your own Anthropic API access. API usage is billed by Anthropic and is separate from a claude.ai subscription.

1. Install: `npm install`
2. Sign in: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`
   To use a key, copy `.env.example` to `.env` and put the key there.
3. Build and start: `npm run build && npm start`
4. Open http://localhost:8787

While changing the code, run `npm run server` in one terminal and `npm run dev` in another.

Tests: `npm test`

## How it is put together

| File | Purpose |
| --- | --- |
| `multi-agent-dashboard.jsx` | The interface |
| `markdown.js` | Safe rendering of replies |
| `server/app.js` | Checks requests and calls the model |
| `server/agents.js` | Each agent's instructions |
| `demo.js`, `prompts.js` | Sample replies and suggested prompts |

## Security

- The API key stays on the server. The browser never sees it.
- The browser can only choose one of the four agents; it cannot send its own instructions.
- Model output is HTML-escaped before it is formatted.
- The server limits request size, message length and history (the last 60 messages).

## Putting it online

As shipped, the server listens on your own computer only. **Do not expose it to the internet as it is:** it has no sign-in and no rate limit, so anyone who found it could spend your API credit. Add both first.

The full app cannot run on GitHub Pages, which only serves static files and cannot keep a key secret. The demo can.

Conversations are held in the browser tab and are lost on refresh.
