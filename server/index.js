import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { createServer } from "./app.js";

const port = Number(process.env.PORT) || 8787;
const staticDir = fileURLToPath(new URL("../dist", import.meta.url));

// Listens on this computer only. See "Putting it online" in the README first.
createServer({ client: new Anthropic(), staticDir }).listen(port, "127.0.0.1", () => {
  console.log(`MultiAgent running on http://localhost:${port}`);
});
