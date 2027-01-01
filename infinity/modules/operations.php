<?php
if(!defined('MOOZ_ROOT'))exit;
function accountAction($a){
    global $owner,$user,$db;
    if($a==='reset'){
        [$name,$pass]=authInput();
        $db->beginTransaction();
        $u=sql("SELECT * FROM mz_users WHERE login=? AND role='customer'".(usingSqlite()?'':' FOR UPDATE'),[$name])->fetch();
        $proof=$u?metaRow('reset:'.$u['id'],true):[];
        check($proof&&hash_equals($proof['digest'],hash('sha256',val('recovery'))),'Mã khôi phục hoặc tài khoản không đúng.');
        sql('UPDATE mz_users SET hash=? WHERE id=?',[password_hash($pass,PASSWORD_DEFAULT),$u['id']]);
        putMeta('reset:'.$u['id'],[]);commitShop();
        $_SESSION=['message'=>'Đã đổi mật khẩu. Vui lòng đăng nhập lại.'];session_regenerate_id(true);go('/?p=login');
    }
    if($a==='recovery'){
        check($user&&!empty($user['hash'])&&$user['role']==='customer'&&password_verify(val('password'),$user['hash']),'Kiểm tra mật khẩu hiện tại.');
        $proof=bin2hex(random_bytes(20));
        putMeta('reset:'.$user['id'],['digest'=>hash('sha256',$proof)]);
        $_SESSION['message']='Lưu mã khôi phục một lần ở nơi riêng tư: '.$proof;
        go('/?p=account');
    }
    if($a==='address'||$a==='forget'){
        check($user);
        $book=metaRow('book:'.$owner);
        $i=num('slot',0,4);
        if($a==='forget')unset($book[$i]);
        else{
            $row=[val('name',120),val('phone',24),val('address',500)];
            check($row[0]&&$row[2]&&preg_match('/^0\d{9}$/D',$row[1]),'Kiểm tra thông tin người nhận.');
            $book[$i]=$row;
        }
        putMeta('book:'.$owner,$book);go('/?p=account');
    }
    if($a==='zalo'){
        $db->beginTransaction();
        if($user&&!usingSqlite())sql('SELECT id FROM mz_users WHERE id=? FOR UPDATE',[$user['id']])->fetch();
        $p=sql('SELECT * FROM mz_products WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[num('id',1)])->fetch();
        check(available($p));
        $version=verifyOfferVersion($p);
        $merged=isset($_POST['zalo_action']);
        $qty=$merged?num('qty',1,999):(isset($_POST['zalo_qty'])?num('zalo_qty',1,999):minimumQty($p));
        $variant='';
        if(isset($_POST['variant'])){
            $choices=variants($p);
            $index=array_search(val('variant',500),array_map('skuValue',$choices),true);
            check($index!==false);
            $variant=$choices[$index];
        }
        $bgMeta=[];
        if(!empty($_POST['bg'])){
            $state=photoRequest(num('bg',1));
            check($state&&hash_equals($owner,$state[0]['owner'])&&(int)($state[2]['id']??0)===(int)$p['id']);
            $bgMeta=$state[1];
        }
        requireMinimum($p,$qty);
        $contact=val('contact',64);
        $snapshot=['id'=>$p['id'],'title'=>$p['title'],'fen'=>$p['fen'],'unit'=>price($p,$GLOBALS['settings']),
            'terms'=>$GLOBALS['settings'],'version'=>$version,'photo'=>requestPhoto($bgMeta,$p)];
        $meta=['qty'=>$qty,'model'=>val($merged?'line_model':'zalo_model',120),'note'=>val($merged?'line_note':'zalo_note',250),'zalo'=>$contact,
            'client'=>$user['login']??'Khách vãng lai','zalo_snapshot'=>$snapshot,'contact_mode'=>'simulation'];
        if($variant!=='')$meta['variant']=$variant;
        if($meta['model']===$variant)$meta['model']='';
        if($bgMeta)$meta['parent_bg']=(int)$_POST['bg'];
        check(!internalDisplayItem(['title'=>$p['title'].' '.$variant.linePreferences($meta)]));
        $key='zalo:'.hash('sha256',serialize([$owner,$meta]));
        $ref=metaRow($key,true);
        if($ref){
            commitShop();
            $_SESSION['message']='Đã có BG-'.$ref['id'].' · Đã lưu yêu cầu tại shop.';go('/?p=chat');
        }
        $url=$p['source']?:'/?p=detail&id='.$p['id'];
        sql('INSERT INTO mz_links(owner,url) VALUES(?,?)',[$owner,$url]);
        $id=(int)$db->lastInsertId();
        $meta['quote_request_id']=$id;
        if($p['active']){$meta['public_id']=$p['id'];$meta['public_source']=$p['source'];}
        else{
            $grant=metaRow('offer:'.$p['id'].':'.$owner,true);
            $meta['product_id']=$p['id'];$meta['expires']=$grant['expires'];
            $meta['contact_only']=true;
        }
        putMeta('link:'.$id,$meta);
        putMeta($key,['id'=>$id]);
        logCustomer('Zalo mô phỏng · BG-'.$id.' · #'.$p['id'].' × '.$qty.' · '.$snapshot['unit'].' VND');
        $body='BG-'.$id.' · #'.$p['id'].' '.$p['title'].($variant!==''?' · '.$variant:'').linePreferences($meta).' · '.moneyText($snapshot['unit']).' × '.$qty;
        if($qty>1)$body.=' = '.moneyText($snapshot['unit']*$qty);
        sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,0,?)',[$owner,$body]);
        commitShop();
        $_SESSION['message']='BG-'.$id.' · Đã lưu yêu cầu tại shop.';go('/?p=chat');
    }
}
function manageAction($a){
    global $db,$user,$stages;
    if($a==='content')saveContent();
    if($a==='assign'){
        $id=num('request',1);
        check(sql('SELECT id FROM mz_links WHERE id=?',[$id])->fetch());
        $db->beginTransaction();
        $m=metaRow('link:'.$id,true);
        check(($m['staff']??'')!==val('staff',100)||($m['deadline']??'')!==val('deadline',24),'Phân công không thay đổi.');
        $m['staff']=val('staff',100);$m['deadline']=val('deadline',24);
        putMeta('link:'.$id,$m);logAdmin('Phân công BG-'.$id);commitShop();go('/admin/?p=links');
    }
    if(!in_array($a,['advance','manage'],true))return;
    $db->beginTransaction();
    stockWriter();
    $o=sql('SELECT * FROM mz_orders WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[num('id',1)])->fetch();
    check($o);
    $key='order:'.$o['code'];
    $m=metaRow($key,true);
    check(val('revision')===orderRevision($o,$m),'Đơn đã thay đổi, vui lòng tải lại.');
    // Keep real/legacy payment records intact. All new confirmations are simulation events.
    $simulated=(int)($m['simulated_paid']??0);
    $op=$a==='advance'?'next':val('op');
    $labels=['next'=>'Tiến một bước','cancel'=>'Đã hủy','reject'=>'Đã từ chối','deposit'=>'Ghi nhận cọc','full'=>'Ghi nhận đủ','edit'=>'Chỉnh tiền','confirm_shipping'=>'Xác nhận phí vận chuyển','note'=>'Ghi chú nội bộ','contact'=>'Nhắn khách'];
    check(isset($labels[$op])&&($op!=='next'||$a==='advance'),'Không được lùi hoặc bỏ qua bước xử lý.');
    $stage=(int)$o['stage'];
    $total=(int)$o['total'];$due=(int)$o['due'];
    $memo=val('memo',500);
    if($op==='note'||$op==='contact'){
        check($memo!=='','Nhập nội dung.');
        if($op==='contact')sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$o['owner'],$o['code'].' · '.$memo]);
    }else{
        check(empty($m['closed'])&&$stage<6,'Đơn đã dừng hoặc hoàn thành.');
        if($op==='cancel'||$op==='reject'){
            check($stage<5,'Đơn đã giao không thể hủy hoặc từ chối.');
            settleOrderStock($m,$o['code'],true);
            $m['closed']=$labels[$op];
        }elseif($op==='next'){
            check(num('stage',0,5)===$stage,'Bước xử lý không khớp. Tải lại đơn.');
            $stage++;
            if($stage===5)settleOrderStock($m,$o['code'],false);
            $labels[$op]=$stages[$stage];
        }
        else{
            check(isset($m['bill']),'Đơn cũ chưa có bảng giá tách khoản. Hãy đối soát trước.');
            $b=$m['bill'];
            if($op==='edit'||$op==='confirm_shipping'){
                $oldFees=[(int)$b['china'],(int)$b['local_fee'],(int)$b['adjustment']];
                $correction=$op==='confirm_shipping'&&!empty($m['shipping_confirmed']);
                if($op==='edit'){
                    check($memo!=='','Cần ghi lý do chỉnh tiền.');
                    $b['adjustment']=num('adjustment',-10000000,10000000);
                }
                $china=num('china');$local=num('local_fee');
                if($op==='edit'&&!empty($m['shipping_confirmed']))
                    check($china!==(int)$b['china']||$local!==(int)$b['local_fee']||$b['adjustment']!==(int)$m['bill']['adjustment'],'Số tiền không thay đổi.');
                if($correction){
                    check($china!==(int)$b['china']||$local!==(int)$b['local_fee'],'Phí vận chuyển đã xác nhận.');
                    check($memo!=='','Cần ghi lý do chỉnh phí vận chuyển đã xác nhận.');
                    $labels[$op]='Chỉnh phí vận chuyển';
                }
                $b['china']=$china;$b['local_fee']=$local;
                $m['shipping_confirmed']=true;
                $total=$b['base']+$b['service']+($b['shop_fee']??0)+$b['china']+$b['local_fee']+$b['adjustment'];
                check($total>0&&$total>=max($m['paid'],$simulated),'Tổng mới không hợp lệ.');
                $m['bill']=$b;$due=dueNow($m['payment_method'],$total,depositFor($total,$b));
            }else{
                $paid=$op==='full'?$total:depositFor($total,$b);
                check(empty($m['paid']),'Đơn cũ đã có khoản thu. Không trộn với mô phỏng.');
                check($paid>$simulated,'Khoản này đã được ghi nhận.');
                $m['payment_mode']='simulation';$m['simulated_paid']=$paid;
                $labels[$op].=' · mô phỏng';
            }
        }
    }
    $details=' · Bước '.($stage+1).'/'.count($stages).' · Tổng '.$total.' VND';
    $summary=isset($m['bill'],$m['payment_method'])?planAmounts($m['payment_method'],$m['bill'],$total,$due,$m['paid']??0):'';
    if(in_array($op,['edit','confirm_shipping'],true)){
        $details.=' · Trước (Trung Việt / giao khách / điều chỉnh) '.implode(' / ',$oldFees);
        $details.=' · Ship '.$china.' + '.$local.' · Điều chỉnh '.$b['adjustment'];
        sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$o['owner'],$o['code'].' · Đã xác nhận phí vận chuyển · Tổng '.moneyText($total).' · '.$summary]);
    }
    if(in_array($op,['next','cancel','reject'],true)){
        $status=$m['closed']??$stages[$stage];
        $details.=' · '.$status;
        sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$o['owner'],$o['code'].' · '.$status]);
    }
    if(in_array($op,['deposit','full'],true))$details.=' · '.$m['simulated_paid'].' VND';
    if($op==='confirm_shipping')$details.=' · mô phỏng';
    if(in_array($op,['edit','confirm_shipping','deposit','full'],true))$details.=' · '.$summary;
    if($op==='edit'||($op==='confirm_shipping'&&$memo!==''))$details.=' · Lý do: '.$memo;
    $m['audit'][]=[auditStamp(),$labels[$op],$memo,$stage,$total,$m['simulated_paid']??$m['paid']??null];
    sql('UPDATE mz_orders SET stage=?,total=?,due=? WHERE id=?',[$stage,$total,$due,$o['id']]);
    putMeta($key,$m);logAdmin($labels[$op].' · '.$o['code'].$details);commitShop();
    $_SESSION['message']='Đã cập nhật '.$o['code'].' · '.$labels[$op];
    go('/admin/?p=orders&code='.$o['code']);
}
function orderRevision($o,$m){return hash('sha256',json_encode([$o,$m]));}
function available($p){
    global $owner,$db;
    if(!$p||internalDisplayItem($p))return false;
    if($p['active'])return true;
    $grant=metaRow('offer:'.$p['id'].':'.$owner,$db->inTransaction());
    return $grant&&$grant['expires']>=time()&&hash_equals($grant['product'],hash('sha256',json_encode($p)));
}
function sendOffer($id,$pid,$link){
    $r=sql('SELECT * FROM mz_links WHERE id=?',[$id])->fetch();
    check($r&&$link!=='','Cần link nguồn cho báo giá.');
    $p=sql('SELECT * FROM mz_products WHERE id=?',[$pid])->fetch();
    $m=metaRow('link:'.$id,true);
    check(!empty($m['query'])||source($r['url'])===$link,'Link phải khớp yêu cầu gốc.');
    check(empty($m['rejected_at']),'BG đã từ chối.');
    if(isset($m['matched_photo'])&&$m['matched_photo']===($m['request_photo']??'')
        &&(listingIdentity($r['url'])!==listingIdentity($link)||requestPhoto([],$p)!==''))
        unset($m['request_photo'],$m['photo_by'],$m['matched_photo']);
    $m['offer_source']=$link;
    // Replacing this request also invalidates its previous private price in open carts.
    if(empty($m['contact_only'])&&isset($m['product_id'])&&(int)$m['product_id']!==$pid){
        $key='offer:'.$m['product_id'].':'.$r['owner'];
        $previous=metaRow($key,true);
        if($previous){
            $previous['expires']=0;
            putMeta($key,$previous);
        }
    }
    unset($m['contact_only'],$m['draft_id']);
    $expires=time()+num('hours',1,720)*3600;
    $m['product_id']=$pid;$m['expires']=$expires;$m['quote_request_id']=$id;
    putMeta('link:'.$id,$m);
    putMeta('offer:'.$pid.':'.$r['owner'],['request'=>$id,'expires'=>$expires,'product'=>hash('sha256',json_encode($p))]);
    sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$r['owner'],'BG-'.$id.' đã có báo giá. Mở Dán link để xem '.$p['title'].'.']);
}

// Refresh only grants that still match the unmodified offer and have not expired.
function syncOfferPhoto($before,$after){
    if(!$before||!$after||$after['active']||$before['photo']===$after['photo'])return;
    $previous=$after;
    $previous['photo']=$before['photo'];
    if($previous!==$before)return;
    $digest=hash('sha256',json_encode($before));
    $keys=sql('SELECT k FROM mz_meta WHERE k LIKE ?', ['offer:'.$before['id'].':%'])->fetchAll(PDO::FETCH_COLUMN);
    foreach($keys as $key){
        $grant=metaRow($key,true);
        if(($grant['expires']??0)<time()||!hash_equals($digest,$grant['product']??''))continue;
        $grant['product']=hash('sha256',json_encode($after));
        putMeta($key,$grant);
    }
}
