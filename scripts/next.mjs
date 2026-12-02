// Runs the Next.js CLI from the project folder spelled the way the file system spells it.
//
// On Windows, a terminal can start in `c:\...` while Node resolves modules as `C:\...`. Next then
// loads its own internals twice and every page fails to prerender with "Expected
// workUnitAsyncStorage to have a store". Starting Next from the canonical path avoids that.
// Elsewhere the path is already canonical and this changes nothing.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = realpathSync.native(process.cwd());
const next = createRequire(path.join(cwd, "package.json")).resolve("next/dist/bin/next");
const run = spawnSync(process.execPath, [next, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(run.status ?? 1);
