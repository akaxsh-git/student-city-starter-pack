#!/bin/sh
# Serves the starter pack and its five demo providers on this machine. Press Ctrl+C to stop all.
#   sh my-project/run_all.sh
# The hub is on 127.0.0.1 and the providers on localhost, so the key cookie of one never
# reaches the other. The ports match directory.json and each provider's "shareReadsWith".
cd "$(dirname "$0")/.." || exit 1
SERVE=skills/agentify-website/scripts/serve_site.mjs
trap 'kill 0' INT TERM EXIT
node $SERVE my-project/starter_pack --port 8080 --open-as 127.0.0.1 &
node $SERVE my-project/pg_template --port 8081 --open-as localhost &
node $SERVE my-project/green_nest_pg --port 8082 --open-as localhost &
node $SERVE my-project/annapurna_tiffin --port 8083 --open-as localhost &
node $SERVE my-project/zoom_scooters --port 8084 --open-as localhost &
node $SERVE my-project/sai_residency --port 8085 --open-as localhost &
wait
