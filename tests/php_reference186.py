"""Detect new mooz-test screens that need a decision in the PHP UI matrix."""
from pathlib import Path
import re
import sys

ref = Path(sys.argv[1])
matrix = Path('docs/mooz-ui-186.md').read_text()
documented = set(re.findall(r'[a-z0-9-]+(?:[.]sample)?', matrix))
admin = (ref/'admin/index.php').read_text()
nav = admin.split('$nav=[', 1)[1].split('];', 1)[0]
views = set(re.findall(r"'([a-z-]+)'\s*=>", nav))
views.update(re.findall(r"\$view\s*===\s*'([a-z-]+)'", admin))
assert {'dashboard', 'products', 'orders', 'theme', 'roles'} <= views
for segment, folder in [('Khách', ref), ('Admin', ref/'admin'), ('Khối Admin', ref/'admin/views')]:
    names = {file.stem for file in folder.glob('*.php')}
    assert names
    missing = sorted(name for name in names if name not in documented)
    assert not missing, (segment, missing)
    print('PASS', segment, len(names), 'PHP entries referenced')
missing = sorted(name for name in views if name not in documented)
assert not missing, missing
print('PASS', len(views), 'Admin view keys referenced')
for name in ('search', 'requests', 'cart', 'orders', 'order', 'catalog', 'profile'):
    assert name in documented
print('PASS quote pilot screen names referenced (document coverage only)')
