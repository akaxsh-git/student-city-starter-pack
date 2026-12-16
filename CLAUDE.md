# Student City Starter Pack

Entry for the Open Agentic Web Challenge (Cognizant, Devpost).
**Deadline: Jan 11, 2027, 9:30 PM IST.**

- Spec: `docs/worldwide_agentic_web_mvp_spec.md`
- Read `skills/agentify-website/SKILL.md` before building.

## Project

Helps students moving to a new city in India find a PG, a tiffin service and a scooter rental.

Key idea: no central platform. Each small local provider runs its own agentic website, and the
student's agent discovers and coordinates them.

## Parts of `my-project/`

- `pg_template/` (was `sharma_pg/`, a plain copy of `examples/guesthouse_agentified`): make it
  DATA-DRIVEN. Page and agent read name, city, area, nearby colleges, rooms, rent (₹) and rules from
  `pg-data.json`, so each new PG = copy folder + edit `pg-data.json`. Actions: show rooms, request a
  visit (with user confirmation).
- `annapurna_tiffin/` (copy of `examples/marrow_point_pizza_agentified`): menu, monthly plans, start
  a trial. Should say which city/area it serves.
- `zoom_scooters/` (copy of `examples/harbor_tours_agentified`): monthly scooter rental, book a pickup.
- `starter_pack/` (later): hub site with a city directory (city -> provider URLs by type). Takes the
  student's city, college, budget, veg/non-veg; contacts only that city's providers; compares options;
  shows total monthly cost vs budget; asks before booking each one.

## Demo data

- Pune: 2 PGs (Sharma PG in Kothrud, Green Nest PG in Viman Nagar), 1 tiffin, 1 scooter shop.
- Bengaluru: 1 PG (Sai Residency, Koramangala), to show the city filter.

## Judging and submission

- Judged on: spec use, design (complete product), impact, originality.
- Submission needs: public hosting, open-source repo, description, screenshots, demo video under 2 min.

## Working notes

- macOS, uses `python3 -m http.server`, has an Otari API key. Never put keys in files.
- The user is a student and wants to learn: explain what you change and why as you go.
- `python3 -m http.server` does not send the CORS header that other sites need to load a provider.
  It is fine for looking at one site; to test sites calling each other, use
  `node skills/agentify-website/scripts/serve_site.mjs <folder> --port <port>` (see SKILL.md step 7).

## Status and conventions (updated)

- Done: `pg_template/`, `green_nest_pg/`, `sai_residency/` (PG copies; tests live only in `pg_template/`), `annapurna_tiffin/`, `zoom_scooters/`, `starter_pack/` hub (`directory.json`, `tools/build_hub.mjs`, 11 tests; `sh my-project/run_all.sh` serves all six).
- Earlier three: Each is data-driven from one file (`pg-data.json`,
  `tiffin-data.json`, `scooter-data.json`), with 23 passing tests each (`node --test "my-project/<folder>/tests/*.test.mjs"`).
- `node my-project/tools/build_site.mjs my-project/<folder>` regenerates the network, manifest and icon
  after changing id, name, area, city, color or `shareReadsWith`. It handles every kind of site; it has a
  `KINDS` table with one entry per site type (and a `*_network.template.hocon` each).
- `shareReadsWith` in each data file is `http://127.0.0.1:8080`, the hub's local origin: change it to the hub's real origin when hosting.
- Providers share only reads with other sites; writes (visit, trial, pickup) stay on the provider's own page.
