// Writes a Netlify `_headers` file into each site folder, as "Static hosting" in the skill's
// references/bundle_and_hosting.md asks: CORS on the public files other agent sites read,
// and a locked-down policy on the sandbox worker. Network file names differ per site, so
// they are read from each folder.
//   node my-project/tools/make_headers.mjs my-project/pg_template [more folders...]
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const CORS = "  Access-Control-Allow-Origin: *";
const SANDBOX = "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";

for (const folder of process.argv.slice(2)) {
  const files = await readdir(folder);
  const wellKnown = (await readdir(path.join(folder, ".well-known"))).sort();
  const open = [
    "/agent-manifest.json",
    ...files.filter((name) => name.endsWith(".network.json")).sort().map((name) => `/${name}`),
    "/links.json",
    "/agent-mcp.json",
    ...wellKnown.map((name) => `/.well-known/${name}`),
  ];
  const text = [
    ...open.flatMap((route) => [route, CORS]),
    "/runtime/sandbox-worker.js",
    SANDBOX,
    "",
  ].join("\n");
  await writeFile(path.join(folder, "_headers"), text);
  console.log(`${folder}/_headers: ${open.length} public files`);
}
