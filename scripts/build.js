import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

// Keep Tailwind's jiti loader from writing its transpile cache into %TEMP%.
process.env.JITI_CACHE ??= "false";

const require = createRequire(import.meta.url);
const cli = path.join(
  path.dirname(require.resolve("@react-router/dev/package.json")),
  "bin.js"
);

function run(runtime, args) {
  const result = spawnSync(runtime, args, {
    stdio: "inherit",
    // `bun` on Windows is a .exe on PATH, which needs a shell to resolve.
    shell: runtime === "bun",
  });
  if (result.error?.code === "ENOENT") return null;
  if (result.error) throw result.error;
  return result;
}

// Node 24 on Windows intermittently aborts with a libuv assertion while tearing
// down after the prerender step. Bun runs the same CLI without that crash, so
// prefer it and only fall back to Node when Bun is unavailable.
const bunExecutable =
  process.env.npm_execpath && /[\\/]bun(\.exe)?$/i.test(process.env.npm_execpath)
    ? process.env.npm_execpath
    : null;

const result =
  (bunExecutable && run(bunExecutable, [cli, "build"])) ??
  run(process.versions.bun ? process.execPath : "bun", [cli, "build"]) ??
  run(process.execPath, [cli, "build"]);

if (!result) {
  console.error("Neither Bun nor Node could run the React Router CLI.");
  process.exit(1);
}

if (result.status !== 0) process.exit(result.status ?? 1);

await import("../vercel/prepare.js");
