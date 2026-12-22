"""Build a bootstrap ZIP and the versioned fixed-file PHP update feed."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, hashlib, base64

root=Path(__file__).resolve().parents[1]
src=root/'infinity'
payload=['app.php','updater.php','actions.php','helpers.php','json-store.php','schema.php','sqlite-schema.php','storage.php','views.php','verify.js','shop.css','hero.webp','version.txt']
bootstrap=['.htaccess','index.php','admin/index.php','admin/updates/index.php','admin/links/index.php','install/index.php']
with ZipFile(root/'MooZ-InfinityFree.zip','w',ZIP_DEFLATED) as z:
    for name in bootstrap+payload:
        z.write(src/name,name)
feed={'format':1,'version':(src/'version.txt').read_text().strip(),'files':{}}
for name in payload:
    data=(src/name).read_bytes()
    feed['files'][name]={'data':base64.b64encode(data).decode(),'sha256':hashlib.sha256(data).hexdigest()}
(root/'hosting/php-release.json').write_text(json.dumps(feed,indent=2)+'\n')
