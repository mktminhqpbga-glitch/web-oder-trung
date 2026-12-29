<?php
function source($url){
    if($url==='')return '';
    check(filter_var($url,FILTER_VALIDATE_URL)&&parse_url($url,PHP_URL_SCHEME)==='https'
        &&preg_match('/(^|\.)(1688|taobao|tmall)\.com$/iD',(string)parse_url($url,PHP_URL_HOST))
        &&!parse_url($url,PHP_URL_USER),'Dùng link HTTPS từ 1688, Taobao hoặc Tmall.');
    if(preg_match('~^https://detail\.1688\.com/offer/([0-9]+)\.html(?:[?#].*)?$~iD',$url,$m))return 'https://detail.1688.com/offer/'.$m[1].'.html';
    return $url;
}
function sourceCandidate($url){
    try{return source($url)!=='';}catch(DomainException $e){return false;}
}
function variants($p){
    return array_values(array_filter(array_map('trim',explode(',',$p['variants'])),'strlen'))?:[''];
}
function skuValue($variant){
    return shopText($variant)===$variant?$variant:'sku-'.hash('sha256',$variant);
}
// Same projection for public cards, BG photos, and the database row at checkout.
function offerVersion($p,$lock=false){
    $row=array_intersect_key($p,array_flip(['id','title','source','fen','variants','description','active']));
    ksort($row);
    return hash('sha256',serialize([$row,productFacts($p,$lock),$GLOBALS['settings']]));
}
function verifyOfferVersion($p){
    $version=offerVersion($p);
    if(isset($_POST['offer_version']))check(hash_equals($version,val('offer_version')),'Báo giá đã thay đổi. Tải lại sản phẩm.');
    return $version;
}
function linePreferences($data){
    return (!empty($data['model'])?' · Mẫu: '.$data['model']:'').(!empty($data['note'])?' · Ghi chú: '.$data['note']:'');
}
function cartLineKey($id,$variant,$bg,$model,$note){
    return hash('sha256',$id.':'.$variant.($bg?'|bg='.$bg:'').($model!==''||$note!==''?serialize([$model,$note]):''));
}
// A public product can remain for sale after the specific quote has been closed.
function cartQuoteState($line,$lock){
    $state=photoRequest($line[3],$lock);
    if(!$state||!hash_equals($GLOBALS['owner'],$state[0]['owner'])
        ||(int)($state[2]['id']??0)!==(int)$line[0])return null;
    return $state;
}
function basket($lock=false){
    $options=[];$fees=[];$feeVersions=[];$unquoted=false;
    $tail=$lock&&!usingSqlite()?' FOR UPDATE':'';
    $s=sql("SELECT * FROM mz_settings WHERE id=1$tail")->fetch();
    $base=0;$fen=0;$photos=[];$images=[];$minimums=[];$alternates=[];$items=[];$sum=0;$custom=false;
    foreach($_SESSION['cart']??[] as $k=>[$id,$v,$q]){
        $p=sql("SELECT * FROM mz_products WHERE id=?$tail",[$id])->fetch();
        $line=$_SESSION['cart'][$k];
        $valid=available($p)&&in_array($v,variants($p),true);
        $meta=[];
        if($valid&&!empty($line[3])){
            $state=cartQuoteState($line,$lock);
            $valid=$state!==null;
            if($valid)$meta=$state[1];
        }
        if($lock)check($valid,'Vui lòng bỏ sản phẩm không còn bán.');
        $options[$k]=$valid?variants($p):[];
        $minimums[$k]=$valid?minimumQty($p,$lock):1;
        if($lock)check($q>=$minimums[$k],'MOQ tối thiểu '.$minimums[$k].' sản phẩm cho mỗi phân loại. Vui lòng tăng số lượng.');
        if($lock&&isset($line[4]))check(hash_equals($line[4],offerVersion($p,true)),'Báo giá đã thay đổi. Bỏ món cũ và chọn lại.');
        $amount=$valid?price($p,$s)*$q:0;
        if($valid){
            $base+=intdiv($p['fen']*$s['rate']+50,100)*$q;
            $fen+=$p['fen']*$q;
        }
        $sum+=$amount;
        if(isset($meta['bg_fees'])){
            $fees[$line[3]]=$meta['bg_fees'];
            $feeVersions[$line[3]]=(int)($meta['fees_revision']??0);
        }
        else $unquoted=true;
        $images[$k]=$valid?requestPhoto($meta,$p):'';
        $alternates[$k]=''; // Never send a hidden source as a browser fallback.
        $photos[$k]=productImage($images[$k]);
        $items[$k]=[($valid?'':'Ngừng bán · ').$p['title'].' '.$v,$q,$amount];
        $custom=$custom||$p['source']!=='';
    }
    if($fees){
        $s['shop_fee']=array_sum(array_column($fees,'shop_fee'));
        foreach(['china','local_fee'] as $part)$s[$part]=array_sum(array_column($fees,$part))+($unquoted?$s[$part]:0);
        $s['fees_by_bg']=$fees;
        // Include the revision in the locked checkout digest even if amounts were changed back.
        $s['fee_versions']=$feeVersions;
        $s['all_fees_confirmed']=!$unquoted;
    }
    $total=$sum+$s['china']+$s['local_fee']+($s['shop_fee']??0);
    $deposit=min($total,max($custom?$s['minimum']:0,ceil($total*$s['deposit']/100)));
    $bill=$s+['qty'=>array_sum(array_column($items,1))]+compact('base','fen','custom')+['service'=>$sum-$base,'adjustment'=>0];
    return [$items,$total,(int)$deposit,hash('sha256',serialize([$items,$bill])),$photos,$bill,$images,$minimums,$alternates,$options];
}
function hidden($key,$val){echo '<input type="hidden" name="'.$key.'" value="'.h($val).'">';}
function listing($p,$bg=0,$catalog=false){
    global $settings,$admin;
    echo '<div class="product"><a class="card" href="/?p=detail&amp;id='.$p['id'].($bg?'&amp;bg='.(int)$bg:'').'">';
    $cover=($catalog||!$bg)?metaRow('cover:'.$p['id']):[];
    $photo=usablePhoto(($cover['src']??'')?:$p['photo']);
    $fallback='';
    if($catalog)echo '<span class="tile-media crop-'.h($cover['position']??'center').'">';
    if($photo)echo '<img alt="" src="'.imageAttr(productImage($photo)).'"'.$fallback.'>';
    else productPlaceholder();
    if($catalog){
        echo '<span class="market">'.marketLabel($p['source']).'</span>';
        if(!empty($cover['vi']))echo '<span class="tile-caption">'.h($cover['vi']).'</span>';
        echo '</span>';
    }
    echo '<h3>'.h(productLabel($p)).'</h3><b>'.money(price($p,$settings)).'</b>';
    if($catalog&&($min=minimumQty($p))>1)echo '<small class="card-moq">MOQ tối thiểu '.$min.'</small>';
    if(!$catalog){if($bg)quoteUnitNote($p);else priceNote($p);}
    echo '</a>';
    if(!$admin){
        echo '<button type="button" hidden class="quick" aria-label="Chọn nhanh '.h(productLabel($p)).'"><span>'.($catalog?'Chọn mua':'+').'</span></button><dialog aria-label="Chọn nhanh"><div class="heading"><b>'.h(productLabel($p)).'</b><button type="button" aria-label="Đóng">×</button></div>';
        if($photo)echo '<img alt="" src="'.imageAttr(productImage($photo)).'"'.$fallback.'>';
        echo '<b>'.money(price($p,$settings)).'</b>';
        if($catalog)priceNote($p);
        buyForm($p,false,$bg);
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
function detailPhoto($p,$meta=[]){
    return requestPhoto($meta,$p);
}
function buyForm($p,$direct=false,$bg=0){
    form('add');hidden('offer_version',offerVersion($p));if($bg)hidden('bg',$bg);hidden('id',$p['id']);
    echo '<label>Phân loại<select name="variant">';
    foreach(variants($p) as $i=>$v)echo '<option value="'.h(skuValue($v)).'">'.h($v===''?'Tiêu chuẩn':shopText($v,'Phân loại '.($i+1))).'</option>';
    $min=minimumQty($p);
    $initial=$bg?max($min,(int)(metaRow('link:'.$bg)['qty']??1)):$min;
    echo '</select></label><label>Số lượng'.($min>1?' · MOQ tối thiểu '.$min:'').'<input type="number" name="qty" min="'.$min.'" max="999" value="'.$initial.'" required></label>';
    if($direct){
        field('line_model','Mẫu mong muốn','','text',false);
        field('line_note','Ghi chú cho món này','','text',false);
    }
    if($direct&&($GLOBALS['tab']??'')==='detail'){
        echo '<div class="buy-actions"><strong>'.money(price($p,$GLOBALS['settings'])).'</strong><button class="add-bag">Thêm giỏ</button><button name="buy_now" value="1">Mua ngay</button></div>';
        echo '<div class="buy-contact"><button type="submit" name="zalo_action" value="1">Lưu yêu cầu Zalo</button><small>Mô phỏng · Chỉ gửi vào hộp thư của shop.</small></div></form>';
        return;
    }
    echo '<button>Thêm vào giỏ</button> '.($direct?'<button name="buy_now" value="1">Đặt ngay</button> <button name="zalo_action" value="1">Lưu yêu cầu Zalo</button><small>Mô phỏng · Chỉ gửi vào hộp thư của shop.</small>':'').' <a href="/?p=cart">Xem giỏ hàng →</a></form>';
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

function productPlaceholder():void {
    echo '<div class="placeholder pending-photo"><svg aria-hidden="true" width="52" height="52" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M8 16h32l2 23a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/><path d="M17 21V13a7 7 0 0 1 14 0v8"/><path d="M19 29c2 5 8 5 10 0"/></svg><span>Đang cập nhật ảnh</span></div>';
}
