// Turns a site's data file into the public files other agent sites read.
//
//   node my-project/tools/build_site.mjs my-project/<site folder>
//
// It works for every kind of provider site. The folder's data file says which kind it is:
// pg-data.json (a PG), tiffin-data.json (a tiffin service) or scooter-data.json (a scooter shop).
//
// Why it exists: the page reads its data file when it opens, but other agent sites never
// open the page. They fetch agent-manifest.json and the network file, which are plain
// files, so the site's own name must already be in them. The network name matters most: a
// calling agent names its tool after it, so two sites with one network name would look
// like the same tool.
//
// It writes <id>.hocon, agent-manifest.json, links.json and favicon.svg, then runs the
// agentify-website skill's build, which checks them and writes the rest. Run it after you
// change the id, name, area, city, color or the list of sites allowed to read. Prices,
// rooms, plans and rules are read by the page when it opens, so they need no build.
import { spawnSync } from "node:child_process";
import { access, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const SKILL_BUILD = path.join(TOOLS, "../../skills/agentify-website/scripts/build_network.mjs");
const ROUTER = "https://api.otari.ai/api/v1";

/** The icon's inside, drawn in white on the site's color. */
const HOUSE = `<path d="M6 16 16 7l10 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M9 17v8h14v-8" fill="#fff"/>
  <rect x="13.5" y="18" width="5" height="7" rx="1" fill="#f2c46d"/>`;
const POT = `<path d="M7 14h18v4a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z" fill="#fff"/>
  <path d="M5 14h22" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  <path d="M12 11c-1-2 1-3 0-5M17 11c-1-2 1-3 0-5M22 11c-1-2 1-3 0-5" fill="none" stroke="#f2c46d" stroke-width="2" stroke-linecap="round"/>`;

/**
 * The kinds of site this builds. Each says where its data is, what its assistant is
 * called, which actions it has and how to describe it.
 */
const SCOOTER = `<circle cx="9" cy="23" r="4" fill="#fff"/><circle cx="24" cy="23" r="4" fill="#fff"/>
  <path d="M9 23h7l3-8h4M14 15h5l1 8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19 15l1.5-6H25" fill="none" stroke="#f2c46d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;

const KINDS = {
  pg: {
    dataFile: "pg-data.json",
    module: "js/pg-data.js",
    checker: "PgData",
    template: "pg_network.template.hocon",
    front: "pg_assistant",
    actions: ["get_pg_info", "show_rooms", "request_visit"],
    tag: "student-pg",
    icon: HOUSE,
    description: (d) => `Ask about rooms, rent, costs and house rules at ${d.name} in ${d.area}, ${d.city}, and request a visit.`,
    queries: (d) => [
      "Which is your cheapest room with a free bed, and what do I pay on the day I move in?",
      `How far are you from ${d.nearbyColleges[0].name}?`,
      "Can my friends visit me, and when does the gate close?",
      "I want to come and see a room. Which days can I visit?",
      "Can you also arrange my tiffin and a scooter?",
    ],
  },
  tiffin: {
    dataFile: "tiffin-data.json",
    module: "js/tiffin-data.js",
    checker: "TiffinData",
    template: "tiffin_network.template.hocon",
    front: "tiffin_assistant",
    actions: ["get_tiffin_info", "show_plans", "start_trial"],
    tag: "tiffin",
    icon: POT,
    description: (d) => `Ask about veg and non-veg monthly plans, the menu and delivery areas at ${d.name} in ${d.area}, ${d.city}, and start a trial.`,
    queries: (d) => [
      "What is your cheapest veg plan, and what does the trial cost?",
      "What is on the menu on Thursday for a non-veg student?",
      `Do you deliver to ${d.servesAreas.at(-1)}, and when does lunch arrive?`,
      "What if I need to skip a meal?",
      "Can you also find me a PG and a scooter?",
    ],
  },
  scooter: {
    dataFile: "scooter-data.json",
    module: "js/scooter-data.js",
    checker: "ScooterData",
    template: "scooter_network.template.hocon",
    front: "scooter_assistant",
    actions: ["get_scooter_info", "show_scooters", "book_pickup"],
    tag: "scooter-rental",
    icon: SCOOTER,
    description: (d) => `Ask about scooters, rent, deposit and rules at ${d.name} in ${d.area}, ${d.city}, and book a pickup.`,
    queries: (d) => [
      "What is your cheapest scooter that is free, and what do I pay on the day I pick it up?",
      "Do you have an electric scooter, and how many kilometres are included?",
      "What documents do I need to bring?",
      "I want to pick up a scooter. Which days can I come?",
      "Can you also find me a PG and a tiffin?",
    ],
  },
};

/**
 * Build the agent-manifest.json for a site.
 *
 * :param kind: the kind's settings from KINDS
 * :param data: the site's data
 * :param description: one sentence on what the assistant does
 * :return: the manifest
 */
function manifest(kind, data, description) {
  return {
    brand: `${data.name} Assistant`,
    networks: [
      {
        name: data.id,
        front_man: kind.front,
        hocon: `./${data.id}.network.json`,
        description: description,
        tags: ["agentified-website", kind.tag, data.city.toLowerCase()],
        sample_queries: kind.queries(data),
      },
    ],
    llm_router: { base_url: ROUTER, mock: false, byok_router: ROUTER },
    allowed_peers: [],
    peer_policy: {
      mode: "closed",
      deny_origins: [],
      note: "This site's assistant calls no other sites.",
    },
    agent_mcp: {
      protocol: "nsdeploy-agent-mcp/v1",
      network: data.id,
      front_man: kind.front,
      available: false,
      reason: "This is a static bundle; a public MCP facade requires an application host.",
    },
    theme: { primary: data.color },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [
        { network: data.id, front_man: kind.front, aliases: [data.id, kind.front], url: data.id },
      ],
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
    actions: {
      version: 1,
      module: "./site-actions.js",
      bridge: "./bridge/action-bridge.html",
      agentTools: kind.actions,
    },
  };
}

/**
 * Draw the site icon in the site's color.
 *
 * :param kind: the kind's settings
 * :param color: the site's color
 * :return: the SVG text
 */
function favicon(kind, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="${color}"/>
  ${kind.icon}
</svg>
`;
}

