<?php
function source($url){
    if($url==='')return '';
    check(filter_var($url,FILTER_VALIDATE_URL)&&parse_url($url,PHP_URL_SCHEME)==='https'
        &&preg_match('/(^|\.)(1688|taobao|tmall)\.com$/iD',(string)parse_url($url,PHP_URL_HOST))
        &&!parse_url($url,PHP_URL_USER),'Dùng link HTTPS từ 1688, Taobao hoặc Tmall.');
    return $url;
}
function variants($p){
    return array_values(array_filter(array_map('trim',explode(',',$p['variants'])),'strlen'))?:[''];
}
function basket($lock=false){
    $tail=$lock&&!usingSqlite()?' FOR UPDATE':'';
    $s=sql("SELECT * FROM mz_settings WHERE id=1$tail")->fetch();
    $items=[];$sum=0;$custom=false;
    foreach($_SESSION['cart']??[] as $k=>[$id,$v,$q]){
        $p=sql("SELECT * FROM mz_products WHERE id=?$tail",[$id])->fetch();
        $valid=$p&&$p['active']&&in_array($v,variants($p),true);
        if($lock)check($valid,'Vui lòng bỏ sản phẩm không còn bán.');
        $amount=$valid?price($p,$s)*$q:0;
        $sum+=$amount;
        $items[$k]=[($valid?'':'Ngừng bán · ').$p['title'].' '.$v,$q,$amount];
        $custom=$custom||$p['source']!=='';
    }
    $total=$sum+$s['china']+$s['local_fee'];
    $deposit=min($total,max($custom?$s['minimum']:0,ceil($total*$s['deposit']/100)));
    return [$items,$total,$deposit,hash('sha256',serialize([$items,$s]))];
}
function hidden($key,$val){echo '<input type="hidden" name="'.$key.'" value="'.h($val).'">';}
function listing($p){
    global $settings;
    echo '<a class="card" href="/?p=detail&amp;id='.$p['id'].'">';
    if($p['photo'])echo '<img alt="" src="'.h($p['photo']).'">';
    echo '<h3>'.h($p['title']).'</h3>'.money(price($p,$settings)).'</a>';
}

function banners(){
    try{return sql('SELECT * FROM mz_banners ORDER BY id')->fetchAll(PDO::FETCH_UNIQUE);}
    catch(PDOException $e){
        // Upgraded disk databases create the optional table on first admin save.
        if(($e->errorInfo[1]??0)==1146||str_contains($e->getMessage(),'no such table: mz_banners'))return [];
        throw $e;
    }
}
