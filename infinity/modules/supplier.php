<?php
if(!defined('MOOZ_ROOT'))exit;

// Media URLs are not customer-facing text. Keep HTTPS CDN paths and signatures intact.
function mediaUrl($url){
    if(!is_string($url)||!filter_var($url,FILTER_VALIDATE_URL))return false;
    $parts=parse_url($url);
    if(preg_match('~(^|\.)(placehold\.co|placehold\.it|placeholder\.com|picsum\.photos|dummyimage\.com|placekitten\.com)\.?$~i',$parts['host']??''))return false;
    if(preg_match('~(?:^|/)(?:placeholder|dummy|no[-_]image)(?:[-_.][^/]*)?$~i',rawurldecode($parts['path']??'')))return false;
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
            if(trim((string)($facts[$field]??''))===''){
                $facts[$field]=$public[$field]??'';
                if(!empty($public[$field.'_vi']))$facts[$field.'_vi']??=$public[$field.'_vi'];
            }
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
    return internalDisplayItem($bySource[$url])?null:$bySource[$url];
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

// Bare category names are valid. Only quarantine explicit demo labels.
function sampleTitle($title){
    return (bool)preg_match('~^(?:test(?:[ /_-]+balo)?|balo[ /_-]+test)(?:[ _-]*[0-9]+)?$~iD',trim($title));
}
function internalDisplayItem($row){
    $name=$row['title']??'';
    return !empty($row['is_internal'])||sampleTitle($name)
        ||preg_match('/(?<![\pL\pN])(?:test\d*|placeholder|demo)(?![\pL\pN])/iu',$name);
}
function sampleBanner($headline){
    return internalDisplayItem(['title'=>$headline]);
}
function productLabel($p){
    if(sampleTitle($p['title']))return 'Cần cập nhật tên · #'.$p['id'];
    if(searchKey(trim($p['title']))==='balo')return 'Ba lô';
    return shopText($p['title'],'Sản phẩm #'.$p['id']);
}

// Identify public search results and images only. A mobile link must never confer a price or a purchase grant.
function listingParameter($query,$name){
    $id='';
    foreach(explode('&',$query) as $pair){
        [$k,$v]=array_pad(explode('=',$pair,2),2,'');
        $key=urldecode($k);
        if(str_starts_with($key,$name.'['))return '';
        if($key!==$name)continue;
        if($id!==''||!preg_match('/^[0-9]{1,24}$/D',urldecode($v)))return '';
        $id=urldecode($v);
    }
    return $id;
}
function listingIdentity($url){
    if(!is_string($url))return '';
    $url=str_replace('&amp;','&',trim($url));
    if(!filter_var($url,FILTER_VALIDATE_URL))return '';
    $parts=parse_url($url);
    if(($parts['scheme']??'')!=='https'||isset($parts['user'])||isset($parts['port']))return '';
    $host=strtolower($parts['host']??'');
    $path=$parts['path']??'';
    if(in_array($host,['detail.1688.com','m.1688.com','m.detail.1688.com','detail.m.1688.com'],true)
        &&preg_match('~^/offer/([0-9]{1,24})\.html?/?$~D',$path,$m))return '1688:'.$m[1];
    if(in_array($host,['detail.1688.com','m.1688.com','detail.m.1688.com','m.detail.1688.com'],true)
        &&in_array($path,['/offer/offer_detail.htm','/offer/offer_detail.html','/offer/offer_detail.htm/','/offer/offer_detail.html/'],true)){
        $id=listingParameter($parts['query']??'','offerId');
        return $id!==''?'1688:'.$id:'';
    }
    if(in_array($host,['item.taobao.com','h5.m.taobao.com','detail.tmall.com','detail.m.tmall.com'],true)
        &&in_array($path,['/item.htm','/item.htm/','/awp/core/detail.htm'],true)){
        $id=listingParameter($parts['query']??'','id');
        if($id!=='')return (str_ends_with($host,'.tmall.com')?'tmall:':'taobao:').$id;
    }
    return '';
}
function quoteImage($meta,$product,$url){
    return bgImageStatus($meta,$product,$url)[0];
}
// Never infer a SKU from a title, a different request, order, draft or row position.
function bgImageStatus($meta,$product,$url){
    if($src=requestPhoto($meta,null))return [$src,'Ảnh riêng'];
    if(!empty($meta['request_photo']))return ['','Ảnh riêng bị thiếu hoặc hỏng · tải lại đúng BG'];
    if($product&&!empty(metaRow('cover:'.$product['id'])['src'])&&!requestPhoto([],$product))
        return ['','Ảnh bìa đã duyệt không còn khả dụng'];
    if($src=requestPhoto([],$product))return [$src,'Sản phẩm #'.(int)$product['id']];
    $key=listingIdentity($url);
    if(!$key)return ['','Thiếu mã tham chiếu'];
    static $index=null;
    if($index===null){
        $index=[];
        foreach(sql('SELECT * FROM mz_products WHERE active=1') as $item){
            $id=listingIdentity($item['source']);
            if(!$id||internalDisplayItem($item))continue;
            $index[$id]??=[];
            $image=requestPhoto([],$item);
            if($image)$index[$id][$image]=true;
        }
    }
    $matches=$index[$key]??[];
    if(count($matches)===1)return [array_key_first($matches),'Ghép theo '.$key];
    if(count($matches)>1)return ['','Nhiều ảnh khác nhau · cần đối chiếu'];
    return ['',isset($index[$key])?'Sản phẩm chưa có ảnh':'Chưa có nguồn đã duyệt'];
}

// A missing order snapshot may be repaired only from an owner-bound request.
function orderLinePhoto($order,$meta,$key,$title){
    $saved=$meta['images'][$key]??'';
    if(usablePhoto($saved))return $saved;
    $bg=$meta['line_bg'][$key]??0;
    if(!$bg&&count($meta['bg_codes']??[])===1&&count(json_decode($order['items'],true))===1)
        $bg=reset($meta['bg_codes']);
    if($bg){
        $state=photoRequest((int)$bg);
        if(!$state||!hash_equals($order['owner'],$state[0]['owner']))return '';
        if(!empty($state[1]['request_photo']))return requestPhoto($state[1],null);
        // A later replacement quote may point to a different product. Require the original line key.
        $p=$state[2];
        if(!$p||internalDisplayItem($p))return '';
        $prefs=$meta['preferences'][$key]??[];
        foreach(variants($p) as $v){
            $expected=cartLineKey($p['id'],$v,(int)$bg,$prefs['model']??'',$prefs['note']??'');
            if(hash_equals($expected,(string)$key))return quoteImage($state[1],$p,$state[0]['url']);
        }
        return '';
    }
    return legacyOrderPhoto($key,$title);
}
function shopReady($facts){
    foreach(['shop','origin'] as $k){
        $value=trim($facts[$k.'_vi']??$facts[$k]??'');
        if($value===''||shopText($value)!==$value||internalDisplayItem(['title'=>$value]))return false;
    }
    return true;
}
function shopRevision($p,$facts){
    return hash('sha256',serialize([$p['id'],$p['source'],$facts]));
}
