"""Build a bootstrap ZIP and the versioned fixed-file PHP update feed."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, hashlib, base64

root=Path(__file__).resolve().parents[1]
src=root/'infinity'
payload=['app.php','updater.php','actions.php','helpers.php','json-store.php','schema.php','sqlite-schema.php','storage.php','views.php','verify.js','shop.css','hero.webp','version.txt']
bootstrap=['.htaccess','index.php','admin/index.php','admin/updates/index.php','admin/links/index.php','install/index.php']
# Preserve the fixed updater file list. Inline the audited modules at build time.
def payload_bytes(name):
    if name == 'shop.css':
        return (src/name).read_bytes().replace(b'__MOOZ_COVER__',base64.b64encode((src/'hero.webp').read_bytes()))
    if name != 'helpers.php':
        return (src/name).read_bytes()
    modules=src/'modules'
    def body(path):
        return path.read_text().removeprefix('<?php').strip()
    code=[body(src/name)]+[body(modules/file) for file in ['domain.php','catalog.php','warehouse.php','safety.php','reconcile.php','forms.php','operations.php','editor.php','supplier.php','ai.php','admin-tools.php']]
    rows=[[v.strip() for v in line.split('|')[1:4]] for line in (root/'docs/mooz-test-compare.md').read_text().splitlines() if line.startswith('| P')]
    refs=(root/'docs/evidence/mooz-173.txt').read_text().splitlines()[1:]
    assert len(rows)==len(refs)==20
    for row,ref in zip(rows,refs):
        topic,path=ref.split(' | ')
        assert row[0]==topic
        row.append('https://github.com/mktminhqpbga-glitch/mooz-test/blob/0ce8aaa834116960b36262a34bf487dfbd2f4eac/'+path.split()[0])
    code[-1]=code[-1].replace('__MOOZ_INVENTORY__',json.dumps(rows,ensure_ascii=False))
    qr=body(modules/'qrcode.php').removeprefix('namespace MooZ\\QrEncoder;')
    return ("<?php namespace {\n"+'\n'.join(code)+"\n}\nnamespace MooZ\\QrEncoder {\n/*"+
            (modules/'LICENSE').read_text()+"*/\n"+qr+"\n}\n").encode()

with ZipFile(root/'MooZ-InfinityFree.zip','w',ZIP_DEFLATED) as z:
    for name in bootstrap+payload:
        z.writestr(name,payload_bytes(name))
feed={'format':1,'version':(src/'version.txt').read_text().strip(),'files':{}}
for name in payload:
    data=payload_bytes(name)
    feed['files'][name]={'data':base64.b64encode(data).decode(),'sha256':hashlib.sha256(data).hexdigest()}
(root/'hosting/php-release.json').write_text(json.dumps(feed,indent=2)+'\n')
