"""Resolve the reference side of each review row against a pinned Git tree."""
from pathlib import Path
from subprocess import check_output
import sys
repo=Path(sys.argv[1])
rev='0ce8aaa834116960b36262a34bf487dfbd2f4eac'
refs=[
'app/quotes.php:qAction','app/quotes.php:qTotals','app/quotes.php:qUrl',
'app/quotes.php:qMatch','app/quotes.php:qSave','app/quote-ui.php:qFormFields',
'app/quote-ui.php:qCard','app/quote-profile.php:qpChange','app/home-layout.php:home_layout_sorted',
'app/order-workflow.php:workflow_history','admin/batch-print.php','app/postpurchase.php:postpurchase_exchange_request',
'app/backup-automation.php:backup_schedule_config','app/github_updater.php:zungza_updater_root',
'admin/login-2fa.php','app/analytics.php:analytics_daily_range','app/shipping-reconciliation.php:reconciliation_carrier',
'app/product_importer.php:import_product_from_url','app/telegram.php:telegram_events','assets/storefront/mobile-shell.css']
rows=[s.split('|')[1].strip() for s in Path('docs/mooz-test-compare.md').read_text().splitlines() if s.startswith('| P')]
assert len(rows)==len(refs)
print('Reference code locations only, not behavioral tests. mooz-test @',rev)
for row,ref in zip(rows,refs):
    path,_,symbol=ref.partition(':')
    src=check_output(['git','-C',str(repo),'show',rev+':'+path]).decode().splitlines()
    line=next(i for i,s in enumerate(src,1) if not symbol or 'function '+symbol+'(' in s)
    print(row,'|',path+'#L'+str(line),symbol or "(file)")
