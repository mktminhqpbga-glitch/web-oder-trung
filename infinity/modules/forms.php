<?php
if(!defined('MOOZ_ROOT'))exit;
function checkoutPlans($total,$deposit,$bill,$blocked=false){
    echo '<p class="deposit-example">Nếu đặt cọc '.money($deposit).' · Còn lại sau cọc '.money($total-$deposit).'</p>';
    $_SESSION['checkout']??=bin2hex(random_bytes(20));
    echo '<aside class="guide"><strong>Phương thức thanh toán</strong><span>Chốt đơn chỉ gửi yêu cầu, không trừ tiền.</span></aside>';
    echo '<label>Phương thức thanh toán<select name="plan" size="3" aria-describedby="plan-help">';
    foreach(['later'=>'Trả sau khi nhận','deposit'=>'Đặt cọc '.$bill['deposit'].'%','full'=>'Trả đủ 100%'] as $k=>$label)
        echo '<option value="'.$k.'" '.(submitted('plan','later')===$k?'selected':'').'>'.$label.'</option>';
    echo '</select></label><small id="plan-help">Chọn một phương thức để xem số tiền dự kiến. Chỉ tạo đơn khi bấm Chốt đơn. Thanh toán mô phỏng · Đã thu thực tế 0 ₫.</small>';
    foreach(['later','deposit','full'] as $k){
        $now=dueNow($k,$total,$deposit);
        echo '<div class="plan-breakdown" aria-live="polite" data-plan="'.$k.'"><strong>'.h(planText($k,$bill)).'</strong><div>Đợt đầu dự kiến '.money($now).'</div><div>Còn lại khi nhận '.money($total-$now).'</div><small>Thực thu 0đ · Phí vận chuyển có thể thay đổi sau xác nhận.</small></div>';
    }
    echo '<button '.($blocked?'disabled':'').' name="confirm_order" value="'.h($_SESSION['checkout']).'">Chốt đơn</button></form>';
}
function orderTools($o,$m){
    global $admin;
    $code=$o['code'];
    $terminal=!empty($m['closed'])||$o['stage']>=6;
    if($terminal&&!$admin){
        if(isset($m['bill'])){
            echo '<details class="payment"><summary>Chi tiết số tiền đã lưu</summary>';
            billView($m['bill'],$o['total']);
            echo '</details>';
        }
        return;
    }
    if(isset($m['payment_method'])){
        $b=$m['bill'];$mode=$m['payment_method'];
        $simulation=($m['payment_mode']??'')==='simulation';
        $received=$simulation?($m['simulated_paid']??0):$m['paid'];
        $left=$o['total']-$received;
        if(!$terminal)echo '<p>'.(!empty($m['shipping_confirmed'])?'Đã xác nhận phí vận chuyển':'Phí vận chuyển chờ xác nhận').'</p>';
        foreach(array_unique($m['bg_codes']??[]) as $bg)echo '<a class="link-action" href="?p=links&amp;q=BG-'.(int)$bg.'">BG-'.(int)$bg.'</a> ';
        if(!$admin&&$simulation){
            echo '<p><strong>'.h(['deposit'=>'Đặt cọc '.$b['deposit'].'%','later'=>'Trả sau','full'=>'Trả đủ 100%'][$mode]).'</strong> · Số tiền dự kiến. Shop không thu tiền tại đây.</p>';
            echo '<p class="payment-breakdown"><span>Đợt đầu '.money($o['due']).'</span> <span>Còn lại theo phương thức đã chọn '.money($o['total']-$o['due']).'</span></p>';
        }elseif($simulation){
            echo '<p class="payment-breakdown"><span>'.preg_replace('/ · (?=Đợt đầu |Còn lại theo kế hoạch |Thực thu )/u','</span> <span>',h(planAmounts($mode,$b,$o['total'],$o['due'],$m['paid']??0))).'</span></p>';
            echo '<p>Thanh toán mô phỏng · '.($left===0?'Đã nhận đủ':'Đã ghi nhận').' '.money($received).' · Không thu tiền thật</p>';
        }else{
            echo '<p><strong>'.h(planText($mode,$b)).'</strong> · '.($left===0?'Đã nhận đủ':($received?'Đã nhận một phần':'Chưa thu')).($simulation?' · Thanh toán mô phỏng, không thu tiền thật':' · Dữ liệu cũ, chưa xác minh').'</p>';
            echo '<p>Đợt đầu '.money($o['due']).' · Đã ghi nhận'.($simulation?' mô phỏng':'').' '.money($received).' · Còn lại'.($simulation?' mô phỏng':'').' '.money($left).'</p>';
        }
        if(!$admin&&$simulation)echo '<p class="actual-paid">Thực thu <strong>'.money($m['paid']??0).'</strong> · Thanh toán mô phỏng</p>';
        echo '<details class="payment" '.(queryText('code')?'open':'').'><summary>Chi tiết tiền và hướng dẫn</summary>';
        billView($b,$o['total']);
        $now=(!$admin&&$simulation)?$o['due']:max(0,$o['due']-$received);
        if(!$terminal){
            if(!$simulation)echo '<p>Trả ngay '.money($now).' · Còn lại khi nhận '.money($left-$now).'</p>';
            if($now){
                $ref='MOOZ '.$code.' '.$now.' VND';
                echo '<p>QR đối chiếu đơn, không phải mã chuyển khoản. Nội dung: '.h($ref).'</p><div class="qr">'.local_data_qr_svg($ref,'QR đối chiếu đơn').'</div>';
            }
        }
        echo '</details>';
    }else echo '<p>Đơn cũ · Chưa xác minh phương thức · Đợt đầu dự kiến '.money($o['due']).'</p>';
    if(!$admin||!$GLOBALS['canOperate'])return;
    $retry=submitted('action')==='manage'&&submitted('id')===(string)$o['id'];
    echo '<details class="ops" '.($retry?'open':'').' data-shipping-confirmed="'.(!empty($m['shipping_confirmed'])?'1':'0').'"><summary>Xử lý đơn và lịch sử nội bộ</summary>';
    form('manage');hidden('id',$o['id']);hidden('revision',orderRevision($o,$m));
    echo '<label>Thao tác<select name="op">';
    $options=['note'=>'Ghi chú nội bộ'];
    if($GLOBALS['rootAdmin'])$options['contact']='Gửi vào chat khách';
    if(!$terminal&&$GLOBALS['rootAdmin']){
        if($o['stage']<5)$options+=['cancel'=>'Hủy đơn','reject'=>'Từ chối đơn'];
        if(isset($b))$options+=['deposit'=>'Đã nhận cọc · mô phỏng','full'=>'Đã nhận đủ · mô phỏng','edit'=>'Chỉnh ship và giá','confirm_shipping'=>'Xác nhận phí vận chuyển'];
    }
    foreach($options as $k=>$label)echo '<option value="'.$k.'" '.($retry&&submitted('op')===$k?'selected':'').'>'.$label.'</option>';
    echo '</select></label>';
    echo '<p class="op-note" aria-live="polite">Chọn thao tác để xem hướng dẫn. Chỉ tin gửi qua chat mới chuyển nội dung ghi chú đến khách.</p>';
    if(!$terminal&&$GLOBALS['rootAdmin']&&isset($b)){
        field('china','Ship Trung → Việt',$retry?submitted('china'):$b['china'],'number');
        field('local_fee','Ship kho → khách',$retry?submitted('local_fee'):$b['local_fee'],'number');
        field('adjustment','Điều chỉnh giá (+/− ₫)',$retry?submitted('adjustment'):$b['adjustment'],'number');
    }
    field('memo','Ghi chú hoặc tin gửi khách',$retry?submitted('memo'):'', 'text',false);
    echo '<button>Áp dụng thao tác</button></form>';
    if(isset($mode))echo '<h3>Lịch sử · '.h(planText($mode,$b)).'</h3>';
    foreach(array_reverse($m['audit']??[]) as [$by,$label,$memo,$stage,$sum,$paid]){
        echo '<p class="audit-entry"><strong>'.h($label).'</strong> · '.h($by);
        if($memo!=='')echo '<br>Ghi chú · '.h($memo);
        echo '<br>Bước '.((int)$stage+1).'/'.count($GLOBALS['stages']).' · Tổng '.money($sum);
        if($paid!==null)echo '<br>'.(!empty($simulation)?'Ghi nhận mô phỏng':'Ghi nhận cũ').' · '.money($paid);
        if(!empty($simulation))echo ' · Thực thu '.money($m['paid']??0);
        echo '</p>';
    }
    echo '<a class="btn" href="/admin/?p=orders&amp;code='.h($code).'">Mở bản in</a> <button type="button" class="print">In / lưu PDF</button> <button type="button" class="export">Xuất TXT</button></details>';
}
function accountPage(){
    global $owner,$user;
    if(!$user){echo '<a class="btn" href="/?p=login">Đăng nhập</a>';return;}
    echo '<h1>Hồ sơ · '.h($user['login']).'</h1><nav class="profile-actions" aria-label="Hồ sơ"><a href="/?p=orders">Đơn của tôi</a><a href="/?p=links">Báo giá</a></nav><h2>Sổ địa chỉ</h2><div class="address-book">';
    $book=metaRow('book:'.$owner);
    foreach(range(0,4) as $i){
        [$name,$phone,$addr]=$book[$i]??['','',''];
        echo '<details><summary>'.($i+1).' · '.($name?h($name.' '.maskPhone($phone)):'Thêm địa chỉ').'</summary>';
        form('address');hidden('slot',$i);field('name','Họ tên',$name);field('phone','Điện thoại',$phone);field('address','Địa chỉ',$addr);
        echo '<button>Lưu địa chỉ</button></form>';
        if($name){form('forget');hidden('slot',$i);echo '<button class="danger">Xóa địa chỉ</button></form>';}
        echo '</details>';
    }
    echo '</div><h2>Mã khôi phục</h2><p>Tạo trước khi quên mật khẩu. Mã mới thay thế mã cũ và chỉ hiện một lần.</p>';
    form('recovery');field('password','Mật khẩu hiện tại','','password');echo '<button>Tạo mã khôi phục</button></form>';
}
function zaloForm($p){
    if(empty($GLOBALS['admin']))return; // Legacy hook. Buyer actions share buyForm.
    echo '<p class="service-note"><strong>Zalo mô phỏng</strong> · Chỉ lưu yêu cầu và liên hệ trong shop. Không gửi tin qua Zalo.</p>';
    form('zalo');hidden('id',$p['id']);hidden('offer_version',offerVersion($p));
    field('contact','Zalo mô phỏng · Không nhập số thật','','text',false);
    field('zalo_qty','Số lượng liên hệ',minimumQty($p),'number');
    field('zalo_model','Mẫu liên hệ','','text',false);
    field('zalo_note','Ghi chú liên hệ','','text',false);
    echo '<button>Gửi liên hệ cho shop</button></form>';
}
function freightNote($info,$meta=[]){
    global $settings;
    $raw=trim((string)($meta['freight_cny']??''));
    if($raw==='')$raw=trim((string)($info['freight']??''));
    if(in_array($raw,['包邮','免运费'],true))$raw='Miễn phí';
    $raw=preg_replace('/^¥\s*/u','',$raw);
    if(empty($GLOBALS['admin'])&&($raw===''||preg_match('/chờ shop|mô phỏng|nội bộ|\p{sc=Han}/iu',$raw)))return;
    $text=h($raw!==''?$raw:'Chờ shop xác nhận');
    if(preg_match('/^([0-9]{1,6}(?:[.,][0-9]{1,2})?)\s*(?:CNY|RMB|元|¥)?$/iuD',$raw,$matches)){
        $fen=(int)round((float)str_replace(',','.',$matches[1])*100);
        $text=number_format($fen/100,2,',','.').' CNY ≈ '.money(intdiv($fen*$settings['rate']+50,100));
    }
    if(preg_match('/^(?:[0-9]+(?:[.,][0-9]+)?(?:\s*(?:CNY|RMB|元|¥))?|Miễn phí)$/iuD',$raw))$text='Đã xác nhận · '.$text;
    echo '<p class="cn-freight">Ship nội địa Trung Quốc · <b>'.$text.'</b><small>Tham khảo, chưa cộng vào tổng đơn.</small></p>';
}
function quoteFacts($p,$meta=[],$showSource=true){
    $info=productFacts($p);
    $missing=[];$facts='';
    $confirmed=metaRow('shop-confirm:'.$p['id']);
    if(($confirmed['revision']??'')===shopRevision($p,$info))echo '<p role="status">Đã xác nhận shop</p>';
    elseif(!empty($GLOBALS['admin']))echo '<p>Shop chờ xác nhận</p>';
    foreach(['shop'=>'Shop nguồn','origin'=>'Nơi gửi','moq'=>'MOQ tối thiểu'] as $key=>$label){
        if(!empty($info[$key.'_vi']))$info[$key]=$info[$key.'_vi'];
        if(($info[$key]??'')==='')$missing[]=$label;
        else{
            if(empty($GLOBALS['admin'])&&preg_match('/\p{sc=Han}|chờ shop|mô phỏng|nội bộ/iu',$info[$key]))continue;
            $text=shopText($info[$key]);
            $facts.='<div><dt>'.$label.'</dt><dd>'.h($text).'</dd></div>';
        }
    }
    freightNote($info,$meta);
    if($facts)echo '<dl class="supplier">'.$facts.'</dl>';
    if($missing&&!empty($GLOBALS['admin']))echo '<p class="pending-info">Shop cần xác minh thêm · '.h(implode(', ',$missing)).'</p>';
    if($info['description']&&(!empty($GLOBALS['admin'])||!preg_match('/chờ shop|mô phỏng|nội bộ|\p{sc=Han}|https?:/iu',$info['description'])))echo '<p>'.h($info['description']).'</p>';
}
// Navigation only. Examples carry no commercial IDs, prices or purchase controls.
function quoteExamples(){
    echo '<section id="example-quotes"><h2>Bạn chưa có báo giá</h2>';
    echo '<article><h3>Ví dụ · Tìm theo tên</h3><p>Kẹp cáp màu trắng, 3 chiếc</p><a class="link-action" href="/?p=quotes&amp;keyword='.rawurlencode('Kẹp cáp').'">Tìm Kẹp cáp</a></article>';
    echo '<article><h3>Ví dụ · Hỏi theo link</h3><p>Túi vải quai dài, 2 chiếc. Dán link và ghi màu bạn cần.</p><a class="link-action" href="#request-entry">Dán link của bạn</a></article></section>';
}
function quoteSearch(){
    $q=trim(queryText('keyword'));
    echo '<p>Tìm trong sản phẩm shop đã duyệt. Giá đã gồm phí dịch vụ. Tìm theo tên, shop, thẻ hoặc link. Ship nội địa nguồn chỉ để tham khảo.</p>
        <form method="get" class="search"><input type="hidden" name="p" value="quotes">
        <input aria-label="Từ khóa hoặc link" name="keyword" value="'.h($q).'" placeholder="Từ khóa hoặc link 1688" required><button>Tìm báo giá</button></form>';
    if($q===''||bgNumber($q))return;
    $link=preg_match('~^https?://~i',$q);
    if($link){
        try{$q=source($q);}catch(DomainException $e){echo '<p>'.h($e->getMessage()).'</p>';return;}
        // Equivalent links discover public listings only. Never attach a price to a BG.
        $identity=listingIdentity($q);
        $rows=[];$related=[];
        foreach(sql('SELECT * FROM mz_products WHERE active=1 ORDER BY id DESC') as $item){
            if(internalDisplayItem($item))continue;
            if($item['source']===$q)$rows[]=$item;
            elseif($identity!==''&&count($related)<30&&listingIdentity($item['source'])===$identity)$related[]=$item;
            if(count($rows)===30)break;
        }
        $rows=array_slice(array_merge($rows,$related),0,30);
    }else{
        $needle=searchKey($q);
        $ranked=[[],[],[],[]];
        foreach(sql('SELECT * FROM mz_products WHERE active=1 ORDER BY id DESC') as $item){
            if(internalDisplayItem($item))continue;
            $name=searchKey(shopText($item['title']));
            $pos=strpos($name,$needle);
            if($pos===false){
                if(count($ranked[3])>=30)continue;
                $info=productFacts($item);
                $shop=searchKey(shopText($info['shop_vi']??$info['shop']??''));
                $description=searchKey(shopText($info['description']??''));
                if(!str_contains($shop,$needle)&&!str_contains($description,$needle)&&!str_contains(searchKey(shopText($info['tags']??'')),$needle))continue;
                $rank=3;
            }else $rank=$name===$needle?0:($pos===0?1:2);
            if(count($ranked[$rank])<30)$ranked[$rank][]=$item;
            if(count($ranked[0])===30)break;
        }
        $rows=array_slice(array_merge(...$ranked),0,30);
    }
    if(!$rows)echo '<p class="empty" role="status">Không tìm thấy sản phẩm phù hợp. Chờ báo giá · Chưa có dữ liệu được duyệt. Gửi link bên dưới để shop kiểm tra.</p>';
    foreach($rows as $p){
        echo '<article class="request offer">';
        listing($p);quoteFacts($p);buyForm($p,true);
        echo '</article>';
    }
}
function bgNumber($text){
    return preg_match('/^BG[- ]?0*([1-9][0-9]{0,17})$/iD',trim($text),$match)?(int)$match[1]:0;
}
function linkRows($admin,$owner,$pending,$q,$asc){
    $filters=$admin?[]:['owner=?'];$args=$admin?[]:[$owner];
    if($number=bgNumber($q)){$filters[]='id=?';$args[]=$number;$q='';}
    elseif(!$admin&&$q!=='')return [];
    $rows=sql('SELECT * FROM mz_links '.($filters?'WHERE '.implode(' AND ',$filters):'').' ORDER BY id '.($asc?'ASC':'DESC'),$args);
    $groups=[];
    foreach($rows as $r){
        $id=$r['id'];$url=$r['url'];$m=metaRow('link:'.$id);
        $p=null;
        if(isset($m['product_id']))$p=sql('SELECT * FROM mz_products WHERE id=?',[$m['product_id']])->fetch();
        $quoted=$p&&$m['expires']>=time()&&($admin||available($p));
        if($quoted&&$admin&&!$p['active']){
            $grant=metaRow('offer:'.$p['id'].':'.$r['owner']);
            $quoted=($grant['expires']??0)>=time()&&hash_equals($grant['product']??'',hash('sha256',json_encode($p)));
        }
        if(!$quoted&&!empty($m['public_id'])){
            $p=sql('SELECT * FROM mz_products WHERE id=? AND active=1',[$m['public_id']])->fetch();
            $quoted=$p&&$p['source']===$m['public_source']&&!internalDisplayItem($p);
        }
        if(!$quoted){
            $p=sql('SELECT * FROM mz_products WHERE '.(usingSqlite()?'':'BINARY ').'source=? '.($admin?'':'AND active=1').' ORDER BY active DESC,id DESC LIMIT 1',[$url])->fetch();
            $quoted=$p&&$p['active'];
        }
        if($admin&&!$quoted&&!empty($m['draft_id']))$p=sql('SELECT * FROM mz_products WHERE id=?',[$m['draft_id']])->fetch();
        if($p&&internalDisplayItem($p)){$p=null;$quoted=false;}
        if(!empty($m['rejected_at'])){$quoted=false;$p=null;if($pending)continue;}
        if($pending&&$quoted)continue;
        if($q!==''&&!str_contains(searchKey('BG-'.$id.' '.$url.' '.implode(' ',array_filter($m,'is_scalar'))),searchKey($q)))continue;
        $key=$admin&&!isset($m['rejected_at'])?$url.'|'.(int)$quoted.($quoted?'|'.$p['id']:''):$id;
        if(!isset($groups[$key]))$groups[$key]=['latest'=>$id,'url'=>$url,'product'=>$p,'quoted'=>$quoted,'meta'=>$m,'rows'=>[]];
        $groups[$key]['rows'][]=[$r,$m];
    }
    return array_values($groups);
}
function requestInfo($r,$m,$admin){
    $id=$r['id'];
    if(!$admin)echo '<a class="link-action" href="/?p=links&amp;q=BG-'.(int)$id.'">BG-'.(int)$id.'</a>';
    echo '<details><summary>BG-'.$id.' · '.h(vietnamTime($r['created'])).' · SL&nbsp;'.(int)($m['qty']??1).'</summary>';
    echo '<p>'.h(implode(' · ',array_filter([$m['client']??'', $admin?($m['phone']??''):maskPhone($m['phone']??''),$admin?($m['zalo']??''):'',$m['variant']??'',$m['model']??'',$m['note']??'']))).'</p>';
    if(!empty($m['query']))echo '<p>Từ khóa: '.h($m['query']).'</p>';
    if($admin&&isset($m['zalo_snapshot'])){
        $snap=$m['zalo_snapshot'];
        if(!internalDisplayItem($snap))echo '<p>Zalo mô phỏng · '.h($snap['title']).' × '.(int)$m['qty'].' · '.money($snap['unit']*$m['qty']).'</p>';
    }elseif($admin&&!empty($m['zalo']))echo '<p>Zalo mô phỏng · Không gửi tin.</p>';
    if(!empty($m['deadline']))echo '<p>Hạn xử lý: '.h($m['deadline']).'</p>';
    if($admin){
        if(!empty($m['rejected_at'])){
            echo '<p>'.h($m['rejected_by'].' · '.$m['reject_reason']).'</p></details>';
            return;
        }
        form('assign');hidden('request',$id);field('staff','Phụ trách',$m['staff']??'','text',false);field('deadline','Hạn xử lý (giờ VN)',$m['deadline']??'','datetime-local',false);
        echo '<button>Lưu phân công</button></form>';
        echo '<a class="btn" href="/admin/?p=products&amp;request='.$id.'&amp;url='.rawurlencode(sourceCandidate($r['url'])?$r['url']:'').'">Báo riêng BG-'.$id.'</a>';
    }
    echo '</details>';
}

function quoteUnitNote($p){
    global $settings;
    echo '<span class="price-note">Đơn giá mỗi sản phẩm · '.number_format(sellingFen($p)/100,2,',','.').' CNY · Đã gồm phí '.$settings['fee'].'%</span>';
}
