cd "$(dirname "$0")"; BL=/Applications/Blender.app/Contents/MacOS/Blender; cp pub.blend pub_bake.blend
$BL -b pub_bake.blend -P export_pub.py > out/pexp.log 2>&1; $BL -b pub_bake.blend -P bake_pub.py -- pub 512 768 2048 > out/pbake.log 2>&1; $BL -b pub_bake.blend -P probe_pub.py -- pub > out/pprobe.log 2>&1; grep -hE "GEO|BAKED|PROBE|Error|line [0-9]" out/pexp.log out/pbake.log out/pprobe.log | cut -c1-120
python3 partpub.py "$1" && python3 air.py "$1" pub
