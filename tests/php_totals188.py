"""Compare pure functions in the local ZIP with a trusted mooz-test checkout."""
import re
import subprocess
import sys
import zipfile
from pathlib import Path

with zipfile.ZipFile('MooZ-InfinityFree.zip') as package:
    code = '\n'.join(package.read(n).decode() for n in package.namelist() if n.endswith('.php'))
functions = []
for name in ('price', 'depositFor', 'dueNow'):
    matches = re.findall(r'function '+name+r'\([^)]*\)\s*\{(?:[^{}]|\{[^{}]*\})*\}', code)
    assert len(matches) == 1, name
    functions.append(matches[0])
reference = Path(sys.argv[1]).resolve() / 'app/quotes.php'
cases = r"""
require $argv[1];
$count=0;
foreach([1,2,3,10,99,100,101,125,150,999,2999,34567] as $fen)
foreach([1,2,3,17] as $qty)
foreach([[0,0],[12000,8000],[0,8000]] as [$china,$local]){
    $terms=['rate'=>3500,'fee'=>5,'deposit'=>50,'china'=>$china,'local'=>$local,'custom'=>false];
    $item=['fen'=>$fen];
    $expected=qTotals([compact('item','qty')],$terms);
    $total=price($item,$terms)*$qty+$china+$local;
    $deposit=depositFor($total,$terms);
    if($total!==$expected['total'] || $deposit!==$expected['deposit']
        || dueNow('deposit',$total,$deposit)!==$deposit
        || dueNow('later',$total,$deposit)!==0 || dueNow('full',$total,$deposit)!==$total)
        throw new Exception("Mismatch $fen $qty $china $local");
    $count++;
}
echo "PASS $count ZIP price/deposit cases vs mooz-test qTotals, deposit/later/full due\n";
"""
subprocess.run(['php8.4', '-r', '\n'.join(functions)+cases, str(reference)], check=True)
