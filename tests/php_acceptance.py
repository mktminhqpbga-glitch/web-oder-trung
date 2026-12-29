"""Run local PHP UI acceptance from repo root. Live access stays in php_live_routes.py."""
import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path


def verify(archive):
    release=json.loads(Path('hosting/php-release.json').read_text())
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert z.read('version.txt').decode().strip()==release['version']
        assert not {'config.php','mz-ai-key.php'} & set(z.namelist())
        for path,entry in release['files'].items():
            data=z.read(path)
            assert data==base64.b64decode(entry['data']),path
            assert hashlib.sha256(data).hexdigest()==entry['sha256'],path
        for name in z.namelist():
            if name.endswith('.php'):
                subprocess.run(['php8.4','-l'],input=z.read(name),check=True,stdout=subprocess.DEVNULL)
    subprocess.run(['node','--check','infinity/verify.js'],check=True)
    print(release['version'],len(release['files']),'files',hashlib.sha256(archive.read_bytes()).hexdigest(),flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('reference',type=Path,help='local mooz-test checkout')
    parser.add_argument('output',type=Path)
    parser.add_argument('--jobs',type=int,default=2)
    parser.add_argument('--only',nargs='+')
    args=parser.parse_args()
    archive=Path('MooZ-InfinityFree.zip')
    verify(archive)
    dest=args.output.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    ref=args.reference.resolve()
    assert (ref/'workflow/assets').is_dir()
    for ver,rev in [('140','bb13b19'),('174','021e237')]:
        (dest/(ver+'.zip')).write_bytes(subprocess.check_output(['git','show',rev+':'+archive.name]))
    py=sys.executable
    cases={
        'php_q2':[py,'tests/php_q2.py',archive],
        'missing_conflict_bg':[py,'tests/php_distinct189.py',archive,dest/'missing_conflict_bg','--restore-bg','--conflict','--missing-conflict'],
        'php_supplier':['php8.4','tests/php_supplier.php'],
        'php_palette1812':[py,'tests/php_palette1812.py',archive],
        'php_totals188':[py,'tests/php_totals188.py',ref],
        'php_reference186':[py,'tests/php_reference186.py',ref],
        'compare_mooz':[py,'tests/compare_mooz.py',ref],
        'sqlite':[py,'tests/sqlite_limits.py','php8.4'],
        'php_migrate175':[py,'tests/php_migrate175.py',dest/'174.zip',archive],
    }
    for mode in ('json','upgrade'):
        cases['infinity'+mode]=[py,'tests/infinity.py',mode,'php8.4',dest/'140.zip']
    for key,flags in [('legacy',['--from-1816','--auto','--legacy-links']),
                      ('upgrade1818',['--from-1818','--auto']),('order_photo',['--from-1816','--repair-order']),
                      ('auto',['--auto']),('closing',['--from-1812','--closing'])]:
        name='php_distinct_'+key
        cases[name]=[py,'tests/php_distinct189.py',archive,dest/name,*flags]
    for name,flags in [('restore_bg',['--restore-bg']),('ambiguous_bg',['--restore-bg','--conflict']),('mixed_bg',['--from-1816','--mixed'])]:
        cases[name]=[py,'tests/php_distinct189.py',archive,dest/name,*flags]
    for suffix in ('journeys bg1815 visual flow185 clip189 host188 ui184 pilot186 persistence1810 '
                   'workflow1811 release181 release180 upgrade185 commerce1810 distinct189 '
                   'banner187 release183 header touch release170 release171 release172 '
                   'release173 release174 release176 cards175 sections175 logo182 boundaries186').split():
        name='php_'+suffix
        cases[name]=[py,'tests/'+name+'.py',archive,dest/name,ref]

    cases['php_bg_ui']=[py,'tests/php_journeys.py',archive,dest/'php_bg_ui',ref,'--bg']
    def run(name):
        out=dest/name
        out.mkdir(exist_ok=True)
        with (out/'log').open('w') as log:
            return subprocess.run(cases[name],env=dict(os.environ,MOOZ_SHOTS=str(out)),
                                  stdout=log,stderr=subprocess.STDOUT).returncode

    failed=[]
    with ThreadPoolExecutor(args.jobs) as pool,(dest/'summary').open('w') as log:
        jobs={pool.submit(run,name):name for name in (args.only or cases)}
        for job in as_completed(jobs):
            name=jobs[job]
            status=job.result()
            print(name,status,file=log,flush=True)
            print(name,status,flush=True)
            if status:failed.append(name)
    print(len(jobs)-len(failed),'passed',len(failed),'failed',failed)
    return int(bool(failed))


if __name__=='__main__':
    sys.exit(main())
