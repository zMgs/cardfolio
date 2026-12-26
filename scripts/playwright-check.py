"""Run every existing Playwright suite with isolated browser networking."""
from pathlib import Path
import subprocess, os, sys
root=Path(__file__).resolve().parents[1]
tests=sorted(p for p in (root/'tests').glob('*.py') if p.name!='html_fixture.py')
failed=[]
env={k:v for k,v in os.environ.items() if k in ('PATH','HOME','LANG','LC_ALL','PLAYWRIGHT_BROWSERS_PATH','SYSTEMROOT','TMPDIR')}
env['PYTHONUNBUFFERED']='1'
bootstrap="""import runpy,sys
from playwright.sync_api import BrowserType
original=BrowserType.launch
def isolated(self,*args,**kw):
    kw['args']=[*kw.get('args',[]),'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost','--no-proxy-server','--disable-background-networking']
    return original(self,*args,**kw)
BrowserType.launch=isolated
sys.argv=sys.argv[1:]
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv[0]).parent))
runpy.run_path(sys.argv[0],run_name='__main__')
"""
for test in tests:
    args=[sys.executable,'-c',bootstrap,str(test)]
    if test.name=='browser-security.py': args.append(str(root/'tests/fixtures/myp-widget'))
    print('PLAYWRIGHT START: '+test.stem,flush=True)
    try:
        result=subprocess.run(args,cwd=root,env=env,timeout=150)
        ok=result.returncode==0
    except subprocess.TimeoutExpired:
        ok=False
        print('Suite timeout',flush=True)
    print('PLAYWRIGHT '+('PASS' if ok else 'FAIL')+': '+test.stem,flush=True)
    if not ok: failed.append(test.stem)
print(f'PLAYWRIGHT RESULT: {len(tests)-len(failed)}/{len(tests)} passed',flush=True)
if failed: print('FAILED SUITES: '+', '.join(failed),flush=True)
sys.exit(bool(failed))
