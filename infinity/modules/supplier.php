<?php
if(!defined('MOOZ_ROOT'))exit;

// Media URLs are not customer-facing text. Keep HTTPS CDN paths and signatures intact.
function mediaUrl($url){
    if(!is_string($url)||!filter_var($url,FILTER_VALIDATE_URL))return false;
    $parts=parse_url($url);
    return ($parts['scheme']??'')==='https'&&!isset($parts['user'])&&!isset($parts['pass'])
        &&!preg_match('~(^|\.)(1688|taobao|tmall)\.com\.?$~i',$parts['host']??'');
}
function imageAttr($src){
    if(!preg_match('~^data:image/(?:jpeg|png|webp);base64,~i',$src)&&!mediaUrl($src)&&!str_starts_with($src,MOOZ_ASSETS.'/hero.webp'))return '';
    return htmlspecialchars($src,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
}
function imageWarning($src){
    if(!$src)return 'Thiếu ảnh · chọn tệp hoặc URL ảnh HTTPS trong Sản phẩm.';
    if(str_starts_with($src,'pic:'))return 'Không tìm thấy tệp đã lưu. Tải lại ảnh gốc.';
    return 'URL không phải ảnh HTTPS hợp lệ. Tải tệp ảnh thay cho link trang sản phẩm.';
}
function alternatePhoto($src,$original){
    if(!$src||$src===$original||str_starts_with($src,'pic:'))return '';
    return usablePhoto($original);
}
function imageFallback($alternate){
    return $alternate?' data-fallback="'.imageAttr(productImage($alternate)).'"':'';
}
function photoThumb($src,$alt,$alternate=''){
    if($src)echo '<img class="supplier-thumb" src="'.imageAttr(productImage($src)).'" alt="'.h($alt).'" loading="lazy"'.imageFallback($alternate).' >';
}

// Older products can carry labeled supplier facts inside the description.
// Explicit fields always win, including confirmed zero freight.
function splitSupplier($text,$facts){
    if(!preg_match('~MOQ|tối thiểu|起批|起订|nội địa|运费|shop|cung cấp|店铺|供应商~iu',$text)){
        $facts['description']=$text;
        return $facts;
    }
    $text=preg_replace('/(\d+)\s*(?:件|个)起批/u','MOQ: $1',$text);
    $text=preg_replace('/(?<!đặt )(?<!lượng )\btối thiểu\s*:?[ ]*(\d+)\s+(cái|chiếc|sản phẩm|bộ|đôi|pcs?)\b/iu','MOQ: $1',$text);
    $patterns=[
        'moq'=>'(?:\bMOQ\b|số lượng (?:đặt )?tối thiểu|đặt tối thiểu|起批量|起订量)\s*[:：=]?\s*(\d+)(?:\s*(?:cái|chiếc|sản phẩm|bộ|đôi|pcs?|件|个))?',
        'freight'=>'(?:(?:phí )?ship nội địa(?: Trung Quốc)?|phí vận chuyển nội địa|运费)\s*[:：=]?\s*((?:¥\s*)?\d+(?:[.,]\d+)?\s*(?:CNY|RMB|元|¥)?|miễn phí|包邮)',
        'shop'=>'(?:shop nguồn|tên shop|nhà cung cấp|店铺名称|店铺|供应商|\bshop)\s*[:：=]\s*([^\r\n|;,·]+)',
    ];
    foreach($patterns as $field=>$pattern){
        $text=preg_replace_callback('~'.$pattern.'~iu',function($m)use(&$facts,$field){
            if(trim((string)($facts[$field]??''))==='')$facts[$field]=trim($m[1]);
            return '';
        },$text);
    }
    $facts['description']=trim(preg_replace('~(?:[ \t]*[|;·,]){2,}~u',' · ',$text)," \t\r\n|;,");
    $facts['description']=preg_replace('~^[·\s]+|[·\s]+$~u','',$facts['description']);
    return $facts;
}
function productFacts($p,$lock=false){
    $facts=splitSupplier($p['description']??'',metaRow('product:'.$p['id'],$lock));
    // Only a matching public catalog entry may supply facts absent from a private offer.
    if(!$p['active']&&($catalog=publicProductFor($p['source']))){
        $public=productFacts($catalog,$lock);
        foreach(['shop','origin','moq','freight'] as $field){
            if(trim((string)($facts[$field]??''))==='')$facts[$field]=$public[$field]??'';
        }
    }
    return $facts;
}
function minimumQty($p,$lock=false){
    $raw=productFacts($p,$lock)['moq']??'';
    return preg_match('/\d+/u',(string)$raw,$n)?max(1,(int)$n[0]):1;
}
function requireMinimum($p,$qty){
    $min=minimumQty($p,true);
    check($qty>=$min,"MOQ tối thiểu $min sản phẩm cho mỗi phân loại. Vui lòng tăng số lượng.");
}
function publicProductFor($url){
    if(!$url)return null;
    static $bySource=[];
    if(!array_key_exists($url,$bySource)){
        $bySource[$url]=sql('SELECT * FROM mz_products WHERE active=1 AND '.(usingSqlite()?'':'BINARY ').'source=? ORDER BY id DESC LIMIT 1',[$url])->fetch()?:null;
    }
    return $bySource[$url];
}

// Older orders only have the original cart line key. Never guess from a similar name.
function legacyOrderPhoto($key,$title){
    static $catalog=null;
    if($catalog===null){
        $catalog=[];
        foreach(sql('SELECT * FROM mz_products WHERE active=1') as $p){
            foreach(variants($p) as $variant){
                $catalog[hash('sha256',$p['id'].':'.$variant)]=[$p,$p['title'].' '.$variant];
            }
        }
    }
    if(!isset($catalog[$key])||$catalog[$key][1]!==$title)return '';
    return requestPhoto([],$catalog[$key][0]);
}
