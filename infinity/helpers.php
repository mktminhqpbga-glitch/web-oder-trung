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
    global $settings,$admin;
    echo '<div class="product"><a class="card" href="/?p=detail&amp;id='.$p['id'].'">';
    if($p['photo'])echo '<img alt="" src="'.h($p['photo']).'">';
    else echo '<div class="placeholder">MooZ</div>';
    echo '<h3>'.h($p['title']).'</h3><b>'.money(price($p,$settings)).'</b></a>';
    if(!$admin){
        echo '<button type="button" hidden class="quick" aria-label="Chọn nhanh '.h($p['title']).'">+</button><dialog aria-label="Chọn nhanh"><div class="heading"><b>'.h($p['title']).'</b><button type="button" aria-label="Đóng">×</button></div>';
        if($p['photo'])echo '<img alt="" src="'.h($p['photo']).'">';
        echo '<b>'.money(price($p,$settings)).'</b>';
        buyForm($p);
        echo '</dialog>';
    }
    echo '</div>';
}

function banners(){
    try{return sql('SELECT * FROM mz_banners ORDER BY id')->fetchAll(PDO::FETCH_UNIQUE);}
    catch(PDOException $e){
        // Upgraded disk databases create the optional table on first admin save.
        if(($e->errorInfo[1]??0)==1146||str_contains($e->getMessage(),'no such table: mz_banners'))return [];
        throw $e;
    }
}

function queryText(string $key):string {
    $value=$_GET[$key]??'';
    return is_string($value)&&strlen($value)<=500?trim($value):'';
}
function buyForm($p){
    form('add');hidden('id',$p['id']);
    echo '<label>Phân loại<select name="variant">';
    foreach(variants($p) as $v)echo '<option value="'.h($v).'">'.h($v?:'Tiêu chuẩn').'</option>';
    echo '</select></label>';field('qty','Số lượng',1,'number');
    echo '<button>Thêm vào giỏ</button> <a href="/?p=cart">Xem giỏ hàng →</a></form>';
}

// JSON and SQLite use SQLite's ASCII-only lower(). Normalize Vietnamese for search.
function searchKey(string $value):string {
    static $fold=null;
    if($fold===null){
        $fold=[];
        foreach([
            'a'=>'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬàáảãạăằắẳẵặâầấẩẫậ',
            'e'=>'ÈÉẺẼẸÊỀẾỂỄỆèéẻẽẹêềếểễệ','i'=>'ÌÍỈĨỊìíỉĩị',
            'o'=>'ÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢòóỏõọôồốổỗộơờớởỡợ',
            'u'=>'ÙÚỦŨỤƯỪỨỬỮỰùúủũụưừứửữự','y'=>'ỲÝỶỸỴỳýỷỹỵ','d'=>'Đđ'
        ] as $base=>$letters){
            foreach(preg_split('//u',$letters,-1,PREG_SPLIT_NO_EMPTY) as $letter)$fold[$letter]=$base;
        }
    }
    return strtolower(strtr(preg_replace('/\p{M}/u','',$value)??$value,$fold));
}
if(usingSqlite())$db->sqliteCreateFunction('mz_fold','searchKey',1);
function textMatch(string $column):string {
    if(usingSqlite())return "instr(mz_fold($column),mz_fold(?))>0";
    return "REPLACE(LOWER($column),'đ','d') COLLATE utf8mb4_unicode_ci LIKE ? ESCAPE '!'";
}
function searchTerm(string $text):string {
    if(usingSqlite())return $text;
    return '%'.strtr(searchKey($text),['!'=>'!!','%'=>'!%','_'=>'!_']).'%';
}
function waitingCondition():string {
    $exact=usingSqlite()?'p.source':'BINARY p.source';
    return "NOT EXISTS (SELECT 1 FROM mz_products p WHERE p.active=1 AND $exact=mz_links.url)";
}
function linkGroup():string {
    return usingSqlite()?'url':'BINARY url';
}
function submitted(string $field,string $fallback=''):string {
    return is_string($_POST[$field]??null)?$_POST[$field]:$fallback;
}
