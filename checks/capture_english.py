"""Capture three final English Web K demos with an installed Firefox or Edge.

python capture_english.py --browser firefox --binary /path/to/firefox --out evidence
"""
import argparse
import hashlib
import json
from pathlib import Path
from secrets import token_urlsafe
import struct
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
IDS = ("topics", "follow", "bot")
PNG_HEADER = bytes.fromhex("89504e470d0a1a0a")
PNG_END = bytes.fromhex("49454e44ae426082")

def capture(engine, binary, out, timeout):
    out.mkdir(parents=True, exist_ok=False)
    html = {"screen": (HERE/"capture_english.html").read_bytes()}
    for name in IDS:
        html[f"demo/{name}.html"] = (HERE.parent/"demo"/(name+".html")).read_bytes()
    key = "/"+token_urlsafe(18)+"/"
    received = threading.Event()
    report = {}
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args): pass
        def send(self, body, mime):
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        def do_GET(self):
            path = urlsplit(self.path).path
            if not path.startswith(key):return self.send_error(404)
            name = path[len(key):]
            if name == "hold":
                received.wait(timeout)
                return self.send(b"", "application/octet-stream")
            if name in html:return self.send(html[name], "text/html; charset=utf-8")
            self.send_error(404)
        def do_POST(self):
            if self.path != key+"result":return self.send_error(404)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0<size<16384:return self.send_error(400)
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):return self.send_error(400)
            report.update(data)
            self.send(b"ok", "text/plain")
            received.set()
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    sheet = out/"english-sheet.png"
    try:
        with tempfile.TemporaryDirectory(prefix="webk-profile-",dir=out,ignore_cleanup_errors=True) as profile:
            url = f"http://127.0.0.1:{server.server_port}{key}screen"
            if engine == "firefox":
                args = ["-headless","-no-remote","-profile",profile,"--window-size","500,2622","--screenshot",str(sheet),url]
            else:
                args = ["--headless","--no-first-run","--disable-background-networking","--user-data-dir="+profile,
                        "--window-size=500,2622","--screenshot="+str(sheet),url]
            with (out/"launch.log").open("wb") as log:
                process = subprocess.Popen([str(binary),*args],stdout=log,stderr=log)
                deadline=time.monotonic()+timeout
                try:
                    while time.monotonic()<deadline:
                        if received.is_set() and sheet.is_file() and sheet.read_bytes().endswith(PNG_END):break
                        if engine=="firefox" and process.poll() is not None and not received.is_set():
                            raise RuntimeError(f"Firefox exited before a receipt (code {process.returncode})")
                        time.sleep(.25)
                    else:raise TimeoutError(f"Capture timeout. Receipt={received.is_set()}, screenshot={sheet.is_file()}")
                finally:
                    if process.poll() is None:
                        try:process.wait(timeout=8)
                        except subprocess.TimeoutExpired:process.terminate();process.wait(timeout=10)
        # Publish the receipt only after the feature data and native pixels agree.
        expected_agent = "Firefox/" if engine == "firefox" else "Edg/"
        if report.get("passed") is not True:
            raise RuntimeError("Feature check failed at "+str(report.get("step","unknown"))+": "+str(report.get("error","unknown")))
        if set(report.get("features", {})) != set(IDS) or expected_agent not in report.get("ua", ""):
            raise RuntimeError("Incomplete feature data or unexpected browser")
        if not 300 <= report["viewport"][0] <= 520:
            raise RuntimeError("Unexpected narrow viewport")
        if report["features"]["topics"]["pdf_sha256"] != hashlib.sha256((HERE/"weekend-route-map.pdf").read_bytes()).hexdigest():
            raise RuntimeError("Rendered PDF does not match the reference file")
        png = sheet.read_bytes()
        if not png.startswith(PNG_HEADER) or not png.endswith(PNG_END):
            raise RuntimeError("Incomplete browser PNG")
        for name in IDS:
            report["features"][name]["fixture_sha256"] = hashlib.sha256(html[f"demo/{name}.html"]).hexdigest()
        report["sheet_sha256"] = hashlib.sha256(png).hexdigest()
        report["sheet_pixels"] = struct.unpack(">II", png[16:24])
        report["harness_sha256"] = hashlib.sha256(html["screen"]).hexdigest()
        pending = out/"interaction.json.tmp"
        pending.write_text(json.dumps(report, indent=2, ensure_ascii=False)+"\n", "utf-8")
        pending.replace(out/"interaction.json")
    except (OSError, RuntimeError, TimeoutError, KeyError, ValueError) as exc:
        failure = {"passed": False, "browser": engine, "stage": "capture" if report else "browser startup or first page",
                   "receipt_received": bool(report), "screenshot_created": sheet.is_file(), "error_type": type(exc).__name__}
        if isinstance(exc, RuntimeError):
            failure["details"] = str(exc)
        (out/"failure.json").write_text(json.dumps(failure, indent=2)+"\n", "utf-8")
        raise
    finally:
        received.set()
        server.shutdown()
        server.server_close()
    print("Verified",engine,report["platform"],report["viewport"],"and the three English product states.",flush=True)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser",choices=["firefox","msedge"],required=True)
    parser.add_argument("--binary",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True,help="New directory to create")
    parser.add_argument("--timeout",type=int,default=210)
    args=parser.parse_args()
    capture(args.browser,args.binary.resolve(),args.out.resolve(),args.timeout)
