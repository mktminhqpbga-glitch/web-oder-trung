"""Read-only production reachability audit. No cookies, credentials or write requests supplied."""
import datetime, subprocess, sys
from playwright.sync_api import sync_playwright, Error
paths = {
    'D2':['?p=orders','?p=quotes&q=BG-16','?p=shop&sort=asc','admin/links/','admin/?p=links&pending=1','admin/?p=inventory#operations','admin/?p=settings','admin/?p=content','admin/?p=logo','admin/?p=ai'],
    'Account and BG':['?p=account','?q=K%E1%BA%B9p+c%C3%A1p','admin/?p=inventory#bg-status','admin/?p=photo&request=16'],
    '1': ['', '?p=shop', '?q=tai+nghe','?group=1688','?p=detail&id=1'],
    '2': ['?p=quotes','?p=links','?p=links&q=BG-16'],
    '3': ['?p=cart'],
    '4 deposit/later/full': ['?p=cart'],
    '5': ['?p=orders','?p=chat'],
    '6': ['admin/','admin/?p=products','admin/?p=links','admin/?p=orders','admin/?p=inventory','admin/updates/','admin/?p=inventory&history=BG-16','admin/?p=chat'],
    '1688 manual': ['?group=1688','admin/?p=products'],
    '7': ['admin/?p=banners','admin/?p=links&q=BG-16','?p=links&q=BG-01','?p=links&q=BG-16']
}
base='http://mooz.gt.tc/' if '--http' in sys.argv else 'https://mooz.gt.tc/'
print(base)
print(datetime.datetime.now(datetime.timezone.utc).isoformat(),flush=True)
print('Flow | Path | curl | Chromium 1366 | Chromium 390')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    pages=[browser.new_page(viewport={'width':w,'height':844},is_mobile=w==390,has_touch=w==390) for w in (1366,390)]
    for flow,urls in paths.items():
        for path in urls:
            url=base+path
            result=subprocess.run(['curl','-sS','--max-time','10','-o','/dev/null','-w','CONNECT %{http_connect} HTTP %{http_code}',url],capture_output=True,text=True)
            row=[flow,'/'+path,result.stdout or result.stderr[:90]]
            for page in pages:
                try:
                    response=page.goto(url,wait_until='domcontentloaded',timeout=12000)
                    row.append(str(response.status)+' '+page.locator('[data-version]').first.get_attribute('data-version',timeout=2000) if page.locator('[data-version]').count() else str(response.status))
                except Error as exc:row.append(str(exc).splitlines()[0].split(' at http')[0])
            print(' | '.join(row),flush=True)
    browser.close()
