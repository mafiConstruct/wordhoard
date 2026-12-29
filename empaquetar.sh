#!/bin/sh
# Build the itch zip. itch serves a new build's index.html with a ?v= token and
# does not add that token to relative asset URLs, so a two-file build breaks
# (verbo.js 404s). Publish one self-contained index.html instead.
set -e
out=${1:-/downloads/wordhoard.zip}
tmp=$(mktemp -d)
python3 - "$tmp" <<'PY'
import sys
tmp = sys.argv[1]
html = open('index.html').read()
js = open('verbo.js').read()
tag = '<script src="verbo.js"></script>'
assert tag in html, 'index.html no longer loads verbo.js with that tag'
open(tmp + '/index.html', 'w').write(html.replace(tag, '<script>\n' + js + '\n</script>', 1))
PY
(cd "$tmp" && zip -q -X "$out" index.html)
rm -rf "$tmp"
unzip -l "$out" | tail -3
sha256sum "$out"
