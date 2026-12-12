#!/bin/sh
# Every test suite, one after another (some fail only when several run at once), with a one-line result each.
# Usage: sh test/suites.sh            (builds first; logs in /tmp/igp-suites/)
#        SKIP_SOLO=1 sh test/suites.sh  (skips the long solo comparison, about 8 minutes)
# test/net.py needs the Worker running locally (npx wrangler dev --port 8787); it's skipped if nothing answers there.
# test/relay.py starts its own Worker; set WRANGLER=/path/to/wrangler if npx can't fetch it.
cd "$(dirname "$0")/.." || exit 1
python3 build.py > /dev/null || exit 1
mkdir -p /tmp/igp-suites
SUITES="v2 v4 v5 v6 v7 v8 v9 v10 v11 v12 v13 v14 v15 v16 v17 v18 v19 leg sim run mp1 mp2 mp3 mp4"
bad=0
for s in $SUITES; do
  [ -f "test/$s.py" ] || continue
  t0=$(date +%s)
  timeout 900 python3 "test/$s.py" > "/tmp/igp-suites/$s.log" 2>&1; code=$?
  fails=$(grep -c '^FAIL ' "/tmp/igp-suites/$s.log")
  passes=$(grep -c '^PASS' "/tmp/igp-suites/$s.log")
  if [ $code -ne 0 ] || [ "$fails" -gt 0 ]; then bad=$((bad + 1)); r=FAIL; else r=ok; fi
  echo "$r $s: $passes passed, $fails failed, exit $code, $(( $(date +%s) - t0 ))s"
  [ "$r" = FAIL ] && grep '^FAIL ' "/tmp/igp-suites/$s.log" | head -5 | sed 's/^/    /'
done
if curl -s -o /dev/null http://127.0.0.1:8787/igp/nettest/; then
  timeout 600 python3 test/net.py > /tmp/igp-suites/net.log 2>&1; code=$?
  if [ $code -ne 0 ]; then bad=$((bad + 1)); echo "FAIL net"; grep '^FAIL' /tmp/igp-suites/net.log | head -5; else echo "ok net: $(grep -c '^PASS' /tmp/igp-suites/net.log) passed"; fi
else echo "skipped net (no wrangler dev on port 8787)"; fi
# the relay test starts its own Worker (port 8788, test secrets) and a fake of Cloudflare's API: needs wrangler
if [ -n "$WRANGLER" ] || command -v npx > /dev/null; then
  timeout 900 python3 test/relay.py > /tmp/igp-suites/relay.log 2>&1; code=$?
  if [ $code -ne 0 ]; then bad=$((bad + 1)); echo "FAIL relay"; grep '^FAIL' /tmp/igp-suites/relay.log | head -5; else echo "ok relay: $(grep -c '^PASS' /tmp/igp-suites/relay.log) passed"; fi
else echo "skipped relay (no wrangler)"; fi
if [ -z "$SKIP_SOLO" ]; then
  timeout 1800 python3 test/solo_same.py > /tmp/igp-suites/solo_same.log 2>&1; code=$?
  if [ $code -ne 0 ]; then bad=$((bad + 1)); echo "FAIL solo_same"; grep -A3 '^FAIL' /tmp/igp-suites/solo_same.log | head -8; else echo "ok solo_same: solo plays exactly as on main"; fi
fi
echo "$bad suite(s) failed"
exit $bad
