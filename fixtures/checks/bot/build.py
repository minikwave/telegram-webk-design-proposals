"""Compile the Web K permission dialog into a standalone sample."""
import argparse,base64,hashlib,re,subprocess,os
from pathlib import Path
cli=argparse.ArgumentParser()
cli.add_argument('checkout',type=Path);cli.add_argument('output',type=Path)
cli.add_argument('--fixture',type=Path,help='use a different local manager and host interface')
a=cli.parse_args()
w=a.checkout.resolve();here=(a.fixture or Path(__file__).parent).resolve();src=w/'src/components'
host=str(here/'host.ts')
bin_dir=w/'node_modules/.bin'
js=subprocess.check_output([str(bin_dir/('esbuild.cmd' if os.name=='nt' else 'esbuild')),str(here/'entry.ts'),'--bundle','--format=iife','--loader:.scss=empty','--minify','--legal-comments=none',
                            '--alias:@auditLang='+str(w/'src/lang.ts'),'--alias:@components='+str(src),'--alias:@lib/rootScope='+host,'--alias:@lib/langPack='+host,'--alias:@lib/accounts/bindManagersToAccount='+host],cwd=w,text=True, encoding='utf-8')
css=subprocess.check_output([str(bin_dir/('sass.cmd' if os.name=='nt' else 'sass')),'--no-source-map','--style=compressed',str(src/'authorityLens/authorityLens.scss')],text=True, encoding='utf-8')
a.output.mkdir(parents=True,exist_ok=True)
html=(here/'index.html').read_text(encoding='utf-8').replace('</style>','</style><style>'+css+'</style>').replace('</html>','<script>'+js.replace('</script','<\\/script')+'</script></html>')
script=re.search(r'<script>(.*?)</script>',html,re.S)[1]
digest=base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
policy=f"default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"
meta='<meta http-equiv="Content-Security-Policy" content="'+policy+'">'
html=html.replace('<meta charset="utf-8">','<meta charset="utf-8">'+meta,1)
(a.output/'index.html').write_text(html, encoding='utf-8')
