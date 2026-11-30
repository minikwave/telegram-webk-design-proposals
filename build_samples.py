"""Compile the three offline review pages from an installed, patched Web K checkout."""
import argparse
import os
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('checkout', type=Path)
args = parser.parse_args()
checkout = args.checkout.resolve()
fixtures = root / 'fixtures'
out = root / 'demo'
out.mkdir(exist_ok=True)
env = {**os.environ, 'PYTHONUTF8':'1'}
def run(*argv):
    subprocess.run([str(a) for a in argv], check=True, env=env)

with tempfile.TemporaryDirectory() as tmp:
    target = Path(tmp)
    run('node', fixtures/'examples/fixture/build.mjs', checkout, target/'topics', 'integrated-file')
    run(sys.executable, fixtures/'checks/make_offline.py', target/'topics', out/'topics.html')
    run(sys.executable, fixtures/'checks/follow/build.py', checkout, target/'follow')
    run(sys.executable, fixtures/'checks/bot/build.py', checkout, target/'bot', '--fixture', fixtures/'checks/business-review')
    for name in ('follow', 'bot'):
        (out/(name+'.html')).write_bytes((target/name/'index.html').read_bytes())
css = (fixtures/'palette.css').read_text(encoding='utf-8')
for name in ('bot','topics','follow'):
    dest = out/(name+'.html')
    html = dest.read_text(encoding='utf-8')
    assert html.count('</head>') == 1
    dest.write_bytes(html.replace('</head>', '<style>'+css+'</style></head>').encode('utf-8'))
