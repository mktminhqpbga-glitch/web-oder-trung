<?php
if(!defined('MOOZ_ROOT'))exit;
function photoRequest($id,$lock=false){
    $r=sql('SELECT * FROM mz_links WHERE id=?'.($lock&&!usingSqlite()?' FOR UPDATE':''),[$id])->fetch();
    if(!$r)return null;
    $m=metaRow('link:'.$id,$lock);
    $p=isset($m['product_id'])?sql('SELECT * FROM mz_products WHERE id=?',[$m['product_id']])->fetch():null;
    if(!$p||$p['source']!==($m['offer_source']??$r['url'])||($m['expires']??0)<time()){
        $p=sql('SELECT * FROM mz_products WHERE active=1 AND '.(usingSqlite()?'':'BINARY ').'source=? ORDER BY id DESC LIMIT 1',[$r['url']])->fetch();
    }
    if(!$p&&!empty($m['public_id'])){
        $p=sql('SELECT * FROM mz_products WHERE id=? AND active=1',[$m['public_id']])->fetch();
        if($p&&$p['source']!==$m['public_source'])$p=null;
    }
    return [$r,$m,empty($m['rejected_at'])?$p:null];
}
// Use only this request or its authorized product. Never borrow another buyer's image.
function requestPhoto($meta,$product){
    if(!empty($meta['request_photo']))return usablePhoto($meta['request_photo']);
    if(!$product||internalDisplayItem($product))return '';
    $cover=metaRow('cover:'.$product['id'])['src']??'';
    // An explicit cover replaces the source image, even when its storage object is missing.
    if($cover!=='')return usablePhoto($cover);
    $photo=usablePhoto($product['photo']);
    if($photo||$product['active'])return $photo;
    // A private offer may inherit the public catalog photo for the identical source.
    $public=publicProductFor($product['source']);
    return $public?requestPhoto([],$public):'';
}
function usablePhoto($src){
    if(!$src||(!str_starts_with($src,'pic:')&&!mediaUrl($src)))return '';
    if(!str_starts_with($src,'pic:'))return $src;
    $data=productImage($src);
    if(!preg_match('~^data:image/(?:png|jpeg|webp);base64,~',$data))return '';
    $bytes=base64_decode(explode(',',$data,2)[1],true);
    return $bytes&&hash_equals(substr($src,4),hash('sha256',$bytes))&&@getimagesizefromstring($bytes)?$src:'';
}
function photoRevision($state){
    return hash('sha256',json_encode($state,JSON_THROW_ON_ERROR));
}
// Only on the authenticated photo desk. A snapshot never grants a product or a price.
function priorBgImage($state){
    [$row,$meta,$product]=$state;
    if(!empty($meta['rejected_at'])||!empty($meta['zalo_snapshot'])||empty($row['owner']))return ['',''];
    if(quoteImage($meta,$product,$row['url']))return ['',''];
    $found=[];
    foreach(sql('SELECT * FROM mz_orders WHERE owner=? ORDER BY id DESC',[$row['owner']]) as $o){
        if(!hash_equals($row['owner'],$o['owner']))continue;
        $m=metaRow('order:'.$o['code']);
        $items=json_decode($o['items'],true);
        foreach($m['line_bg']??[] as $key=>$id){
            if((string)$id!==(string)$row['id']||!isset($items[$key]))continue;
            $src=$m['images'][$key]??'';
            // Do not silently discard a conflicting snapshot just because its bytes are missing.
            if(is_string($src)&&$src!=='')$found[$src]=true;
        }
    }
    if(count($found)>1)return ['','Có nhiều ảnh trong đơn. Hãy tải đúng ảnh gốc.'];
    $candidate=array_key_first($found)??'';
    if(!str_starts_with($candidate,'pic:')||!usablePhoto($candidate))
        return ['','Không có ảnh đơn đủ điều kiện. Hãy tải ảnh gốc cho mã này.'];
    return [$candidate,'Có ảnh lưu đúng dòng đơn và chủ báo giá. Kiểm tra mẫu trước khi khôi phục.'];
}
function saveRequestImage(){
    global $db,$tab;
    check($tab==='photo'&&!array_diff(array_keys($_POST),['action','csrf','request','revision','freight_cny','photo','restore_order_image']),'Chỉ được bổ sung ảnh, không được sửa giá.');
    $id=num('request',1);
    check(queryText('request')===(string)$id,'Mã yêu cầu không khớp.');
    $db->beginTransaction();
    $state=photoRequest($id,true);
    check($state&&hash_equals(photoRevision($state),val('revision')),'Yêu cầu đã thay đổi. Vui lòng tải lại.');
    [$r,$m,$p]=$state;
    if(isset($_POST['restore_order_image'])){
        [$candidate]=priorBgImage($state);
        check($candidate&&hash_equals(hash('sha256',$candidate),val('restore_order_image')),'Ảnh không còn phù hợp. Tải lại để kiểm tra.');
        unset($m['matched_photo']);
        $m['request_photo']=$candidate;
        $m['photo_by']=auditStamp().' · Khôi phục từ đơn';
        putMeta('link:'.$id,$m);
        logAdmin('Khôi phục ảnh từ đơn BG-'.$id.' · '.photoKey($candidate));
        commitShop();
        $_SESSION['message']='Đã khôi phục ảnh BG-'.$id.'. Giá và phí giữ nguyên.';
        go('/admin/?p=photo&request='.$id);
    }
    $image=mediaFile('product_file','pic:');
    $url=val('photo',1000);
    check(!$url||(str_starts_with($url,'https://')&&filter_var($url,FILTER_VALIDATE_URL)),'URL ảnh cần HTTPS.');
    check($image||!$url||mediaUrl($url),'Hãy tải ảnh thay vì dùng URL nguồn.');
    $image=$image?:$url;
    $freight=trim(str_replace(',','.',val('freight_cny',12)));
    check($freight===''||preg_match('/^[0-9]{1,6}(?:[.][0-9]{1,2})?$/D',$freight),'Ship cần là số CNY từ 0, tối đa hai chữ số thập phân.');
    check(!$image||$image!==($m['request_photo']??'')||$freight!==($m['freight_cny']??''),'Ảnh đã lưu, không có thay đổi.');
    check($image||$freight!==($m['freight_cny']??''),'Chọn ảnh hoặc cập nhật ship nội địa.');
    if($image){
        unset($m['matched_photo']);
        $m['request_photo']=$image;
        $m['photo_by']=auditStamp();
    }
    if($freight==='')unset($m['freight_cny']);
    else $m['freight_cny']=$freight;
    putMeta('link:'.$id,$m);
    if($image&&$image!==($state[1]['request_photo']??''))logAdmin('Tải ảnh BG-'.$id.' · '.photoKey($image));
    if($freight!==($state[1]['freight_cny']??''))logAdmin('Ship nguồn BG-'.$id.' · '.($freight===''?'Chưa xác nhận':$freight.' CNY'));
    commitShop();
    $_SESSION['message']=($image?'Đã lưu ảnh riêng cho BG-':'Đã cập nhật ship cho BG-').$id.'. Giá và trạng thái giữ nguyên.';
    go('/admin/?p=photo&request='.$id);
}
function requestImagePage(){
    global $settings;
    $id=(int)queryText('request');
    $state=photoRequest($id);
    if(!$state){echo '<p>Không tìm thấy yêu cầu.</p>';return;}
    [$r,$m,$p]=$state;
    [$image,$reason]=bgImageStatus($m,$p,$r['url']);
    echo '<a class="link-action" href="/admin/?p=links&amp;q=BG-'.$id.'">← Link khách</a><h1>Bổ sung ảnh · BG-'.$id.'</h1>';
    echo '<article class="photo-desk"><div><h2>'.h($p?productLabel($p):'Chờ báo giá').'</h2><a target="_blank" rel="noreferrer" href="'.h($r['url']).'">'.h($r['url']).'</a>';
    echo '<p class="locked">Giá chỉ đọc · '.($p?money(price($p,$settings)):'Chưa có giá').'</p><p>Ảnh chỉ dùng cho BG-'.$id.'. Sản phẩm chung và yêu cầu khác không thay đổi.</p>';
    echo '<p>Đối chiếu BG-'.$id.' · '.h($reason).'</p>';
    if(!$image){
        [$candidate,$hint]=priorBgImage($state);
        if($hint)echo '<p>'.h($hint).'</p>';
        if($candidate){
            echo '<section class="bg-recovery"><h3>Ảnh đã lưu trong đơn</h3><p>Đối chiếu đúng mẫu trước khi khôi phục. Nếu ảnh không khớp, dùng tệp gốc bên dưới.</p>';
            photoThumb($candidate,'Xem trước ảnh lưu trong đơn BG-'.$id);
            form('request_image');hidden('request',$id);hidden('revision',photoRevision($state));
            hidden('restore_order_image',hash('sha256',$candidate));
            echo '<button>Khôi phục ảnh từ đơn BG-'.$id.'</button></form></section>';
        }
    }
    form('request_image');hidden('request',$id);hidden('revision',photoRevision($state));
    echo '<label>Ảnh gốc · JPEG, PNG, WebP tối đa 350 KB<input type="file" name="product_file" accept="image/jpeg,image/png,image/webp"></label>';
    field('photo','Hoặc dán URL ảnh HTTPS đúng mẫu','','url',false);
    field('freight_cny','Ship nội địa riêng cho BG-'.$id.' (CNY, tham khảo)',$m['freight_cny']??'','text',false);
    echo '<small>Bỏ trống để dùng thông tin sản phẩm. Chỉ nhập 0 nếu đã xác nhận miễn phí.</small><button>Lưu ảnh BG-'.$id.'</button></form></div>';
    echo '<div><img id="item-preview" alt="Ảnh BG-'.$id.'" '.($image?'src="'.imageAttr(productImage($image)).'"':'hidden').'>';
    if(!$image)echo '<p>Chưa có ảnh cho BG-'.$id.'. Mở link nguồn ở trên và tải ảnh đúng mẫu lên đây.</p>';
    elseif(empty($m['request_photo']))echo '<p>Đang dùng ảnh từ sản phẩm đã liên kết.</p>';
    if($image&&!empty($m['request_photo']))echo '<p>Mã ảnh · '.h(str_starts_with($image,'pic:')?substr($image,4,12):substr(hash('sha256',$image),0,12)).'</p><small>'.h($m['photo_by']??'').'</small>';
    echo '</div></article>';
}
function configLabels(){
    return ['rate'=>'Tỷ giá CNY / VND','fee'=>'Phí dịch vụ (%)','deposit'=>'Cọc (%)','minimum'=>'Cọc tối thiểu hàng có link (₫)','china'=>'Trung Quốc → Việt Nam (₫)','local_fee'=>'Kho → khách (₫)'];
}
function configValues($s){
    return array_map('intval',array_intersect_key($s,configLabels()));
}
function changeConfig(){
    global $db,$tab;
    check($tab==='settings');
    $mode=val('mode');
    check(in_array($mode,['preview','publish','undo'],true));
    $db->beginTransaction();
    $live=configValues(sql('SELECT * FROM mz_settings WHERE id=1'.(usingSqlite()?'':' FOR UPDATE'))->fetch());
    $s=metaRow('config-history',true);
    check(num('revision')===($s['rev']??0),'Cấu hình đã thay đổi. Tải lại trước khi lưu.');
    $s['rev']=($s['rev']??0)+1;
    if($mode==='preview'){
        $next=['rate'=>num('rate',1,100000),'fee'=>num('fee',0,100),'deposit'=>num('deposit',0,100),'minimum'=>num('minimum'),'china'=>num('china'),'local_fee'=>num('local_fee')];
        $s['draft']=$next;
    }else{
        $next=$mode==='undo'?($s['previous']??null):($s['draft']??null);
        check($next,'Chưa có phiên bản để áp dụng.');
        $s['previous']=$live;
        if($mode==='publish')unset($s['draft']);
        sql('UPDATE mz_settings SET rate=?,fee=?,deposit=?,minimum=?,china=?,local_fee=? WHERE id=1',
            array_map(fn($k)=>$next[$k],array_keys(configLabels())));
        $s['liveRev']=$s['rev'];
    }
    $label=['preview'=>'Lưu nháp và xem trước','publish'=>'Xuất bản','undo'=>'Quay lại'][$mode];
    $s['history']??=[];
    array_unshift($s['history'],['who'=>auditStamp(),'label'=>$label,'values'=>$next,'rev'=>$s['rev']]);
    $s['history']=array_slice($s['history'],0,30);
    putMeta('config-history',$s);logAdmin($label.' · Cấu hình giá');
    commitShop();
    $_SESSION['message']=$label.($mode==='preview'?' · Chưa áp dụng cho khách.':' · Đã cập nhật giá công khai.');
    go('/admin/?p=settings');
}
function configButton($s,$mode,$label){
    form('settings');hidden('revision',$s['rev']??0);
    echo '<button name="mode" value="'.$mode.'">'.$label.'</button></form>';
}
function configPage(){
    global $settings;
    $s=metaRow('config-history');
    $draft=$s['draft']??$settings;
    echo '<h1>Cấu hình</h1><div class="revision"><b>Đang áp dụng · '.money($settings['rate']).'/CNY · Phí '.$settings['fee'].'% · Cọc '.$settings['deposit'].'%</b>';
    if(isset($s['previous']))configButton($s,'undo','Quay lại bản trước');
    echo '</div><div class="studio-grid"><article><h2>Thông số tính giá</h2>';
    form('settings');hidden('revision',$s['rev']??0);
    foreach(configLabels() as $k=>$label)field($k,$label,$draft[$k],'number');
    echo '<button name="mode" value="preview">Lưu nháp và xem trước</button></form></article><article class="config-preview"><h2>'.(isset($s['draft'])?'Xem trước bản nháp':'Giá hiện tại').'</h2><p>Ví dụ · 3 món × 1 CNY có link</p>';
    $total=price(['fen'=>100],$draft)*3+$draft['china']+$draft['local_fee'];
    $b=$draft+['fen'=>300,'custom'=>true,'base'=>3*$draft['rate'],'service'=>$total-$draft['china']-$draft['local_fee']-3*$draft['rate'],'adjustment'=>0];
    billView($b,$total);
    echo '<p>Còn lại sau cọc '.money($total-depositFor($total,$b)).'</p>';
    if(isset($s['draft']))configButton($s,'publish','Xuất bản cấu hình');
    echo '</article></div><section id="journal"><h2>Lịch sử cấu hình</h2>';
    foreach($s['history']??[] as $entry){
        echo '<p><b>#'.$entry['rev'].' · '.h($entry['label']).'</b> · '.h($entry['who']).'</p><small>';
        foreach(configLabels() as $k=>$label)echo h($label).' '.number_format($entry['values'][$k],0,',','.').' · ';
        echo '</small>';
    }
    if(empty($s['history']))echo '<p>Chưa có thay đổi được ghi nhận.</p>';
    echo '</section>';
}
function liveVersion(){
    global $contentState;
    return (int)($contentState['liveRev']??0)+(int)(metaRow('config-history')['liveRev']??0);
}
function liveInventory(){
    global $public;
    $groups=['Sản phẩm'=>[], 'Đang bán'=>[], 'Yêu cầu BG'=>[], 'Banner đang bật'=>[]];
    $missing=[];$batch=[];$review=[];$bgEntries=[];
    foreach(sql('SELECT * FROM mz_products ORDER BY id DESC') as $p){
        if(internalDisplayItem($p)){
            $review[]=(int)$p['id'];
            continue;
        }
        if(searchKey(trim($p['title']))==='balo')$review[]=(int)$p['id'];
        $src=requestPhoto([],$p);
        $groups['Sản phẩm'][]=$src;
        if($p['active'])$groups['Đang bán'][]=$src;
        if(!$src)$missing['Sản phẩm #'.$p['id']]='?p=products&id='.(int)$p['id'];
    }
    foreach(linkRows(true,'',false,'',false) as $group){
        foreach($group['rows'] as [$row,$meta]){
            $product=$group['quoted']?$group['product']:null;
            [$src,$reason]=bgImageStatus($meta,$product,$row['url']);
            $bgEntries[]=[(int)$row['id'],$reason,$product,$meta['freight_cny']??'',$src];
            if(!$src&&count($batch)<16)$batch[]=(int)$row['id'];
            $groups['Yêu cầu BG'][]=$src;
            if(!$src)$missing['BG-'.$row['id']]='?p=photo&request='.(int)$row['id'];
        }
    }
    foreach($public['slides'] as $slide){
        if(!$slide['enabled'])continue;
        $src=slideUrl($slide['photo']);
        $groups['Banner đang bật'][]=$src;
        if(!$src)$missing['Banner '.$slide['id']]='?p=banners';
    }
    echo '<section id="audit"><h2>Dữ liệu hiện tại · Nội bộ</h2><p>Đếm từng bản ghi có ảnh, trừ sản phẩm bị cách ly do tên mẫu. Ảnh mặc định được tính cho banner. URL ngoài cần mở để kiểm tra tải và chữ trên ảnh.</p><div class="audit-grid">';
    foreach($groups as $label=>$photos){
        $n=count($photos);$ok=count(array_filter($photos));
        $remote=count(array_filter($photos,fn($v)=>str_starts_with($v,'https://')));
        echo '<div><strong>'.$label.'</strong><h2>'.$ok.' / '.$n.'</h2>Thiếu '.($n-$ok).' · URL ngoài '.$remote.'</div>';
    }
    echo '</div>';
    if($missing){
        echo '<details open><summary>Cần bổ sung ảnh · '.count($missing).'</summary>';
        foreach($missing as $label=>$href)echo '<a class="link-action" href="'.h($href).'">'.h($label).' →</a> ';
        echo '</details>';
    }
    if($review){
        echo '<p>Rà soát tên và ảnh · '.count($review).' sản phẩm</p>';
        foreach($review as $id)echo '<a class="link-action" href="?p=products&amp;id='.$id.'">Sản phẩm #'.$id.'</a> ';
    }
    if($batch){
        echo '<details class="batch"><summary>Bổ sung ảnh theo mã · '.count($batch).' yêu cầu</summary><p>Chỉ chọn tệp đã đối chiếu với link nguồn. Mỗi ảnh tối đa 350 KB. Các mục bỏ trống giữ nguyên.</p>';
        form('fill_images');
        foreach($batch as $id){
            $state=photoRequest($id);
            if(!$state)continue;
            hidden('rev_'.$id,photoRevision($state));
            echo '<div><a class="link-action" rel="noreferrer" target="_blank" href="'.h($state[0]['url']).'">Đối chiếu nguồn BG-'.$id.' ↗</a><label>Ảnh BG-'.$id.'<input name="bg_'.$id.'" type="file" accept="image/jpeg,image/png,image/webp"></label></div>';
        }
        echo '<button>Lưu ảnh đã chọn</button></form></details>';
    }
    bgInventory($bgEntries);
    adminJournal();
    echo '<p><a href="?p=banners#journal">Khôi phục banner</a> · <a href="?p=orders">Xác nhận phí từng đơn</a> · <a href="?p=links&amp;pending=1">BG chờ xử lý</a></p>';
    $configured=!empty(aiDefaults()['encrypted'])||serverAIKey()!=='';
    echo '<p><strong>AI · '.($configured?'Có khóa':'Chưa cấu hình khóa').'</strong> · Chưa xác minh đầu ra thật. Kiểm tra cả hai model, dịch một tên hàng và sửa ảnh thử rồi đối chiếu trước khi lưu.</p><a class="btn" href="?p=ai">Kiểm tra cấu hình AI</a></section>';
}
function inventoryPage(){
    $items=json_decode(<<<'INVENTORY'
__MOOZ_INVENTORY__
INVENTORY,true,16,JSON_THROW_ON_ERROR);
    echo '<h1>Kiểm kê mooz-test</h1><p>Đối chiếu mã PHP với mooz-test · 0ce8aaa. Đây là bản kiểm kê của đợt phát hành, không phải trạng thái kiểm thử trực tiếp trên hosting.</p>';
    if(!empty($GLOBALS['snapshot']))echo '<p>Kho JSON đã lưu · '.$GLOBALS['snapshot']->storedBytes().' / 950000 byte · Gồm cả ảnh và nhật ký</p>';
    liveInventory();
    echo '<p>Sprint 1 · 8 mục P0 · <a href="?p=inventory&amp;priority=P0">Xem kiểm kê P0</a> · Cần kiểm tra lại trên dữ liệu hosting.</p>';
    echo '<details id="flow-checks"><summary>7 luồng cần kiểm tra trên hosting</summary>';
    foreach([
        '#bg-status'=>'Ảnh BG · đối chiếu mã, ảnh gốc và nhật ký',
        '?p=products'=>'Dịch thủ công · nhập tên shop và nơi gửi tiếng Việt',
        '?p=orders'=>'Đơn · xác nhận lại hai phí vận chuyển, không cộng ship tham khảo',
        '?p=links'=>'Tra BG · kiểm tra mã và khách nhận',
        '#operations'=>'Lịch sử Admin · 100 thao tác gần nhất',
        '?p=banners#journal'=>'Banner · khôi phục bản đã lưu',
        '#audit'=>'Kiểm kê · ảnh còn thiếu và liên kết xử lý'
    ] as $href=>$label)echo '<p><a href="'.h($href).'">'.h($label).'</a></p>';
    echo '</details>';
    echo '<h2>Đối chiếu tính năng · '.count($items).' mục</h2>';
    $filter=queryText('priority');
    echo '<nav class="tabs">';
    foreach([''=>'Tất cả','P0'=>'P0','P1'=>'P1','P2'=>'P2'] as $key=>$label)
        echo '<a href="?p=inventory&amp;priority='.$key.'" '.($filter===$key?'aria-current="page"':'').'>'.$label.'</a>';
    echo '</nav><div class="inventory">';
    foreach($items as [$topic,$source,$result,$href]){
        if($filter&&!str_starts_with($topic,$filter))continue;
        echo '<article><h2>'.h($topic).'</h2><p>'.h($result).'</p><a class="link-action" rel="noreferrer" target="_blank" href="'.h($href).'">'.h($source).' →</a></article>';
    }
    echo '</div>';
}

