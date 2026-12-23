<?php
if(!defined('MOOZ_ROOT'))exit;
function checkoutPlans($total,$deposit,$bill){
    echo '<p class="deposit-example">Nếu đặt cọc '.money($deposit).' · Còn lại sau cọc '.money($total-$deposit).'</p>';
    $_SESSION['checkout']??=bin2hex(random_bytes(20));
    echo '<label>Thanh toán giả lập<select name="plan">';
    foreach(['later'=>'Trả sau khi nhận','deposit'=>'Đặt cọc '.$bill['deposit'].'%','full'=>'Trả đủ 100%'] as $k=>$label)
        echo '<option value="'.$k.'" '.(submitted('plan','later')===$k?'selected':'').'>'.$label.'</option>';
    echo '</select></label>';
    foreach(['later','deposit','full'] as $k){
        $now=dueNow($k,$total,$deposit);
        echo '<p data-plan="'.$k.'">'.h(planText($k,$bill)).'<br>Phải trả ngay '.money($now).' · Còn lại '.money($total-$now).'</p>';
    }
    echo '<button name="confirm_order" value="'.h($_SESSION['checkout']).'">Chốt đơn</button></form>';
}
function orderTools($o,$m){
    global $admin;
    $code=$o['code'];
    if(isset($m['payment_method'])){
        $b=$m['bill'];$mode=$m['payment_method'];
        $left=$o['total']-$m['paid'];
        echo '<p><strong>'.h(planText($mode,$b)).'</strong> · '.($left===0?'Đã nhận đủ':($m['paid']?'Đã nhận một phần':'Chưa thu')).' (giả lập)</p>';
        echo '<p>Đợt đầu '.money($o['due']).' · Đã ghi nhận '.money($m['paid']).' · Dư nợ '.money($left).'</p>';
        echo '<details class="payment" '.(queryText('code')?'open':'').'><summary>Chi tiết tiền và hướng dẫn</summary>';
        billView($b,$o['total']);
        $now=max(0,$o['due']-$m['paid']);
        if(empty($m['closed'])){
            echo '<p>Trả ngay '.money($now).' · Còn lại khi nhận '.money($left-$now).'</p>';
            if($now){
                $ref='TEST MOOZ '.$code.' '.$now.' VND';
                echo '<p>QR mô phỏng · Không chuyển tiền. Nội dung: '.h($ref).'</p><div class="qr">'.local_data_qr_svg($ref,'QR thử nghiệm').'</div>';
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
        if(isset($b))$options+=['deposit'=>'Đã nhận cọc thử','full'=>'Đã nhận đủ thử','edit'=>'Chỉnh ship và giá'];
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
        if($name){form('forget');hidden('slot',$i);echo '<button>Xóa địa chỉ</button></form>';}
        echo '</details>';
    }
    echo '<h2>Mã khôi phục</h2><p>Tạo trước khi quên mật khẩu. Mã mới thay thế mã cũ và chỉ hiện một lần.</p>';
    form('recovery');field('password','Mật khẩu hiện tại','','password');echo '<button>Tạo mã khôi phục</button></form>';
}
function zaloForm($p){
    form('zalo');hidden('id',$p['id']);field('contact','Mã Zalo giả lập','ZALO-TEST');
    echo '<button>Gửi Zalo giả lập</button></form>';
}
function freightNote($info,$meta=[]){
    global $settings;
    $raw=trim($meta['freight_cny']??($info['freight']??''));
    $text=h($raw?:'Chờ shop xác nhận');
    if(preg_match('/^([0-9]{1,6}(?:[.,][0-9]{1,2})?)\s*(?:CNY|元|¥)?$/iuD',$raw,$matches)){
        $fen=(int)round((float)str_replace(',','.',$matches[1])*100);
        $text=number_format($fen/100,2,',','.').' CNY ≈ '.money(intdiv($fen*$settings['rate']+50,100));
    }
    echo '<p class="cn-freight">Ship nội địa Trung Quốc · <b>'.$text.'</b><small>Tham khảo, chưa cộng vào tổng đơn.</small></p>';
}
function quoteFacts($p,$meta=[],$showSource=true){
    $info=metaRow('product:'.$p['id']);
    $missing=[];$facts='';
    foreach(['shop'=>'Shop nguồn','origin'=>'Nơi gửi','moq'=>'MOQ tối thiểu'] as $key=>$label){
        if(($info[$key]??'')==='')$missing[]=$label;
        else $facts.='<div><dt>'.$label.'</dt><dd>'.h($info[$key]).'</dd></div>';
    }
    freightNote($info,$meta);
    if($facts)echo '<dl class="supplier">'.$facts.'</dl>';
    if($missing)echo '<p class="pending-info">Shop cần xác minh thêm · '.h(implode(', ',$missing)).'</p>';
    if($showSource&&$p['source'])echo '<a class="link-action" rel="noreferrer" target="_blank" href="'.h($p['source']).'">Xem nguồn sản phẩm →</a>';
    if($p['description'])echo '<p>'.h($p['description']).'</p>';
}
function quoteSearch(){
    $q=queryText('keyword');
    echo '<p>Tìm trong sản phẩm shop đã duyệt hoặc mở kết quả trên 1688. Giá đã gồm phí dịch vụ.</p>
        <form method="get" class="search"><input type="hidden" name="p" value="quotes">
        <input aria-label="Từ khóa hoặc link" name="keyword" value="'.h($q).'" placeholder="Từ khóa hoặc link 1688" required><button>Tìm báo giá</button></form>';
    if(!$q)return;
    $link=preg_match('~^https?://~i',$q);
    if($link){
        try{$q=source($q);}catch(DomainException $e){echo '<p>'.h($e->getMessage()).'</p>';return;}
        $rows=sql('SELECT * FROM mz_products WHERE active=1 AND '.(usingSqlite()?'':'BINARY ').'source=? ORDER BY id DESC LIMIT 20',[$q])->fetchAll();
    }else{
        echo '<a class="link-action" rel="noreferrer" target="_blank" href="https://s.1688.com/selloffer/offer_search.htm?keywords='.rawurlencode($q).'">Mở tìm kiếm trên 1688 →</a>';
        $rows=sql('SELECT * FROM mz_products WHERE active=1 AND '.textMatch('title').' ORDER BY id DESC LIMIT 20',[searchTerm($q)])->fetchAll();
    }
    if(!$rows)echo '<p>Chờ báo giá · Chưa có dữ liệu được duyệt. Gửi link bên dưới để shop kiểm tra.</p>';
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
