#!/bin/sh
# The view: run inside a copy of boris-bikes. Three pictures per hour, joined by pack.py. Usage: pano.sh two|gold|dusk
t=$1
node tools/film.mjs look panol_$t "1905,30,-560>1880.52,30,-726.21@14" --time $t --size 3072x2304 > panol_$t.log 2>&1 || echo FAIL l $t
node tools/film.mjs look panoc_$t "1905,30,-560>2049.93,30,-644.96@14" --time $t --size 3072x2304 > panoc_$t.log 2>&1 || echo FAIL c $t
node tools/film.mjs look panor_$t "1905,30,-560>2038.07,30,-457.45@14" --time $t --size 3072x2304 > panor_$t.log 2>&1 || echo FAIL r $t
