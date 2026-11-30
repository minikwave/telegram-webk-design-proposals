"""Build an offline interactive demo from the patched checkout. Uses the checkout's installed build tools."""
from pathlib import Path
import argparse,base64,hashlib,subprocess,os
p=argparse.ArgumentParser();p.add_argument('checkout',type=Path);p.add_argument('output',type=Path)
p.add_argument('--accounts', action='store_true', help='build the isolated two-account test host')
args=p.parse_args();w=args.checkout.resolve();out=args.output.resolve();here=Path(__file__).resolve().parent
out.mkdir(parents=True,exist_ok=True)
host=here.parent/'account' if args.accounts else here
c=w/'src/components';src=c/'chat/sourcebound'
bin_dir=w/'node_modules/.bin'
cmd=[str(bin_dir/('esbuild.cmd' if os.name=='nt' else 'esbuild')),str(here/'entry.ts'),'--bundle','--format=iife','--loader:.scss=empty','--legal-comments=none','--minify',
    '--alias:@config/modes='+str(here/'modes.ts'),'--alias:@lib/followUpLogout='+str(w/'src/lib/followUpLogout.ts'),'--alias:@feature='+str(src),'--alias:@lib/rootScope='+str(host/'host.ts'),'--alias:@lib/apiManagerProxy='+str(host/'mirror.ts'),
    '--alias:@lib/solidjs/hotReloadGuardProvider='+str(host/'host.ts'),'--alias:@components='+str(c)]
js=subprocess.check_output(cmd,cwd=w,text=True, encoding='utf-8')
css=subprocess.check_output([str(bin_dir/('sass.cmd' if os.name=='nt' else 'sass')),'--no-source-map','--style=compressed',str(src/'sourcebound.scss')],text=True, encoding='utf-8')
html=(here/'index.html').read_text(encoding='utf-8').replace('</head>','<style>'+css+'</style></head>').replace('</body>','<script>'+js.replace('</script','<\\/script')+'</script></body>')
digest=base64.b64encode(hashlib.sha256(js.replace('</script','<\\/script').encode()).digest()).decode()
policy="default-src 'none'; script-src 'sha256-"+digest+"'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"
html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">',1)
if args.accounts:
    html=html.replace('</header>','</header>'+(host/'controls.html').read_text(),1)
    html=html.replace('</head>','<style>'+(host/'controls.css').read_text()+'</style></head>',1)
(out/'index.html').write_text(html, encoding='utf-8')
