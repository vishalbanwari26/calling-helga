cd "$(dirname "$0")/.."
node experiment/calls.ts checked > data/checked.log 2>&1
node experiment/calls.ts alone > data/alone.log 2>&1
tail -3 data/checked.log data/alone.log
