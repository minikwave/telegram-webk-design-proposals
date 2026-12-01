"""Embed the shipped Web K samples in an offline browser check."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json

here = Path(__file__).resolve().parent
samples = {}
for name in ("topics", "follow", "bot"):
    data = (here.parent / "demo" / f"{name}.html").read_bytes()
    samples[name] = {"html": b64encode(data).decode("ascii"), "sha256": sha256(data).hexdigest()}
pdf = (here / "weekend-route-map.pdf").read_bytes()
template = (here / "offline_check.template.html").read_text(encoding="utf-8")
assert template.count("@@SAMPLES@@") == template.count("@@PDF@@") == 1
(here / "CHECK_BROWSERS.html").write_text(
    template.replace("@@SAMPLES@@", json.dumps(samples)).replace("@@PDF@@", b64encode(pdf).decode("ascii")),
    encoding="utf-8", newline="\n"
)
