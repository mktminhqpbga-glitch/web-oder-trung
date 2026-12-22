<?php
if(!isset($db))exit;
$a=val('action');
if($a==='logout'){
    $_SESSION=[];session_regenerate_id(true);go('/');
}
if($a==='login'||$a==='register'){
    check(!$user,'Hãy đăng xuất trước.');
    [$login,$pass]=authInput();
    $k=hash('sha256',$login);
    $now=time();
    if(usingSqlite()){
        sql('INSERT INTO mz_attempts VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET
             n=CASE WHEN until_at<? THEN 1 ELSE n+1 END,
             until_at=CASE WHEN until_at<? THEN ? ELSE until_at END',[$k,$now+600,$now,$now,$now+600]);
    }else sql('INSERT INTO mz_attempts VALUES(?,1,?) ON DUPLICATE KEY UPDATE n=IF(until_at<?,1,n+1),until_at=IF(until_at<?,?,until_at)',[$k,$now+600,$now,$now,$now+600]);
    check(sql('SELECT n FROM mz_attempts WHERE k=?',[$k])->fetchColumn()<=10,'Hãy thử lại sau 10 phút.');
    $db->beginTransaction();
    if($a==='register'&&!$admin)sql("INSERT INTO mz_users(login,hash) VALUES(?,?)",[$login,password_hash($pass,PASSWORD_DEFAULT)]);
    $row=sql('SELECT * FROM mz_users WHERE login=?',[$login])->fetch();
    check($row&&password_verify($pass,$row['hash'])&&($admin===($row['role']==='admin')),'Sai tài khoản, mật khẩu hoặc trang đăng nhập.');
    if(!$admin)foreach(['orders','links','messages'] as $table)sql("UPDATE mz_$table SET owner=? WHERE owner=?",['u'.$row['id'],$owner]);
    sql('DELETE FROM mz_attempts WHERE k=?',[$k]);
    commitShop();
    session_regenerate_id(true);
    $_SESSION=['csrf'=>bin2hex(random_bytes(24)),'uid'=>$row['id'],'cart'=>$admin?[]:($_SESSION['cart']??[])];
    go($admin?($updates?'/admin/updates/':'/admin/'):'/');
}
if($admin){
    check($manager,'Cần đăng nhập quản trị.');
    if($a==='banner'){
        $id=num('slot',1,3);
        $title=val('headline',180);
        $image=val('image',1000);
        check($image===''||(filter_var($image,FILTER_VALIDATE_URL)&&parse_url($image,PHP_URL_SCHEME)==='https'),'Ảnh phải dùng HTTPS.');
        check($title!==''||!isset($_POST['enabled']),'Nhập tiêu đề trước khi bật banner.');
        $db->exec('CREATE TABLE IF NOT EXISTS mz_banners(id INT PRIMARY KEY,headline TEXT,photo TEXT,enabled INT)');
        sql('REPLACE INTO mz_banners(id,headline,photo,enabled) VALUES(?,?,?,?)',[$id,$title,$image,(int)isset($_POST['enabled'])]);
        go('/admin/?p=banners');
    }
    if($a==='save'){
        $link=source(val('source',600));
        check(!$link||!isset($_POST['active'])||isset($_POST['reviewed']),'Hãy xác minh nguồn, phân loại và giá trước khi đăng bán hoặc lưu nháp.');
        $pic=val('photo',1000);
        check(!$pic||preg_match('~^https://~i',$pic)&&filter_var($pic,FILTER_VALIDATE_URL),'Ảnh cần URL HTTPS.');
        $price=val('price');
        check(preg_match('/^[0-9]{1,6}(\.[0-9]{1,2})?$/D',$price)&&$price>0,'Giá CNY phải lớn hơn 0.');
        $values=[val('title'),round((float)$price*100),$pic,$link,val('variants',500),val('description',3000),isset($_POST['active'])?1:0];
        check($values[0]!=='');
        $fields='title=?,fen=?,photo=?,source=?,variants=?,description=?,active=?';
        if($id=num('id'))sql("UPDATE mz_products SET $fields WHERE id=?",[...$values,$id]);
        else sql("INSERT INTO mz_products(title,fen,photo,source,variants,description,active) VALUES(?,?,?,?,?,?,?)",$values);
        go('/admin/?p=products');
    }
    if($a==='settings'){
        sql('UPDATE mz_settings SET rate=?,fee=?,deposit=?,minimum=?,china=?,local_fee=? WHERE id=1',
          [num('rate',1,100000),num('fee',0,100),num('deposit',0,100),num('minimum'),num('china'),num('local_fee')]);
        go('/admin/?p=settings');
    }
    if($a==='advance'){
        sql('UPDATE mz_orders SET stage=stage+1 WHERE id=? AND stage=?',[num('id',1),num('stage',0,4)]);
        go('/admin/');
    }
}
if($a==='message'){
    $to=$admin?val('owner',48):$owner;
    $body=val('body',1500);
    check($body!==''&&$to!=='');
    sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,?,?)',[$to,(int)$admin,$body]);
    go($admin?'/admin/?p=chat':'/?p=chat');
}
check(!$admin);
if($a==='link'){
    $url=source(val('url',600));
    check($url!=='');
    $exact=linkGroup();
    $db->beginTransaction();
    // One writer per signed-in customer across device sessions.
    if($user&&!usingSqlite())sql('SELECT id FROM mz_users WHERE id=? FOR UPDATE',[$user['id']])->fetch();
    $exists=sql("SELECT id FROM mz_links WHERE owner=? AND $exact=? LIMIT 1",[$owner,$url])->fetchColumn();
    if(!$exists)sql('INSERT INTO mz_links(owner,url) VALUES(?,?)',[$owner,$url]);
    commitShop();
    $_SESSION['message']=$exists?'Bạn đã gửi link này. Xem tình trạng báo giá bên dưới.':'Đã gửi link thành công. Shop sẽ báo giá tại đây.';
    go('/?p=links');
}
if($a==='add'){
    $p=sql('SELECT * FROM mz_products WHERE id=? AND active=1',[num('id',1)])->fetch();
    $variant=val('variant',500);
    check($p&&in_array($variant,variants($p),true));
    $key=hash('sha256',$p['id'].':'.$variant);
    $quantity=($_SESSION['cart'][$key][2]??0)+num('qty',1,999);
    check($quantity<=999&&(isset($_SESSION['cart'][$key])||count($_SESSION['cart']??[])<50));
    $_SESSION['cart'][$key]=[$p['id'],$variant,$quantity];
    if(($_POST['response']??'')==='json'||($_SERVER['HTTP_ACCEPT']??'')==='application/json'){
        header('Content-Type: application/json');
        echo json_encode(['count'=>array_sum(array_column($_SESSION['cart'],2))]);
        exit;
    }
    $_SESSION['message']='Đã thêm vào giỏ hàng.';
    go('/?p=detail&id='.$p['id']);
}
if($a==='quantity'){
    $key=val('key');
    check(isset($_SESSION['cart'][$key]),'Món này đã được bỏ khỏi giỏ.');
    $_SESSION['cart'][$key][2]=num('quantity',1,999);
    go('/?p=cart');
}
if($a==='remove'){
    unset($_SESSION['cart'][val('key')]);go('/?p=cart');
}
if($a==='checkout'){
    $name=val('name',120);$phone=val('phone',24);$address=val('address',500);
    check($name!==''&&$address!==''&&preg_match('/^0[0-9]{9}$/D',$phone),'Điền thông tin nhận hàng và số điện thoại 10 chữ số.');
    $db->beginTransaction();
    [$items,$total,$deposit,$quote]=basket(true);
    check($items&&hash_equals($quote,val('quote')),'Giỏ hoặc giá đã thay đổi. Kiểm tra lại trước khi chốt.');
    $code='MZ'.strtoupper(bin2hex(random_bytes(5)));
    sql('INSERT INTO mz_orders(code,owner,buyer,phone,address,items,total,due) VALUES(?,?,?,?,?,?,?,?)',
      [$code,$owner,$name,$phone,$address,json_encode($items,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$total,val('plan')==='deposit'?$deposit:$total]);
    commitShop();
    $_SESSION['message']='Đặt hàng thành công · Mã đơn '.$code;
    $_SESSION['cart']=[];$_SESSION['profile']=[$name,$phone,$address];
    go('/?p=orders');
}
check(false);
