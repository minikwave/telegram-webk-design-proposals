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
        log_path=out/(engine+".log")
        with log_path.open("w",encoding="utf-8") as log:
            try:
                run=subprocess.run([sys.executable, str(review/"checks/review_cases.py"),
                        "--browser",engine,"--evidence",str(shots),"--results",str(result)],
                        cwd=review,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=240)
                exit_code=run.returncode
            except subprocess.TimeoutExpired:
                log.write("The browser check exceeded four minutes.\n")
                exit_code=124
            except OSError as error:
                log.write(f"Could not start the check: {error}\n")
                exit_code=1
        try:
            records=json.loads(result.read_text("utf-8")) if result.is_file() else []
        except (OSError,ValueError) as error:
            records=[]
            with log_path.open("a",encoding="utf-8") as log:log.write(f"Could not read the results: {error}\n")
        if not isinstance(records,list):records=[]
        cases={(row["language"],row["width"],row["theme"]) for row in records
               if isinstance(row,dict) and isinstance(row.get("language"),str)
               and isinstance(row.get("width"),int) and isinstance(row.get("theme"),str)}
        expected={("en",480,"light"),("ko",320,"dark"),("en",1280,"dark")}
        expected_names={f"{feature}-{lang}-{width}-{theme}.png" for lang,width,theme in expected
                        for feature in ("bot-rights","topics-return","follow-reopened")}
        captures=set()
        for shot in shots.glob("*.png"):
            raw=shot.read_bytes()
            if raw.startswith(b"\x89PNG\r\n\x1a\n") and raw.endswith(bytes.fromhex("49454e44ae426082")):
                captures.add(shot.name)
        passed=exit_code==0 and len(records)==3 and cases==expected and captures==expected_names
        steps=[line[5:] for line in log_path.read_text("utf-8",errors="replace").splitlines() if line.startswith("STEP ")]
        summary[engine]={"passed":passed,"last_step":"complete" if passed else (steps[-1] if steps else "runner startup"),
                         "configurations":len(records),"screenshots":len(captures),"exit_code":exit_code}
        print(engine,summary[engine],flush=True)
(out/"summary.json").write_text(json.dumps(summary,indent=2),"utf-8")
print("Results:",out,flush=True)
sys.exit(0 if all(v["passed"] for v in summary.values()) else 1)
