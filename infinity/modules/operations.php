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
        $p=sql('SELECT * FROM mz_products WHERE id=?',[num('id',1)])->fetch();
        check(available($p));
        $body='Zalo · '.val('contact',64).' · #'.$p['id'].' '.$p['title'].' · '.moneyText(price($p,$GLOBALS['settings']));
        sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,0,?)',[$owner,$body]);
        $_SESSION['message']='Đã gửi thông tin liên hệ vào chat của shop.';go('/?p=chat');
    }
}
function manageAction($a){
    global $db,$user;
    if($a==='content')saveContent();
    if($a==='assign'){
        $id=num('request',1);
        check(sql('SELECT id FROM mz_links WHERE id=?',[$id])->fetch());
        $db->beginTransaction();
        $m=metaRow('link:'.$id,true);
        $m['staff']=val('staff',100);$m['deadline']=val('deadline',24);
        putMeta('link:'.$id,$m);commitShop();go('/admin/?p=links');
    }
    if(!in_array($a,['advance','manage'],true))return;
    $db->beginTransaction();
    $o=sql('SELECT * FROM mz_orders WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[num('id',1)])->fetch();
    check($o);
    $key='order:'.$o['code'];
    $m=metaRow($key,true);
    check(val('revision')===orderRevision($o,$m),'Đơn đã thay đổi, vui lòng tải lại.');
    $op=$a==='advance'?'next':val('op');
    $labels=['next'=>'Tiến một bước','back'=>'Lùi một bước','cancel'=>'Đã hủy','reject'=>'Đã từ chối','restore'=>'Mở lại','deposit'=>'Ghi nhận cọc','full'=>'Ghi nhận đủ','edit'=>'Chỉnh tiền','note'=>'Ghi chú nội bộ','contact'=>'Nhắn khách'];
    check(isset($labels[$op]));
    $stage=(int)$o['stage'];
    $total=(int)$o['total'];$due=(int)$o['due'];
    $memo=val('memo',500);
    if($op==='restore'){check(isset($m['closed']));unset($m['closed']);}
    elseif($op==='note'||$op==='contact'){
        check($memo!=='','Nhập nội dung.');
        if($op==='contact')sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$o['owner'],$o['code'].' · '.$memo]);
    }else{
        check(empty($m['closed']));
        if($op==='cancel'||$op==='reject')$m['closed']=$labels[$op];
        elseif($op==='next'){check($stage<5);$stage++;}
        elseif($op==='back'){check($stage>0);$stage--;}
        else{
            check(isset($m['bill']),'Đơn cũ chưa có bảng giá tách khoản. Hãy đối soát trước.');
            $b=$m['bill'];
            if($op==='edit'){
                check($memo!=='','Cần ghi lý do chỉnh tiền.');
                $b['china']=num('china');$b['local_fee']=num('local_fee');
                $b['adjustment']=num('adjustment',-10000000,10000000);
                $total=$b['base']+$b['service']+$b['china']+$b['local_fee']+$b['adjustment'];
                check($total>0&&$total>=$m['paid'],'Tổng mới không hợp lệ.');
                $m['bill']=$b;$due=dueNow($m['payment_method'],$total,depositFor($total,$b));
            }else{
                $paid=$op==='full'?$total:depositFor($total,$b);
                check($paid>$m['paid'],'Khoản này đã được ghi nhận.');$m['paid']=$paid;
            }
        }
    }
    $m['audit'][]=[auditStamp(),$labels[$op],$memo,$stage,$total,$m['paid']??null];
    sql('UPDATE mz_orders SET stage=?,total=?,due=? WHERE id=?',[$stage,$total,$due,$o['id']]);
    putMeta($key,$m);commitShop();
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
    check($r&&$link!==''&&source($r['url'])===$link,'Link phải khớp yêu cầu gốc.');
    $p=sql('SELECT * FROM mz_products WHERE id=?',[$pid])->fetch();
    $m=metaRow('link:'.$id,true);
    // Replacing this request also invalidates its previous private price in open carts.
    if(isset($m['product_id'])&&(int)$m['product_id']!==$pid){
        $key='offer:'.$m['product_id'].':'.$r['owner'];
        $previous=metaRow($key,true);
        if($previous){
            $previous['expires']=0;
            putMeta($key,$previous);
        }
    }
    $expires=time()+num('hours',1,720)*3600;
    $m['product_id']=$pid;$m['expires']=$expires;$m['quote_request_id']=$id;
    putMeta('link:'.$id,$m);
    putMeta('offer:'.$pid.':'.$r['owner'],['expires'=>$expires,'product'=>hash('sha256',json_encode($p))]);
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
