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
    code=[body(src/name)]+[body(modules/file) for file in ['domain.php','forms.php','operations.php','editor.php']]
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
