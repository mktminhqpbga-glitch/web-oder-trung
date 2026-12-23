<?php
if(!defined('MOOZ_ROOT'))exit;
function checkoutPlans($total,$deposit,$bill,$blocked=false){
    echo '<p class="deposit-example">Nếu đặt cọc '.money($deposit).' · Còn lại sau cọc '.money($total-$deposit).'</p>';
    $_SESSION['checkout']??=bin2hex(random_bytes(20));
    echo '<aside class="guide"><strong>Thanh toán mô phỏng</strong><span>Chốt đơn gửi yêu cầu đến shop. Chọn phương thức chỉ để tính số tiền, không trừ tiền.</span></aside>';
    echo '<label>Phương thức thanh toán<select name="plan">';
    foreach(['later'=>'Trả sau khi nhận','deposit'=>'Đặt cọc '.$bill['deposit'].'%','full'=>'Trả đủ 100%'] as $k=>$label)
        echo '<option value="'.$k.'" '.(submitted('plan','later')===$k?'selected':'').'>'.$label.'</option>';
    echo '</select></label>';
    foreach(['later','deposit','full'] as $k){
        $now=dueNow($k,$total,$deposit);
        echo '<p data-plan="'.$k.'">'.h(planText($k,$bill)).'<br>Phải trả ngay '.money($now).' · Còn lại '.money($total-$now).'</p>';
    }
    echo '<button '.($blocked?'disabled':'').' name="confirm_order" value="'.h($_SESSION['checkout']).'">Chốt đơn</button></form>';
}
function orderTools($o,$m){
    global $admin;
    $code=$o['code'];
    if(isset($m['payment_method'])){
        $b=$m['bill'];$mode=$m['payment_method'];
        $left=$o['total']-$m['paid'];
        echo '<p><strong>'.h(planText($mode,$b)).'</strong> · '.($left===0?'Đã nhận đủ':($m['paid']?'Đã nhận một phần':'Chưa thu')).' (shop xác nhận thủ công)</p>';
        echo '<p>Đợt đầu '.money($o['due']).' · Đã ghi nhận '.money($m['paid']).' · Dư nợ '.money($left).'</p>';
        echo '<details class="payment" '.(queryText('code')?'open':'').'><summary>Chi tiết tiền và hướng dẫn</summary>';
        billView($b,$o['total']);
        $now=max(0,$o['due']-$m['paid']);
        if(empty($m['closed'])){
            echo '<p>Trả ngay '.money($now).' · Còn lại khi nhận '.money($left-$now).'</p>';
            if($now){
                $ref='MOOZ '.$code.' '.$now.' VND';
                echo '<p>QR đối chiếu đơn, không phải mã chuyển khoản. Nội dung: '.h($ref).'</p><div class="qr">'.local_data_qr_svg($ref,'QR đối chiếu đơn').'</div>';
            }
        }
        echo '</details>';
    }else echo '<p>Đơn cũ · Chưa xác minh phương thức · Đợt đầu dự kiến '.money($o['due']).'</p>';
    if(!$admin)return;
    echo '<details class="ops"><summary>Xử lý đơn và lịch sử nội bộ</summary>';
    form('manage');hidden('id',$o['id']);hidden('revision',orderRevision($o,$m));
    echo '<label>Thao tác<select name="op">';
    $options=['note'=>'Ghi chú nội bộ','contact'=>'Gửi vào chat khách'];
    if(!empty($m['closed']))$options['restore']='Khôi phục đơn';
    else{
        if($o['stage']>0)$options['back']='Quay lại bước trước';
        $options+=['cancel'=>'Hủy đơn','reject'=>'Từ chối đơn'];
        if(isset($b))$options+=['deposit'=>'Đã nhận cọc','full'=>'Đã nhận đủ','edit'=>'Chỉnh ship và giá'];
    }
    foreach($options as $k=>$label)echo '<option value="'.$k.'">'.$label.'</option>';
    echo '</select></label>';
    if(isset($b)){
        field('china','Ship Trung → Việt',$b['china'],'number');
        field('local_fee','Ship kho → khách',$b['local_fee'],'number');
        field('adjustment','Điều chỉnh giá (+/− ₫)',$b['adjustment'],'number');
    }
    field('memo','Ghi chú hoặc tin gửi khách','', 'text',false);
    echo '<button>Áp dụng thao tác</button></form>';
    foreach(array_reverse($m['audit']??[]) as [$by,$label,$memo,$stage,$sum,$paid])
        echo '<p>'.h("$by · $label · $memo · Bước $stage · Tổng $sum · Thu $paid").'</p>';
    echo '<a class="btn" href="/admin/?p=orders&amp;code='.h($code).'">Mở bản in</a> <button type="button" class="print">In / lưu PDF</button> <button type="button" class="export">Xuất TXT</button></details>';
}
function accountPage(){
    global $owner,$user;
    if(!$user){echo '<a class="btn" href="/?p=login">Đăng nhập</a>';return;}
    echo '<h1>Hồ sơ · '.h($user['login']).'</h1><a href="/?p=orders">Đơn của tôi</a> · <a href="/?p=links">Báo giá</a><h2>Sổ địa chỉ</h2>';
    $book=metaRow('book:'.$owner);
    foreach(range(0,4) as $i){
        [$name,$phone,$addr]=$book[$i]??['','',''];
        echo '<details><summary>'.($i+1).' · '.($name?h($name.' '.maskPhone($phone)):'Thêm địa chỉ').'</summary>';
        form('address');hidden('slot',$i);field('name','Họ tên',$name);field('phone','Điện thoại',$phone);field('address','Địa chỉ',$addr);
        echo '<button>Lưu địa chỉ</button></form>';
        if($name){form('forget');hidden('slot',$i);echo '<button class="danger">Xóa địa chỉ</button></form>';}
        echo '</details>';
    }
    echo '<h2>Mã khôi phục</h2><p>Tạo trước khi quên mật khẩu. Mã mới thay thế mã cũ và chỉ hiện một lần.</p>';
    form('recovery');field('password','Mật khẩu hiện tại','','password');echo '<button>Tạo mã khôi phục</button></form>';
}
function zaloForm($p){
    echo '<p class="service-note"><strong>Zalo mô phỏng</strong> · Chỉ lưu liên hệ trong chat của shop. Không gửi tin qua Zalo.</p>';
    form('zalo');hidden('id',$p['id']);field('contact','Mã Zalo','');
    echo '<button>Gửi liên hệ cho shop</button></form>';
}
function freightNote($info,$meta=[]){
    global $settings;
    $raw=trim((string)($meta['freight_cny']??''));
    if($raw==='')$raw=trim((string)($info['freight']??''));
    if(in_array($raw,['包邮','免运费'],true))$raw='Miễn phí';
    $raw=preg_replace('/^¥\s*/u','',$raw);
    $text=h($raw?:'Chờ shop xác nhận');
    if(preg_match('/^([0-9]{1,6}(?:[.,][0-9]{1,2})?)\s*(?:CNY|RMB|元|¥)?$/iuD',$raw,$matches)){
        $fen=(int)round((float)str_replace(',','.',$matches[1])*100);
        $text=number_format($fen/100,2,',','.').' CNY ≈ '.money(intdiv($fen*$settings['rate']+50,100));
    }
    echo '<p class="cn-freight">Ship nội địa Trung Quốc · <b>'.$text.'</b><small>Tham khảo, chưa cộng vào tổng đơn.</small></p>';
}
function quoteFacts($p,$meta=[],$showSource=true){
    $info=productFacts($p);
    $missing=[];$facts='';
    foreach(['shop'=>'Shop nguồn','origin'=>'Nơi gửi','moq'=>'MOQ tối thiểu'] as $key=>$label){
        if(($info[$key]??'')==='')$missing[]=$label;
        else $facts.='<div><dt>'.$label.'</dt><dd>'.h(shopText($info[$key],'Đã có dữ liệu gốc · chờ shop dịch')).'</dd></div>';
    }
    freightNote($info,$meta);
    if($facts)echo '<dl class="supplier">'.$facts.'</dl>';
    if($missing)echo '<p class="pending-info">Shop cần xác minh thêm · '.h(implode(', ',$missing)).'</p>';
    if($info['description'])echo '<p>'.h($info['description']).'</p>';
}
function quoteSearch(){
    $q=trim(queryText('keyword'));
    echo '<p>Tìm trong sản phẩm shop đã duyệt. Giá đã gồm phí dịch vụ. Tìm theo tên, shop, thẻ hoặc link. Ship nội địa nguồn chỉ để tham khảo.</p>
        <form method="get" class="search"><input type="hidden" name="p" value="quotes">
        <input aria-label="Từ khóa hoặc link" name="keyword" value="'.h($q).'" placeholder="Từ khóa hoặc link 1688" required><button>Tìm báo giá</button></form>';
    if($q==='')return;
    $link=preg_match('~^https?://~i',$q);
    if($link){
        try{$q=source($q);}catch(DomainException $e){echo '<p>'.h($e->getMessage()).'</p>';return;}
        // Equivalent links discover public listings only. Never attach a price to a BG.
        $identity=listingIdentity($q);
        $rows=[];$related=[];
        foreach(sql('SELECT * FROM mz_products WHERE active=1 ORDER BY id DESC') as $item){
            if(internalDisplayItem($item))continue;
            if($item['source']===$q)$rows[]=$item;
            elseif($identity!==''&&count($related)<20&&listingIdentity($item['source'])===$identity)$related[]=$item;
            if(count($rows)===20)break;
        }
        $rows=array_slice(array_merge($rows,$related),0,20);
    }else{
        $needle=searchKey($q);
        $ranked=[[],[],[],[]];
        foreach(sql('SELECT * FROM mz_products WHERE active=1 ORDER BY id DESC') as $item){
            if(internalDisplayItem($item))continue;
            $name=searchKey(shopText($item['title']));
            $pos=strpos($name,$needle);
            if($pos===false){
                if(count($ranked[3])>=20)continue;
                $info=productFacts($item);
                $shop=searchKey(shopText($info['shop']??''));
                $description=searchKey(shopText($info['description']??''));
                if(!str_contains($shop,$needle)&&!str_contains($description,$needle))continue;
                $rank=3;
            }else $rank=$name===$needle?0:($pos===0?1:2);
            if(count($ranked[$rank])<20)$ranked[$rank][]=$item;
            if(count($ranked[0])===20)break;
        }
        $rows=array_slice(array_merge(...$ranked),0,20);
    }
    if(!$rows)echo '<p class="empty" role="status">Không tìm thấy sản phẩm phù hợp. Chờ báo giá · Chưa có dữ liệu được duyệt. Gửi link bên dưới để shop kiểm tra.</p>';
    foreach($rows as $p){
        echo '<article class="request offer">';
        listing($p);quoteFacts($p);buyForm($p,true);zaloForm($p);
        echo '</article>';
    }
}
function linkRows($admin,$owner,$pending,$q,$asc){
    $rows=sql('SELECT * FROM mz_links '.($admin?'':'WHERE owner=?').' ORDER BY id '.($asc?'ASC':'DESC'),$admin?[]:[$owner]);
    $groups=[];
    foreach($rows as $r){
        $id=$r['id'];$url=$r['url'];$m=metaRow('link:'.$id);
        $p=null;
        if(isset($m['product_id']))$p=sql('SELECT * FROM mz_products WHERE id=?',[$m['product_id']])->fetch();
        $quoted=$p&&$m['expires']>=time()&&($admin||available($p));
        if(!$quoted){
            $p=sql('SELECT * FROM mz_products WHERE '.(usingSqlite()?'':'BINARY ').'source=? '.($admin?'':'AND active=1').' ORDER BY active DESC,id DESC LIMIT 1',[$url])->fetch();
            $quoted=$p&&$p['active'];
        }
        if($p&&sampleTitle($p['title'])){$p=null;$quoted=false;}
        if($pending&&$quoted)continue;
        if($q!==''&&!str_contains(searchKey('BG-'.$id.' '.$url.' '.implode(' ',$m)),searchKey($q)))continue;
        $key=$admin?$url.'|'.(int)$quoted.($quoted?'|'.$p['id']:''):$id;
        if(!isset($groups[$key]))$groups[$key]=['latest'=>$id,'url'=>$url,'product'=>$p,'quoted'=>$quoted,'meta'=>$m,'rows'=>[]];
        $groups[$key]['rows'][]=[$r,$m];
    }
    return array_values($groups);
}
function requestInfo($r,$m,$admin){
    $id=$r['id'];
    echo '<details><summary>BG-'.$id.' · '.h(vietnamTime($r['created'])).' · SL&nbsp;'.(int)($m['qty']??1).'</summary>';
    echo '<p>'.h(implode(' · ',array_filter([$m['client']??'', $admin?($m['phone']??''):maskPhone($m['phone']??''),$m['zalo']??'',$m['model']??'',$m['note']??'']))).'</p>';
    echo '<p>Hạn xử lý: '.h(($m['deadline']??'')?:'Chờ shop xác nhận').'</p>';
    if($admin){
        form('assign');hidden('request',$id);field('staff','Phụ trách',$m['staff']??'','text',false);field('deadline','Hạn xử lý (giờ VN)',$m['deadline']??'','datetime-local',false);
        echo '<button>Lưu phân công</button></form>';
        echo '<a class="btn" href="/admin/?p=products&amp;request='.$id.'&amp;url='.rawurlencode($r['url']).'">Báo riêng BG-'.$id.'</a>';
    }
    echo '</details>';
}
