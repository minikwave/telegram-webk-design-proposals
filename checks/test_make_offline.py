"""Check the offline packager with local synthetic build output only."""
# SPDX-License-Identifier: GPL-3.0-only
import base64
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "fixtures/checks/make_offline.py"
SPEC = importlib.util.spec_from_file_location("make_offline", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def build_fixture(site, unicode_file=None):
    """Make the single-entry, two-worker shape expected from the fixture build."""
    site.mkdir()
    (site / "assets").mkdir()
    label = lambda name: "검토 예시" if unicode_file in (name, "all") else "review sample"
    data = {
        "index.html": (
            '<!doctype html><html><head><meta charset="utf-8">'
            f'<title>{label("html")}</title>'
            '<script type="module" crossorigin src="./assets/main.js"></script>'
            '<link rel="stylesheet" crossorigin href="./assets/main.css">'
            '</head><body><main>Review</main></body></html>'
        ),
        "assets/main.js": "\n".join([
            f'const label = {json.dumps(label("script"), ensure_ascii=False)};',
            'const shared = new Worker(new URL(/* @vite-ignore */ new URL("sharedTerms.worker-fixture.js", import.meta.url).href, "" + import.meta.url), { type: "module" });',
            'const topics = new Worker(new URL(/* @vite-ignore */ new URL("topicLens.worker-fixture.js", import.meta.url).href, "" + import.meta.url), { type: "module" });',
        ]),
        "assets/main.css": '.label::before{content:' + json.dumps(label("style"), ensure_ascii=False) + ';}',
        "assets/sharedTerms.worker-fixture.js": 'self.postMessage(' + json.dumps(label("worker"), ensure_ascii=False) + ');',
        "assets/topicLens.worker-fixture.js": 'self.postMessage("topic sample");',
    }
    for name, text in data.items():
        (site / name).write_bytes(text.encode("utf-8"))
    return data


class OfflinePackagerTests(unittest.TestCase):
    def test_inlines_utf8_text_and_both_worker_payloads(self):
        with tempfile.TemporaryDirectory(prefix="webk-packager-") as tmp:
            root = Path(tmp)
            expected = build_fixture(root / "site", "all")
            output = root / "review.html"
            MODULE.render(root / "site", output, False)
            html = output.read_bytes().decode("utf-8")
            self.assertIn("<title>검토 예시</title>", html)
            self.assertIn(expected["assets/main.css"], html)
            self.assertIn('const label = "검토 예시";', html)
            workers = re.findall(r'data:text/javascript;base64,([A-Za-z0-9+/=]+)', html)
            self.assertEqual(len(workers), 2)
            self.assertEqual(
                [base64.b64decode(worker).decode("utf-8") for worker in workers],
                [expected["assets/sharedTerms.worker-fixture.js"], expected["assets/topicLens.worker-fixture.js"]],
            )
            self.assertEqual(html.count('{ type: "classic" }'), 2)

    def test_cli_reads_each_utf8_asset_with_utf8_mode_disabled(self):
        env = {
            **os.environ,
            "LC_ALL": "C",
            "LC_CTYPE": "C",
            "LANG": "C",
            "PYTHONUTF8": "0",
            "PYTHONCOERCECLOCALE": "0",
        }
        encoding = subprocess.check_output(
            [sys.executable, "-c", "import locale; print(locale.getpreferredencoding(False))"], env=env,
        ).decode("ascii").strip().lower().replace("-", "")
        if encoding == "utf8":
            self.skipTest("This host cannot provide a non-UTF-8 default text encoding")
        for asset in ("html", "script", "worker", "style"):
            with self.subTest(asset=asset), tempfile.TemporaryDirectory(prefix="webk-locale-") as tmp:
                root = Path(tmp)
                build_fixture(root / "site", asset)
                expected = root / "expected.html"
                output = root / "actual.html"
                MODULE.render(root / "site", expected, False)
                result = subprocess.run(
                    [sys.executable, str(SCRIPT), str(root / "site"), str(output)],
                    env=env, capture_output=True, timeout=10,
                )
                self.assertEqual(result.returncode, 0, result.stderr.decode("utf-8", errors="replace"))
                self.assertEqual(output.read_bytes(), expected.read_bytes())

    def test_still_requires_both_workers(self):
        with tempfile.TemporaryDirectory(prefix="webk-workers-") as tmp:
            root = Path(tmp)
            build_fixture(root / "site")
            script = root / "site/assets/main.js"
            script.write_bytes(script.read_bytes().split(b"const topics =")[0])
            output = root / "review.html"
            with self.assertRaisesRegex(ValueError, "Expected both workers"):
                MODULE.render(root / "site", output, False)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
