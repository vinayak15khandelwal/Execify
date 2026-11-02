#!/bin/sh
set -eu
cd /tmp
printf %s "$CODE" | base64 -d > source
printf %s "$STDIN_DATA" | base64 -d > input
unset CODE STDIN_DATA
case "$1" in
  cpp)
    timeout -k 1 15 g++ -std=c++17 -O1 -x c++ source -o program || {
      rc=$?
      if [ "$rc" = 124 ]; then exit 124; fi
      exit 65
    }
    set -- ./program ;;
  python) mv source main.py; set -- python3 main.py ;;
  javascript) mv source main.js; set -- node main.js ;;
esac
# Preserve the actual program exit code separately from the timer's code.
timeout -k 1 10 sh -c '"$@" < input; echo "$?" > .exit' run "$@" || exit 124
rc=$(cat .exit)
if [ "$rc" != 0 ]; then printf '\nEXECIFY_EXIT=%s\n' "$rc" >&2; exit 70; fi
