import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { Costs, Directory, Profile } from "../js/hub.js";

const FOLDER = new URL("../", import.meta.url);
const read = async (file) => JSON.parse(await readFile(new URL(file, FOLDER), "utf8"));
const directory = async () => new Directory(await read("directory.json"));

test("the shipped directory.json has no problems", async () => {
  assert.deepEqual(Directory.problems(await read("directory.json")), []);
});

test("problems names what is wrong in plain words", () => {
  assert.match(Directory.problems({})[0], /cities/);
  const bad = { cities: { Pune: { pg: [{ name: "X", area: "Y", page: "" , network: "http://a.example/"}], tiffin: [] } } };
  const found = Directory.problems(bad);
  assert.ok(found.some((text) => /no "page"/.test(text)));
  assert.ok(found.some((text) => /"scooter" list/.test(text)));
  assert.ok(found.some((text) => /no network name/.test(text)));
});

test("a city is found whatever the capitals, and only that city's providers come back", async () => {
  const hub = await directory();
  const pune = hub.forCity("  pUNE ");
  assert.equal(pune.ok, true);
  assert.equal(pune.city, "Pune");
  assert.deepEqual(pune.providers.pg.map((p) => p.name), ["Sharma PG", "Green Nest PG"]);
  assert.equal(pune.providers.tiffin.length, 1);
  assert.deepEqual(pune.missing, []);
  const names = Object.values(pune.providers).flat().map((p) => p.name);
  assert.ok(!names.includes("Sai Residency"), "a Bengaluru PG must never show for Pune");
});

test("a city with gaps says which kinds are missing", async () => {
  const blr = (await directory()).forCity("Bengaluru");
  assert.deepEqual(blr.providers.pg.map((p) => p.name), ["Sai Residency"]);
  assert.deepEqual(blr.missing, ["Tiffin service", "Scooter rental"]);
});

test("a city with gaps offers its join link, and a full city does not", async () => {
  const hub = await directory();
  assert.match(hub.forCity("Bengaluru").joinLink, /^https:\/\/github\.com\//);
  assert.equal(hub.forCity("Pune").joinLink, null);
});

test("a joinLink that is not a web or mail address is a problem", () => {
  const bad = { cities: { Goa: { joinLink: "javascript:alert(1)", pg: [], tiffin: [], scooter: [] } } };
  assert.ok(Directory.problems(bad).some((text) => /joinLink/.test(text)));
});

test("an unlisted city is refused with the cities that exist", async () => {
  const result = (await directory()).forCity("Delhi");
  assert.equal(result.ok, false);
  assert.match(result.reason, /Delhi/);
  assert.match(result.reason, /Pune, Bengaluru/);
  assert.deepEqual(result.cities, ["Pune", "Bengaluru"]);
  assert.equal((await directory()).forCity("").ok, false);
});

test("each provider gets the tool name its network URL gives", async () => {
  const pune = (await directory()).forCity("Pune");
  assert.deepEqual(pune.providers.scooter.map((p) => p.tool), ["zoom_scooters"]);
});

test("Profile cleans what the form gives", () => {
  assert.deepEqual(Profile.from({ city: " Pune ", college: " MIT ", budget: "₹ 18,000", diet: "veg" }),
    { city: "Pune", college: "MIT", budget: 18000, diet: "veg" });
  assert.deepEqual(Profile.from({ budget: "-5", diet: "vegan" }), { city: "", college: "", budget: null, diet: "" });
});

test("Costs adds the month, the one-time money and compares with the budget", () => {
  const items = [
    { label: "PG", monthly: 8000, oneTime: 16000 },
    { label: "Tiffin", monthly: 3000 },
    { label: "Scooter", monthly: 3500, oneTime: 3000 },
  ];
  const under = Costs.total({ budget: 15000, items });
  assert.equal(under.monthlyTotal, 14500);
  assert.equal(under.oneTimeTotal, 19000);
  assert.equal(under.firstMonthTotal, 33500);
  assert.equal(under.withinBudget, true);
  assert.equal(under.differenceFromBudget, 500);
  const over = Costs.total({ budget: 14000, items });
  assert.equal(over.withinBudget, false);
  assert.equal(over.differenceFromBudget, -500);
  assert.equal("withinBudget" in Costs.total({ items }), false);
});

test("the network can ask every provider in the directory, and only those", async () => {
  const hub = await directory();
  const urls = hub.all().map((p) => p.network).sort();
  const network = await read("starter_pack.network.json");
  const front = JSON.stringify(network);
  for (const url of urls) {
    assert.ok(front.includes(url), `${url} is missing from the network file`);
  }
  const manifest = await read("agent-manifest.json");
  for (const url of urls) {
    assert.ok(manifest.allowed_peers.includes(new URL(url).origin), `${url} origin is not in allowed_peers`);
  }
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.actions.agentTools, ["get_profile", "get_directory", "total_cost"]);
});

test("every provider in the directory is a real site that shares its reads with this hub", async () => {
  const hub = await directory();
  const sites = new Map();
  for (const [folder, file] of [["pg_template", "pg-data.json"], ["green_nest_pg", "pg-data.json"], ["sai_residency", "pg-data.json"],
    ["annapurna_tiffin", "tiffin-data.json"], ["zoom_scooters", "scooter-data.json"]]) {
    const data = JSON.parse(await readFile(new URL(`../../${folder}/${file}`, import.meta.url), "utf8"));
    sites.set(data.id, data);
  }
  for (const provider of hub.all()) {
    const site = sites.get(Directory.toolName(provider.network));
    assert.ok(site, `${provider.network} is not one of the built sites`);
    assert.equal(site.name, provider.name);
    assert.equal(site.city, provider.city);
    assert.ok(site.shareReadsWith.includes("https://scsp-hub.netlify.app"), `${site.id} does not share reads with the hub`);
  }
});

test("the skill's own check passes on the built hub", () => {
  const skill = new URL("../../../skills/agentify-website/scripts/build_network.mjs", import.meta.url).pathname;
  const run = spawnSync(process.execPath, [skill, new URL("starter_pack.hocon", FOLDER).pathname, "--manifest", new URL("agent-manifest.json", FOLDER).pathname, "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.ok(!/WARNING/.test(run.stdout + run.stderr), run.stdout);
});