// Only fill empty records. Keep product, freight, expiry and ownership unchanged.
function fillQuoteImages(){
    global $db;
    $db->beginTransaction();
    $count=0;
    foreach($_FILES as $field=>$file){
        if($file['error']===UPLOAD_ERR_NO_FILE)continue;
        check(preg_match('/^bg_([1-9][0-9]*)$/D',$field,$m)&&++$count<=16,'Chọn tối đa 16 ảnh theo mã báo giá.');
        $id=(int)$m[1];
        $state=photoRequest($id,true);
        check($state&&hash_equals(photoRevision($state),val('rev_'.$id)),'BG-'.$id.' đã thay đổi. Tải lại để kiểm tra.');
        [$row,$meta,$product]=$state;
        check(!quoteImage($meta,$product,$row['url']),'BG-'.$id.' đã có ảnh. Dùng Đổi ảnh để thay.');
        $meta['request_photo']=mediaFile($field,'pic:');
        $meta['photo_by']=auditStamp();
        putMeta('link:'.$id,$meta);logAdmin('Bổ sung ảnh BG-'.$id.' · '.photoKey($meta['request_photo']));
    }
    check($count>0,'Chọn ít nhất một tệp ảnh đúng với mã báo giá.');
    commitShop();
    $_SESSION['message']='Đã bổ sung ảnh cho '.$count.' yêu cầu. Giá và trạng thái giữ nguyên.';
    go('/admin/?p=inventory');
}

