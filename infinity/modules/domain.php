<?php
if(!defined('MOOZ_ROOT'))exit;
try{sql('SELECT k FROM mz_meta LIMIT 0');}
catch(PDOException $e){
    $db->exec('CREATE TABLE IF NOT EXISTS mz_meta(k VARCHAR(100) PRIMARY KEY,body MEDIUMTEXT NOT NULL)'.(usingSqlite()?'':' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'));
}
function metaRow($k,$lock=false){
    $body=sql('SELECT body FROM mz_meta WHERE k=?'.($lock&&!usingSqlite()?' FOR UPDATE':''),[$k])->fetchColumn();
    return $body===false?[]:json_decode($body,true,32,JSON_THROW_ON_ERROR);
}
function putMeta($k,$data){
    sql('REPLACE INTO mz_meta(k,body) VALUES(?,?)',[$k,json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)]);
}
function dueNow($plan,$total,$deposit){
    return match($plan){'later'=>0,'deposit'=>$deposit,'full'=>$total};
}
function depositFor($total,$s){
    return min($total,max($s['custom']?$s['minimum']:0,intdiv($total*$s['deposit']+99,100)));
}
function planAmounts($mode,$bill,$total,$due,$paid=0){
    return planText($mode,$bill).' · Đợt đầu '.moneyText($due).' · Còn lại theo kế hoạch '.moneyText($total-$due).' · Thực thu '.moneyText($paid);
}
function billView($b,$total){
    echo '<dl class="bill">';
    if(isset($b['qty']))echo '<dt>Tổng số lượng</dt><dd>'.(int)$b['qty'].'</dd>';
    foreach(['Tiền hàng · '.number_format($b['fen']/100,2,',','.').' CNY × '.number_format($b['rate'],0,',','.')=>$b['base'],
        'Phí dịch vụ '.$b['fee'].'%'=>$b['service'],'Phí shop riêng'=>$b['shop_fee']??0,'Điều chỉnh'=>$b['adjustment'],'Ship Trung → Việt'=>$b['china'],'Ship kho → khách'=>$b['local_fee'],
        'Tổng cộng'=>$total,'Cọc '.$b['deposit'].'% (áp dụng mức tối thiểu nếu có)'=>depositFor($total,$b)] as $label=>$value){
        if(in_array($label,['Điều chỉnh','Phí shop riêng'],true)&&!$value)continue;
        echo '<dt>'.h($label).'</dt><dd>'.money($value).'</dd>';
    }
    echo '</dl>';
}
function planText($mode,$b){
    return match($mode){'later'=>'Trả sau · Thu khi nhận hàng','deposit'=>'Đặt cọc '.$b['deposit'].'% · Thu phần còn lại khi nhận hàng','full'=>'Trả đủ 100% · Khi chốt đơn'};
}
function marketLabel($source){
    $host=strtolower(parse_url($source,PHP_URL_HOST)?:'');
    foreach(['1688'=>'1688','taobao'=>'Taobao','tmall'=>'Tmall'] as $domain=>$label)
        if(str_ends_with('.'.$host,'.'.$domain.'.com'))return $label;
    return 'Tại shop';
}
function priceNote($p){
    global $settings;
    $src=marketLabel($p['source']);
    $total=price($p,$settings);
    echo '<span class="price-note">'.h($src).' · '.number_format(sellingFen($p)/100,2,',','.').' CNY · Đã gồm phí '.$settings['fee'].'% · Cọc dự kiến '.money(depositFor($total,$settings+['custom'=>$p['source']!==''])).'</span>';
}
function maskPhone($p){return $p?'••••••'.substr($p,-4):'';}
function auditStamp(){global $user;return $user['login'].' · '.vietnamTime(gmdate('Y-m-d H:i:s'));}
function local_data_qr_svg(string $url,string $label): string {
    if($url===''||strlen($url)>1024)throw new InvalidArgumentException('Nội dung QR không hợp lệ.');
    $qr=new \MooZ\QrEncoder\QRCode();
    $qr->setErrorCorrectLevel(MOOZ_QR_ERROR_CORRECT_LEVEL_M);
    $qr->addData($url,MOOZ_QR_MODE_8BIT_BYTE);
    for($version=1;$version<=40;$version++){
        $dataBytes=0;
        foreach(\MooZ\QrEncoder\QRRSBlock::getRSBlocks($version,MOOZ_QR_ERROR_CORRECT_LEVEL_M) as $block)$dataBytes+=$block->getDataCount();
        // Byte-mode capacity comes from the full RS table (the legacy convenience table stops at v10).
        if(4+($version<10?8:16)+strlen($url)*8<=$dataBytes*8)break;
    }
    $qr->setTypeNumber($version);$qr->make();
    $size=$qr->getModuleCount();$extent=$size+8;$path='';
    for($row=0;$row<$size;$row++)for($col=0;$col<$size;$col++){
        if($qr->isDark($row,$col))$path.='M'.($col+4).','.($row+4).'h1v1h-1z';
    }
    $name=htmlspecialchars($label,ENT_QUOTES,'UTF-8');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '.$extent.' '.$extent.'" role="img" aria-label="'.$name.'" shape-rendering="crispEdges">'
        .'<rect width="'.$extent.'" height="'.$extent.'" fill="#fff"/>'
        .'<path d="'.$path.'" fill="#000"/></svg>';
}
