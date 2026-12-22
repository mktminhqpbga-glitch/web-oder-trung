from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path(__file__).resolve().parents[1]
with ZipFile(root/'MooZ-InfinityFree.zip','w',ZIP_DEFLATED) as z:
    for name in ['.htaccess','index.php','actions.php','helpers.php','verify.js','storage.php','json-store.php','sqlite-schema.php','schema.php','views.php','shop.css','hero.webp','admin/index.php','admin/updates/index.php','install/index.php']:
        z.write(root/'infinity'/name,name)