/**
 * Find which kind of site a folder is, from its data file.
 *
 * :param folder: the site's folder
 * :return: the kind's settings
 * :raises Error: when the folder has none of the data files
 */
async function kindOf(folder) {
  for (const kind of Object.values(KINDS)) {
    try {
      await access(path.join(folder, kind.dataFile));
      return kind;
    } catch {
      // Try the next kind.
    }
  }
  const files = Object.values(KINDS).map((kind) => kind.dataFile).join(" or ");
  throw new Error(`${folder} has no ${files}.`);
}

/**
 * Build one site folder.
 *
 * :param folder: the site's folder
 * :return: the process exit code
 */
async function build(folder) {
  const kind = await kindOf(folder);
  const checkers = await import(pathToFileURL(path.join(folder, kind.module)));
  const data = JSON.parse(await readFile(path.join(folder, kind.dataFile), "utf8"));
  const problems = checkers[kind.checker].problems(data);
  if (problems.length) {
    console.error(`Nothing was built. Fix ${kind.dataFile}:\n- ${problems.join("\n- ")}`);
    return 1;
  }

  const description = kind.description(data);
  const values = {
    NAME: data.name,
    AREA: data.area,
    CITY: data.city,
    DESCRIPTION: description,
    SAMPLE_QUERIES: JSON.stringify(kind.queries(data)),
  };
  const template = await readFile(path.join(TOOLS, kind.template), "utf8");
  const hocon = template.replace(/@@([A-Z_]+)@@/g, (_, key) => values[key]);

  // A copied folder still has the network files of the site it was copied from.
  for (const file of await readdir(folder)) {
    const old = /^([a-z0-9_]+)\.(hocon|network\.json)$/.exec(file);
    if (old && old[1] !== data.id) {
      console.log(`Removing ${file}, which belongs to the site this folder was copied from.`);
      await rm(path.join(folder, file));
    }
  }
  const asJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const files = {
    [`${data.id}.hocon`]: hocon,
    "agent-manifest.json": asJson(manifest(kind, data, description)),
    "links.json": asJson({ version: 1, networks: { [data.id]: {} } }),
    "favicon.svg": favicon(kind, data.color),
  };
  for (const [file, text] of Object.entries(files)) {
    await writeFile(path.join(folder, file), text);
  }
  const result = spawnSync(process.execPath, [
    SKILL_BUILD,
    path.join(folder, `${data.id}.hocon`),
    "--manifest",
    path.join(folder, "agent-manifest.json"),
  ], { stdio: "inherit" });
  return result.status ?? 1;
}

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: node my-project/tools/build_site.mjs my-project/<site folder>");
  process.exitCode = 2;
} else {
  try {
    process.exitCode = await build(path.resolve(folder));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
