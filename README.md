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

## Try it live

- Hub: https://scsp-hub.netlify.app/
- Providers: [Sharma PG](https://scsp-sharma-pg.netlify.app/), [Green Nest PG](https://scsp-green-nest-pg.netlify.app/), [Sai Residency](https://scsp-sai-residency.netlify.app/), [Annapurna Tiffin](https://scsp-annapurna-tiffin.netlify.app/), [Zoom Scooters](https://scsp-zoom-scooters.netlify.app/)

## Which AI key to use

Each visitor brings their own key; the site holds none, and the key stays in your browser. Any
provider with an OpenAI-style `/chat/completions` API that allows browser calls works. These
free-tier ones allowed browser calls when checked:

| Provider | Router base URL | Get a key |
|---|---|---|
| Groq | `https://api.groq.com/openai/v1` | https://console.groq.com |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | https://aistudio.google.com |
| OpenRouter | `https://openrouter.ai/api/v1` | https://openrouter.ai |
| Cerebras | `https://api.cerebras.ai/v1` | https://cloud.cerebras.com |

On the hub, open **AI model settings**, enter the router base URL, a model that supports tool
calling (see the provider's model list) and your key, then save. Settings are stored per site
address, so enter them once on each address you use. Free tiers have rate limits, and one
hub question makes several model calls, so start with a short message such as "Show PGs in Pune".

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
