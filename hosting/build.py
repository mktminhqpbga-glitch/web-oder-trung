"""Package only public assets at the ZIP root. No environment or server files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re, base64, sys

here = Path(__file__).resolve().parent
public = here.parent / 'backend/public'
html = (public / 'index.html').read_text()
hero = re.search(r"hero:'data:image/webp;base64,([^']+)'",html)[1]
html = html.replace('data:image/webp;base64,' + hero, '/mooz-hero.webp')

def replace(old, new):
    global html
    if html.count(old) != 1:
        raise ValueError('Check storefront template: ' + old)
    html = html.replace(old, new)

replace('<body>', '<body>\n' + (here/'home.html').read_text() + '<div id="storefront" hidden>')
replace('<!-- 05 ·', '</div>\n<!-- 05 ·')
replace('    booted = true;', """    document.getElementById('public-home').remove();
    document.getElementById('storefront').hidden = false;
    booted = true;""")
replace("    app.innerHTML = section('Không thể kết nối cửa hàng','',voidState(error.message));",
        """    const notice = document.getElementById('availability');
    if (notice) notice.textContent = 'Chưa kết nối được cửa hàng. Tạm ngưng nhận đơn trực tuyến.';""")
replace("method, credentials:'same-origin', headers:", """method, credentials:'same-origin',
    ...(name === 'session' && {signal:AbortSignal.timeout(8000)}), headers:""")
dest = Path(sys.argv[1] if len(sys.argv)>1 else 'MooZ-htdocs.zip')
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.writestr('index.html',html)
    z.writestr('mooz-hero.webp',base64.b64decode(hero))
    for name in ('mooz.css','mooz.js'):
        z.write(public/name,name)
    print(dest, z.namelist())
