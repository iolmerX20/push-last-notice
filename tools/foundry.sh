#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache media/models
ba --session "${BAKU_SESSION:-push-bells-1217}" script --timeout_ms 600000 --root "$PWD" --params "{\"root\":\"$PWD\"}" art/foundry.js > .cache/foundry-log.json || { tail -c 1700 .cache/foundry-log.json; exit 1; }
node -e 'let {result,warnings,problems}=require("./.cache/foundry-log.json"); console.log({result,warnings,problems})'
