# Student City Starter Pack

Helps a student moving to a new city in India find a PG, a tiffin service and a scooter rental.
There is no central platform: each small local provider runs its own agentic website, and the
student's agent discovers and coordinates only the providers in their city.

Built for the Open Agentic Web Challenge (Cognizant) using the `agentify-website` skill.

## What is in here

- `my-project/starter_pack/` the hub: city, college, budget and diet in; options compared; monthly total against budget; asks before each booking.
- `my-project/pg_template/`, `green_nest_pg/`, `sai_residency/` PGs, each driven by one `pg-data.json`.
- `my-project/annapurna_tiffin/` tiffin menu, monthly plans, start a trial.
- `my-project/zoom_scooters/` monthly scooter rental, book a pickup.
- `skills/agentify-website/` the skill and tools used to build the sites (Apache 2.0).
- `docs/` the MVP spec.

## Run the whole demo locally

Needs Node. From this folder:

```shell
sh my-project/run_all.sh
```

Open http://127.0.0.1:8080/ and paste your own Otari key under **AI model settings**.
The key stays in your browser; never put it in a file.

## Test

```shell
node --test "my-project/*/tests/*.test.mjs"
```

## Add a provider

Copy a provider folder, edit its data file, run `node my-project/tools/build_site.mjs my-project/<folder>`,
add it to `my-project/starter_pack/directory.json`, then `node my-project/tools/build_hub.mjs my-project/starter_pack`.

## License

Apache 2.0, see `LICENSE`.
