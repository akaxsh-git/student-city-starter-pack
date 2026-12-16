// Turns the starter pack's directory.json into the public files other agent sites read.
//
//   node my-project/tools/build_hub.mjs my-project/starter_pack
//
// Why it exists: the hub's assistant can ask a provider only if the provider's network URL
// is named in its network file, in link_labels and in the manifest's allowed_peers. All
// three come from directory.json, so adding a provider is one edit there plus this build.
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const SKILL_BUILD = path.join(TOOLS, "../../skills/agentify-website/scripts/build_network.mjs");
const ROUTER = "https://api.otari.ai/api/v1";
const ID = "starter_pack";
const FRONT = "starter_pack_assistant";
const COLOR = "#0f766e";
const ACTIONS = ["get_profile", "get_directory", "total_cost"];
const DESCRIPTION = "Plans a move to a new city: asks the PGs, tiffin services and scooter shops in the student's city, compares them and totals the month against the budget.";

/**
 * Build the starter pack folder.
 *
 * :param folder: the hub's folder
 * :return: the process exit code
 */
async function build(folder) {
  const { Directory } = await import(pathToFileURL(path.join(folder, "js/hub.js")));
  const data = JSON.parse(await readFile(path.join(folder, "directory.json"), "utf8"));
  const problems = Directory.problems(data);
  if (problems.length) {
    console.error(`Nothing was built. Fix directory.json:\n- ${problems.join("\n- ")}`);
    return 1;
  }
  const providers = new Map();
  const names = new Map();
  for (const found of new Directory(data).all()) {
    providers.set(found.network, found.name);
    const tool = Directory.toolName(found.network);
    if (names.has(tool) && names.get(tool) !== found.network) {
      console.error(`Nothing was built. ${found.network} and ${names.get(tool)} would both be the tool "${tool}". Give one provider another network name.`);
      return 1;
    }
    names.set(tool, found.network);
  }
  const urls = [...providers.keys()];
  const lines = [...providers].map(([url, name]) => `- To ask ${name}, call ${Directory.toolName(url)}.`);
  const values = {
    PARTNER_LINES: lines.join("\n"),
    LINK_LABELS: JSON.stringify(Object.fromEntries(providers), null, 8).replace(/\n}/, "\n    }"),
    PARTNER_TOOLS: urls.map((url) => `,\n                ${JSON.stringify(url)}`).join(""),
  };
  const template = await readFile(path.join(TOOLS, "hub_network.template.hocon"), "utf8");
  const hocon = template.replace(/@@([A-Z_]+)@@/g, (_, key) => values[key]);
  const origins = [...new Set(urls.map((url) => new URL(url).origin))];
  const manifest = {
    brand: "Student City Starter Pack Assistant",
    networks: [{
      name: ID,
      front_man: FRONT,
      hocon: `./${ID}.network.json`,
      description: DESCRIPTION,
      tags: ["agentified-website", "student-hub", "directory"],
      sample_queries: JSON.parse(/"sample_queries":\s*(\[[^\]]*\])/.exec(template)[1]),
    }],
    llm_router: { base_url: ROUTER, mock: false, byok_router: ROUTER },
    allowed_peers: origins,
    peer_policy: {
      mode: "closed",
      deny_origins: [],
      note: "This site's assistant calls the provider sites in allowed_peers after the visitor agrees.",
    },
    agent_mcp: {
      protocol: "nsdeploy-agent-mcp/v1",
      network: ID,
      front_man: FRONT,
      available: false,
      reason: "This is a static bundle; a public MCP facade requires an application host.",
    },
    theme: { primary: COLOR },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [{ network: ID, front_man: FRONT, aliases: [ID, FRONT], url: ID }],
      imports: [],
      link_updates: { mode: "browser-local" },
    },
    deployment: {
      mode: "static",
      self_contained_runtime: true,
      browser_mock: false,
      direct_byok: true,
      direct_mcp_requires_cors: true,
      public_mcp_facade: false,
    },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: ACTIONS },
  };
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="${COLOR}"/>
  <path d="M16 5a7 7 0 0 1 7 7c0 5-7 15-7 15S9 17 9 12a7 7 0 0 1 7-7z" fill="#fff"/>
  <circle cx="16" cy="12" r="2.6" fill="#f2c46d"/>
</svg>
`;
  const asJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const files = {
    [`${ID}.hocon`]: hocon,
    "agent-manifest.json": asJson(manifest),
    "links.json": asJson({ version: 1, networks: { [ID]: {} } }),
    "favicon.svg": icon,
  };
  for (const [file, text] of Object.entries(files)) {
    await writeFile(path.join(folder, file), text);
  }
  const result = spawnSync(process.execPath, [
    SKILL_BUILD,
    path.join(folder, `${ID}.hocon`),
    "--manifest",
    path.join(folder, "agent-manifest.json"),
  ], { stdio: "inherit" });
  return result.status ?? 1;
}

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: node my-project/tools/build_hub.mjs my-project/starter_pack");
  process.exitCode = 2;
} else {
  try {
    process.exitCode = await build(path.resolve(folder));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
