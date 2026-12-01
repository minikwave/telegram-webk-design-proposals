"""Run the local Web K demos with Firefox and Edge and save screenshots beside WebK."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime

review = Path(__file__).resolve().parents[1]
bundle = review.parent
candidates = [bundle / "Windows-Browser-QA/runtime", bundle.parent / "work", bundle.parent]
runtime = next((p for p in candidates if (p / "qa-python/playwright/driver/node.exe").is_file()
                and (p / "qa-browsers/firefox-1572/firefox/firefox.exe").is_file()), None)
if runtime is None:
    raise SystemExit("Extract ZIP 1 completely, then start the check again.")
if sys.version_info[:2] != (3, 13) or sys.maxsize <= 2**32:
    raise SystemExit("This offline Windows runner uses 64-bit Python 3.13.")
out = bundle / "Browser-Results" / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
out.mkdir(parents=True)
env = {**os.environ, "PLAYWRIGHT_BROWSERS_PATH": str(runtime/"qa-browsers"),
       "PYTHONPATH": str(runtime/"qa-python"), "PYTHONUTF8":"1", "PYTHONDONTWRITEBYTECODE":"1"}
summary = {}
print("Offline Web K checks. No login required. Output:",out,flush=True)
with tempfile.TemporaryDirectory(prefix="profiles-",dir=out,ignore_cleanup_errors=True) as temp:
    env.update(TEMP=temp, TMP=temp)
    for engine in ("firefox","msedge"):
        print("Checking",engine,flush=True)
        shots = out/engine
        result = out/(engine+"-results.json")
        with (out/(engine+".log")).open("w",encoding="utf-8") as log:
            try:
                run=subprocess.run([sys.executable, str(review/"checks/review_cases.py"),
                        "--browser",engine,"--evidence",str(shots),"--results",str(result)],
                        cwd=review,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=240)
                exit_code=run.returncode
            except subprocess.TimeoutExpired:
                log.write("The browser check exceeded four minutes.\n")
                exit_code=124
        records=json.loads(result.read_text("utf-8")) if result.is_file() else []
        count=len(list(shots.glob("*.png")))
        summary[engine]={"passed":exit_code==0 and len(records)==3 and count==9,
                         "configurations":len(records),"screenshots":count,"exit_code":exit_code}
        print(engine,summary[engine],flush=True)
(out/"summary.json").write_text(json.dumps(summary,indent=2),"utf-8")
print("Results:",out,flush=True)
sys.exit(0 if all(v["passed"] for v in summary.values()) else 1)