// Record only an action and object reference. No addresses, contact data or credentials.
function photoKey($src){
    return str_starts_with($src,'pic:')?substr($src,4,12):'URL '.substr(hash('sha256',$src),0,12);
}
function logAdmin($event){
    global $manager,$db;
    check($manager&&$db->inTransaction());
    journalEntry(auditStamp().' · '.$event);
}
function logCustomer($event){
    global $owner,$db;
    check($db->inTransaction());
    journalEntry('Khách #'.substr(hash('sha256',$owner),0,12).' · '.vietnamTime(gmdate('Y-m-d H:i:s')).' · '.$event);
}
function journalEntry($entry){
    $log=metaRow('admin:journal',true);
    array_unshift($log,$entry);
    putMeta('admin:journal',array_slice($log,0,100));
}
function adminJournal(){
    $rows=metaRow('admin:journal');
    $term=queryText('history');
    if($term!=='')$rows=array_filter($rows,fn($row)=>str_contains(searchKey($row),searchKey($term)));
    echo '<details id="operations" '.($term!==''?'open':'').'><summary>Lịch sử thao tác Admin · '.count($rows).' / 100</summary>';
    echo '<form method="get" action="#operations">';hidden('p','inventory');
    field('history','Lọc theo người, ngày, mã hoặc thao tác',$term,'search',false);
    echo '<button>Lọc lịch sử</button></form>';
    foreach($rows as $event)echo '<p>'.h($event).'</p>';
    if(!$rows)echo '<p>Không có thao tác phù hợp. Lịch sử cũ nằm trong từng mục.</p>';
    echo '</details>';
}
function scanQuoteImages(){
    global $db;
    $db->beginTransaction();
    $found=$n=0;$sources=[];$candidates=[];
    foreach(linkRows(true,'',false,'',false) as $group){
        foreach($group['rows'] as [$row,$meta]){
            [$src,$reason]=bgImageStatus($meta,$group['quoted']?$group['product']:null,$row['url']);
            $n++;
            if($src){$found++;$sources[$src]=($sources[$src]??0)+1;}
            $id=(int)$row['id'];
            // Snapshot a unique local catalog match for older readers, never a URL or another BG.
            if(!$group['quoted']&&empty($meta['rejected_at'])&&empty($meta['zalo_snapshot'])
                &&str_starts_with($src,'pic:')&&str_starts_with($reason,'Ghép theo '))
                $candidates[$id]=[$src,$meta,$row['url']];
            $key='bg-audit:'.$id;
            $log=metaRow($key,true);
            $result=$reason.($src?' · '.photoKey($src):'');
            if(($log[0][1]??null)!==$result){
                array_unshift($log,[auditStamp(),$result]);
                putMeta($key,array_slice($log,0,10));
            }
        }
    }
    $linked=0;
    foreach($candidates as $id=>[$src,$meta,$url]){
        if($sources[$src]!==1)continue;
        $current=metaRow('link:'.$id,true);
        check($current===$meta,'BG-'.$id.' đã thay đổi. Hãy quét lại.');
        $meta['request_photo']=$src;
        $meta['photo_by']=auditStamp().' · Ghép theo '.listingIdentity($url);
        $meta['matched_photo']=$src;
        putMeta('link:'.$id,$meta);
        ++$linked;
    }
    $single=count(array_filter($sources,fn($count,$src)=>$count===1&&str_starts_with($src,'pic:'),ARRAY_FILTER_USE_BOTH));
    logAdmin("Đối chiếu ảnh BG · $found / $n · Ảnh lưu không trùng $single / $n · Lưu liên kết $linked");
    commitShop();
    $_SESSION['message']="Đã đối chiếu $found / $n BG có nguồn ảnh. Ảnh lưu không trùng $single / $n. Không thay đổi giá.";
    go('/admin/?p=inventory');
}
function bgInventory($entries){
    echo '<details id="bg-status"><summary>Đối chiếu ảnh, dịch và ship theo mã BG</summary>';
    form('scan_images');echo '<button>Đối chiếu và ghi nhật ký BG</button></form>';
    $byPhoto=[];
    foreach($entries as [$id,,,,$src])if($src)$byPhoto[$src][]=$id;
    $unique=count(array_filter($byPhoto,fn($ids,$src)=>count($ids)===1&&str_starts_with($src,'pic:'),ARRAY_FILTER_USE_BOTH));
    echo '<p>Ảnh lưu riêng biệt, không trùng · '.$unique.' / '.count($entries).'</p>';
    foreach($entries as [$id,$reason,$product,$freight,$src]){
        if($src){
            $reason.=' · '.photoKey($src);
            if(!str_starts_with($src,'pic:'))$reason.=' · URL chưa kiểm chứng';
            if(count($byPhoto[$src])>1)$reason.=' · Trùng ảnh, đối chiếu BG-'.implode(', BG-',$byPhoto[$src]);
        }
        echo '<p><a href="?p=links&amp;q=BG-'.$id.'">BG-'.$id.'</a> · '.h($reason);
        if($product){
            $facts=productFacts($product);
            $pending=false;
            foreach(['shop','origin'] as $k)if(empty($facts[$k.'_vi'])&&preg_match('/\p{sc=Han}/u',$facts[$k]??''))$pending=true;
            $confirmed=(metaRow('shop-confirm:'.$product['id'])['revision']??'')===shopRevision($product,$facts);
            echo ' · <a href="?p=products&amp;id='.(int)$product['id'].'">'.($confirmed?'Đã xác nhận shop':($pending?'Chờ dịch':'Shop chờ xác nhận')).'</a>';
            if($freight==='')$freight=$facts['freight']??'';
        }
        echo ' · <a href="?p=photo&amp;request='.$id.'">Ảnh và ship nguồn'.($freight===''?' chờ xác nhận':'').'</a></p>';
        foreach(metaRow('bg-audit:'.$id) as [$time,$status])echo '<p>'.h($time.' · '.$status).'</p>';
    }
    echo '</details>';
}

