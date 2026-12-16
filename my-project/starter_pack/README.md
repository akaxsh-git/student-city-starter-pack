# starter_pack

The hub of the Student City Starter Pack. A student gives their city, college, budget and
veg/non-veg; the assistant asks **only the providers in that city**, compares them, totals
the month against the budget, and sends the student to each provider's own page to confirm.

There is no central platform: the hub holds no PG, tiffin or scooter data. Each provider is
its own agentic website, and the hub's assistant calls its network, in the student's browser,
after the student agrees on a consent card.

## Run it (whole demo)

```shell
sh my-project/run_all.sh
```

Open http://127.0.0.1:8080/ and paste your own Otari key under **AI model settings** (never
in a file). Try: "I'm moving to Pune for MIT World Peace University, budget 20000, veg."

## Add a provider or a city

1. Build the provider's site (copy a folder, edit its data file, run `tools/build_site.mjs`).
   Its `shareReadsWith` must include the hub's origin.
2. Add it to `directory.json` under its city and kind.
3. `node my-project/tools/build_hub.mjs my-project/starter_pack`

The build writes the network, the consent-card names and `allowed_peers` from `directory.json`.

## Before hosting

`directory.json` uses `http://localhost:808x`, which works only on this machine. Put each
provider's https URLs there, set each provider's `shareReadsWith` to the hub's https origin,
rebuild every site, and run `check_partner.mjs` on each.

## Test

```shell
node --test "my-project/starter_pack/tests/*.test.mjs"
```

## What the assistant can do

- `get_profile`, `get_directory`, `total_cost`: three reads. It books nothing: a visit, trial
  or pickup is confirmed on the provider's page, because providers share only reads.
- Limits: a message reaches at most 4 providers and 1 per provider; each call uses the
  student's key and costs more than the consent card's estimate.
