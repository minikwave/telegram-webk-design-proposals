"""Inline an integrated-file Vite build and its two local workers with a hash-based CSP."""
import argparse,base64,hashlib,json,re
from pathlib import Path
def render(site:Path,destination:Path,everyday:bool, sample=None):
    html=(site/'index.html').read_text(encoding='utf-8')
    script=re.search(r'<script type="module" crossorigin src="(\./assets/[^"]+\.js)"></script>',html)
    style=re.search(r'<link rel="stylesheet" crossorigin href="(\./assets/[^"]+\.css)">',html)
    if not script or not style:raise ValueError('Missing single JS or CSS entry')
    js_path=site/script[1]
    code=js_path.read_text(encoding='utf-8')
    names=set()
    def inline_worker(m):
        filename=m[1];names.add(filename)
        js=(js_path.parent/filename).read_text(encoding='utf-8')
        if re.search(r'\bimport\s*\(|import\.meta|^\s*(?:export|import)\s',js,re.M):raise ValueError('Worker requires external modules')
        return json.dumps('data:text/javascript;base64,'+base64.b64encode(js.encode()).decode())
    code=re.sub(r'new URL\(\s*/\* @vite-ignore \*/\s*new URL\("((?:sharedTerms|topicLens)\.worker-[\w-]+\.js)", import\.meta\.url\)\.href,\s*"" \+ import\.meta\.url\s*\)',inline_worker,code)
    if len(names)!=2:raise ValueError('Expected both workers')
    # Classic workers have no module imports. Embedded data URLs also work when
    # WebKit is already offline and cannot dereference a local Blob worker.
    code,count=re.subn(r'(new Worker\("data:text/javascript;base64,[A-Za-z0-9+/=]+"), \{ type: "module" \}\)',r'\1, { type: "classic" })',code)
    if count!=2:raise ValueError('Expected two self-contained worker constructors')
    if sample or everyday:
        if sample not in (None,'mixed500'):raise ValueError('Unknown default sample')
        needle='params.get("sample") || "default"'
        if code.count(needle)!=1:raise ValueError('Missing everyday fixture selector')
        code=code.replace(needle,'params.get("sample") || '+json.dumps(sample or 'everyday'))
    code=code.replace('</script','<\\/script')
    digest=base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
    policy=f"default-src 'none'; script-src 'sha256-{digest}'; worker-src data:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"
    html=html.replace(script[0],'').replace(style[0],'<style>'+(site/style[1]).read_text(encoding='utf-8')+'</style>')
    html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">',1)
    destination.write_bytes(html.replace('</body>','<script type="module">'+code+'</script></body>').encode())
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('output',type=Path);p.add_argument('--everyday',action='store_true');p.add_argument('--sample',choices=['mixed500']);a=p.parse_args();render(a.site,a.output,a.everyday,a.sample)
