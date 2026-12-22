import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";

// jiti reads this when its module is first loaded; Tailwind uses it to load
// tailwind.config.ts. Disable its temp cache before importing Vite so it never
// tries to write to %TEMP%\node-jiti.
process.env.JITI_CACHE ??= "false";

// Load local secrets from the git-ignored .env file before Vite starts.
// Existing shell environment variables take precedence.
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;

  for (const line of fs
    .readFileSync(file, "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;

    const quoted =
      (rawValue.startsWith('"') && rawValue.endsWith('"')) ||
      (rawValue.startsWith("'") && rawValue.endsWith("'"));
    process.env[key] = quoted
      ? rawValue.slice(1, -1)
      : rawValue.replace(/\s+#.*$/, "");
  }
}

loadEnvFile(fileURLToPath(new URL(".env", import.meta.url)));

function parsePort(value) {
  const raw = value?.trim();
  if (!raw || !/^\d+$/.test(raw)) return 3000;
  const port = Number.parseInt(raw, 10);
  return port >= 1 && port <= 65535 ? port : 3000;
}

const PORT = parsePort(process.env.PORT);

const app = express();
app.disable("x-powered-by");

console.log("Starting development server");
const viteDevServer = await import("vite").then((vite) =>
  vite.createServer({
    server: { middlewareMode: true },
  })
);
app.use(viteDevServer.middlewares);
app.use(async (req, res, next) => {
  try {
    const source = await viteDevServer.ssrLoadModule("./server/app.ts");
    return await source.default(req, res, next);
  } catch (error) {
    if (typeof error === "object" && error instanceof Error) {
      viteDevServer.ssrFixStacktrace(error);
    }
    next(error);
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
