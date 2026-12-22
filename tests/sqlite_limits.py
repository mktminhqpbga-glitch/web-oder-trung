from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import subprocess,sys,os
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temp:
    d=Path(temp)/'htdocs'
    with ZipFile(root/'MooZ-InfinityFree.zip') as z:z.extractall(d)
    for flags,expected in [(['-n'],'Hosting chưa bật PDO SQLite'),(['-d','open_basedir='+str(d)],'Không có quyền ghi')]:
        text=subprocess.check_output([sys.argv[1],*flags,'-r',
            '$_SERVER["DOCUMENT_ROOT"]=getcwd(); define("MOOZ_ROOT",getcwd()); require "storage.php"; echo sqliteSupport();'],cwd=d,text=True)
        assert expected in text,text
        assert not list(Path(temp).rglob('*.sqlite'))
        print(expected,'-> blocked, no SQLite file created')