function bgDecision($action){
    global $db;
    $id=num('request',1);
    $db->beginTransaction();
    $state=photoRequest($id,true);
    check($state&&hash_equals(photoRevision($state),val('revision')),'Báo giá đã thay đổi. Tải lại trước khi tiếp tục.');
    [$row,$m,$p]=$state;
    check(empty($m['rejected_at'])&&empty($m['zalo_snapshot']),'Yêu cầu đã đóng hoặc chỉ để liên hệ.');
    $reason=val('memo',300);
    if($action==='reject_bg'){
        check($reason!=='','Nhập lý do từ chối.');
        $m['rejected_at']=time();
        $m['rejected_by']=auditStamp();
        $m['reject_reason']=$reason;
        if(!empty($m['product_id'])){
            $key='offer:'.$m['product_id'].':'.$row['owner'];
            $grant=metaRow($key,true);
            if($grant){$grant['expires']=0;putMeta($key,$grant);}
        }
        $event='Từ chối BG-'.$id;
        $message='BG-'.$id.' · Đã từ chối. Bạn có thể gửi yêu cầu mới.';
    }else{
        check($p&&!internalDisplayItem($p),'Cần báo giá sản phẩm trước khi xác nhận phí.');
        $fees=['shop_fee'=>num('shop_fee'),'china'=>num('china'),'local_fee'=>num('local_fee')];
        $old=$m['bg_fees']??[];
        check($fees!=$old,'Phí đã xác nhận, không có thay đổi.');
        check(!$old||$reason!=='','Nhập lý do chỉnh phí.');
        $m['fees_revision']=(int)($m['fees_revision']??0)+1;
        $m['bg_fees']=$fees;
        $m['fees_by']=auditStamp();
        $event=($old?'Chỉnh':'Xác nhận').' phí BG-'.$id.' · shop / Trung Việt / giao khách (VND) · '.($old?implode(' / ',$old).' → ':'').implode(' / ',$fees);
        $message='BG-'.$id.' · Đã xác nhận phí shop '.moneyText($fees['shop_fee']).' · Ship '.moneyText($fees['china']+$fees['local_fee']).'. Xem lại tổng trước khi chốt.';
    }
    putMeta('link:'.$id,$m);
    logAdmin($event.($reason!==''?' · Lý do: '.$reason:''));
    sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$row['owner'],$message]);
    commitShop();
    go('/admin/?p=links&q=BG-'.$id);
}
function bgControls($id){
    global $settings;
    $state=photoRequest($id);
    if(!$state||!empty($state[1]['rejected_at'])||!empty($state[1]['zalo_snapshot']))return;
    $fees=$state[1]['bg_fees']??[];
    echo '<details><summary>Xử lý BG-'.(int)$id.'</summary>';
    foreach(['confirm_bg_fees','reject_bg'] as $action){
        $reject=$action==='reject_bg';
        if(!$reject&&!$state[2])continue;
        form($action);hidden('request',$id);hidden('revision',photoRevision($state));
        if(!$reject)foreach(['shop_fee'=>'Phí shop riêng','china'=>'Ship Trung → Việt','local_fee'=>'Ship kho → khách'] as $k=>$label)
            field($k,$label.' (đ)',$fees[$k]??$settings[$k]??0,'number');
        field('memo',$reject?'Lý do từ chối nội bộ':'Lý do chỉnh phí nội bộ','','text',$reject||!empty($fees));
        echo '<button>'.($reject?'Từ chối BG-':($fees?'Chỉnh phí BG-':'Xác nhận phí BG-')).(int)$id.'</button></form>';
    }
    echo '</details>';
}
function bgSummary($m,$p){
    global $settings;
    if(!$p||!empty($m['rejected_at'])||!empty($m['zalo_snapshot']))return;
    $fees=$m['bg_fees']??[];
    $n=max(minimumQty($p),(int)($m['qty']??1));
    $goods=$n*price($p,$settings);
    $base=$n*intdiv(sellingFen($p)*$settings['rate']+50,100);
    $shop=$fees['shop_fee']??0;
    $cn=$fees['china']??$settings['china'];
    $local=$fees['local_fee']??$settings['local_fee'];
    echo '<section class="quote-estimate"><strong>'.($fees?'Đã xác nhận phí':'Phí chờ xác nhận').' · SL '.$n.'</strong><dl class="bill">';
    foreach(['Tiền hàng'=>$base,'Phí dịch vụ '.$settings['fee'].'%'=>$goods-$base,'Phí shop riêng'=>$shop,
             'Ship Trung → Việt'=>$cn,'Ship kho → khách'=>$local,'Tổng dự kiến'=>$goods+$shop+$cn+$local] as $label=>$value)
        echo '<dt>'.h($label).'</dt><dd>'.money($value).'</dd>';
    echo '</dl><small>Phí shop và vận chuyển tính một lần cho mỗi mã đã xác nhận. Đổi số lượng, vui lòng xem lại tổng trong giỏ.</small></section>';
}
