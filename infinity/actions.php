<?php
if(!isset($db))exit;
$a=val('action');
if($a==='logout'){
    $_SESSION=['message'=>'Đã đăng xuất.'];session_regenerate_id(true);go($admin?'/admin/':'/');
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
    check($row&&password_verify($pass,$row['hash'])&&($admin===staffRole($row['role'])),'Sai tài khoản, mật khẩu hoặc trang đăng nhập.');
    sql('DELETE FROM mz_attempts WHERE k=?',[$k]);
    commitShop();
    session_regenerate_id(true);
    $_SESSION=['csrf'=>bin2hex(random_bytes(24)),'uid'=>$row['id'],'login_role'=>$row['role'],'auth'=>hash('sha256',$row['hash'])];
    go($admin?($updates?'/admin/updates/':'/admin/'):'/');
}
if(!$admin&&$tab==='detail'&&in_array($a,['add','zalo'],true)){
    check(num('id',1)===(int)queryText('id'),'Sản phẩm đã thay đổi. Mở lại trang chi tiết.');
    if(isset($_GET['bg']))check(queryText('bg')===(string)num('bg',1),'Mã báo giá đã thay đổi. Mở lại báo giá.');
}
if(!$admin&&$a==='add'&&isset($_POST['zalo_action'])){
    check(!isset($_POST['buy_now'])&&isset($_POST['qty'],$_POST['variant'],$_POST['offer_version']));
    $a='zalo';
}
if(!$admin)accountAction($a);
if($admin){
    check($manager,'Cần đăng nhập quản trị.');
    if($rootAdmin&&$tab==='safety'){
        if(in_array($a,['export_backup','restore_backup','download_before','prune_archive'],true))backupAction($a);
        if($a==='staff_role')assignStaff();
    }
    if($rootAdmin&&$tab==='reconcile'&&$a==='reconcile_stock')repairBalance();
    if($tab==='links'&&in_array($a,['reject_bg','confirm_bg_fees'],true))bgDecision($a);
    if($tab==='products'&&$a==='rename_stock')renameStockVariant();
    if($tab==='products'&&$a==='department')saveDepartment();
    if($tab==='inventory'&&$a==='scan_images')scanQuoteImages();
    if($tab==='inventory'&&$a==='fill_images')fillQuoteImages();
    if($tab==='ai'&&$a==='save_ai')saveAI();
    if($tab==='ai'&&$a==='probe_ai')probeAI();
    if($tab==='photo'){
        check($a==='request_image','Trang này chỉ nhận ảnh.');
        saveRequestImage();
    }
    if($a==='confirm_shop'&&$tab==='products'){
        $id=num('id',1);
        $db->beginTransaction();
        $item=sql('SELECT * FROM mz_products WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[$id])->fetch();
        check($item&&!internalDisplayItem($item));
        $facts=productFacts($item,true);
        $rev=shopRevision($item,$facts);
        check(hash_equals($rev,val('revision')),'Nguồn đã thay đổi. Tải lại sản phẩm.');
        check(shopReady($facts),'Cần tên shop và nơi gửi đã dịch.');
        $key='shop-confirm:'.$id;
        check((metaRow($key,true)['revision']??'')!==$rev,'Shop đã xác nhận.');
        putMeta($key,['revision'=>$rev,'by'=>auditStamp()]);
        foreach(linkRows(true,'',false,'',false) as $group){
            if(!$group['quoted']||(int)$group['product']['id']!==$id)continue;
            foreach($group['rows'] as [$row])sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',
                [$row['owner'],'BG-'.$row['id'].' · Đã xác nhận shop']);
        }
        logAdmin('Xác nhận shop #'.$id.' · '.substr($rev,0,12).' · mô phỏng');
        commitShop();
        $_SESSION['message']='Đã xác nhận shop #'.$id;
        go('/admin/?p=products&id='.$id);
    }
    manageAction($a);
    if($a==='save'){
        // Session locking serializes double submits. Legacy clients can omit the token.
        $submission=val('submission',32);
        if($submission!==''){
            check(preg_match('/^[a-f0-9]{32}$/D',$submission));
            check(!isset($_SESSION['saved_forms'][$submission]),'Phiếu này đã lưu. Tải lại trước khi sửa tiếp.');
        }
        $send=isset($_POST['send_offer']);
        $link=source(val('source',600));
        check(!$link||(!$send&&!isset($_POST['active']))||isset($_POST['reviewed']),'Hãy xác minh nguồn, phân loại và giá trước khi đăng bán hoặc lưu nháp.');
        $pic=val('photo',1000);
        check(!$pic||preg_match('~^https://~i',$pic)&&filter_var($pic,FILTER_VALIDATE_URL),'Ảnh cần URL HTTPS.');
        $price=str_replace(',','.',val('price'));
        check(preg_match('/^[0-9]{1,6}(\.[0-9]{1,2})?$/D',$price)&&$price>0,'Giá CNY phải lớn hơn 0.');
        $values=[val('title'),round((float)$price*100),$pic,$link,val('variants',500),val('description',3000),isset($_POST['active'])?1:0];
        $facts=splitSupplier($values[5],['shop'=>val('shop',180),'moq'=>val('moq',80),'freight'=>val('freight',80),'origin'=>val('origin',120)]);
        $values[5]=$facts['description'];
        unset($facts['description']);
        if($facts['moq']!==''){
            check(preg_match('/^([1-9][0-9]{0,2})(?:\s*(?:cái|chiếc|sản phẩm|bộ|đôi|pcs?|件|个))?$/iuD',$facts['moq'],$match),'MOQ cần là số nguyên từ 1 đến 999.');
            $facts['moq']=$match[1];
        }
        if($send)$values[6]=0;
        check($values[0]!=='');
        check(!($send||$values[6])||!internalDisplayItem(['title'=>$values[0]]),'Hãy nhập tên sản phẩm thật trước khi đăng hoặc gửi báo giá.');
        $fields='title=?,fen=?,photo=?,source=?,variants=?,description=?,active=?';
        $db->beginTransaction();
        stockWriter();
        $upload=mediaFile('product_file','pic:');
        check($upload||!$pic||mediaUrl($pic),'Hãy tải ảnh thay vì dùng URL nguồn.');
        if($upload)$values[2]=$upload;
        elseif(!$pic&&num('id')&&!isset($_POST['remove_photo'])){
            $old=sql('SELECT photo FROM mz_products WHERE id=?',[num('id')])->fetchColumn();
            if(is_string($old)&&str_starts_with($old,'pic:'))$values[2]=$old;
        }
        // A private quote must never overwrite a public listing or another buyer’s quote.
        $id=$send?0:num('id');
        if($id){
            $before=sql('SELECT * FROM mz_products WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[$id])->fetch();
            check($before,'Không tìm thấy sản phẩm.');
            sql("UPDATE mz_products SET $fields WHERE id=?",[...$values,$id]);
            syncOfferPhoto($before,sql('SELECT * FROM mz_products WHERE id=?',[$id])->fetch());
        }
        else sql("INSERT INTO mz_products(title,fen,photo,source,variants,description,active) VALUES(?,?,?,?,?,?,?)",$values);
        if(!$id)$id=(int)$db->lastInsertId();
        $stockChanged=!$send&&saveStock($id,$values[4]);
        $catalogChanged=false;
        if(isset($_POST['department'])&&!$send){
            $department=val('department');
            $flash=val('flash');
            check($department===''||isset(departments(true)[$department]),'Ngành hàng không hợp lệ.');
            check(in_array($flash,['auto','yes','no','scheduled'],true),'Chọn trạng thái Flash Sale.');
            $catalog=['department'=>$department];
            if($flash==='scheduled')$catalog+=saleFields($values[1]);
            elseif($flash!=='auto')$catalog['flash']=$flash==='yes';
            $original=str_replace(',','.',val('original_price'));
            if($original!==''){
                check(preg_match('/^[0-9]{1,6}(\.[0-9]{1,2})?$/D',$original),'Giá gốc CNY không hợp lệ.');
                $catalog['original_fen']=(int)round((float)$original*100);
                check($catalog['original_fen']>$values[1],'Giá gốc cần cao hơn giá bán.');
            }
            $previous=metaRow('catalog:'.$id,true);
            if(isset($_POST['catalog_rev']))check(hash_equals(hash('sha256',serialize($previous)),val('catalog_rev')),'Ngành hoặc ưu đãi đã thay đổi. Tải lại sản phẩm trước khi lưu.');
            $catalogChanged=$catalog!==$previous;
            if($catalogChanged)putMeta('catalog:'.$id,$catalog);
        }
        $oldFacts=metaRow('product:'.$id,true);
        foreach(['shop','origin'] as $field){
            $vi=$field.'_vi';
            $value=isset($_POST[$vi])?val($vi,180):($oldFacts[$vi]??'');
            if(isset($before)&&($before['source']!==$link||($oldFacts[$field]??'')!==$facts[$field])&&$value===($oldFacts[$vi]??''))$value='';
            if($value!==''){
                check(shopText($value)===$value&&!internalDisplayItem(['title'=>$value]),'Cần bản dịch tiếng Việt không chứa nhãn nội bộ hoặc link nguồn.');
                $facts[$vi]=$value;
            }
        }
        $facts['tags']=isset($_POST['tags'])?val('tags',250):(metaRow('product:'.$id)['tags']??'');
        putMeta('product:'.$id,$facts);
        if(isset($before)&&($before['source']!==$link||$oldFacts!==$facts))putMeta('shop-confirm:'.$id,[]);
        $translated=($facts['shop_vi']??'')!==($oldFacts['shop_vi']??'')||($facts['origin_vi']??'')!==($oldFacts['origin_vi']??'');
        $previousCover=metaRow('cover:'.$id,true);
        saveCover($id);
        $primary=metaRow('cover:'.$id)['src']??'';
        $galleryChanged=saveGallery($id,$primary?:$values[2]);
        $changed=$stockChanged||$catalogChanged||$galleryChanged||!isset($before)||$before!==sql('SELECT * FROM mz_products WHERE id=?',[$id])->fetch()
            ||$oldFacts!=$facts||$previousCover!=metaRow('cover:'.$id);
        if($send)sendOffer(num('request',1),$id,$link);
        elseif(isset($_POST['request'])){
            $rid=num('request',1);
            $req=sql('SELECT * FROM mz_links WHERE id=?',[$rid])->fetch();
            $meta=metaRow('link:'.$rid,true);
            check($req&&$link!==''&&(!empty($meta['query'])||source($req['url'])===$link),'Link phải khớp yêu cầu gốc.');
            check(empty($meta['rejected_at']),'BG đã từ chối.');
            $priorLink=$meta;
            $meta['draft_id']=$id;
            if($values[6]&&!empty($meta['query'])){
                $meta['public_id']=$id;
                $meta['public_source']=$link;
            }
            putMeta('link:'.$rid,$meta);
        }
        if($changed||($send||isset($priorLink)&&$priorLink!=$meta)){
            $event=$send?'Gửi BG-'.(int)$_POST['request']:'Lưu sản phẩm'.(isset($rid)?' BG-'.$rid:'');
            logAdmin($event.' · #'.$id.($galleryChanged?' · Ảnh chi tiết':'').($translated?' · Cập nhật bản dịch shop':''));
        }
        commitShop();
        if($submission!=='')$_SESSION['saved_forms']=array_slice([$submission=>true]+($_SESSION['saved_forms']??[]),0,100,true);
        if($send){$_SESSION['message']='Đã gửi báo giá cho đúng yêu cầu.';go('/admin/?p=links');}
        $_SESSION['message']='Đã lưu sản phẩm.';
        go('/admin/?p=products');
    }
    if($a==='settings')changeConfig();
    check($a==='message');
}
if($a==='message'){
    $to=$admin?val('owner',48):$owner;
    $body=val('body',1500);
    check($body!==''&&$to!=='');
    $db->beginTransaction();
    sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,?,?)',[$to,(int)$admin,$body]);
    if($admin)logAdmin('Trả lời hỗ trợ #'.$db->lastInsertId());
    commitShop();
    go($admin?'/admin/?p=chat':'/?p=chat');
}
check(!$admin);
if($a==='link'){
    $url=source(val('url',600)?:($_SESSION['sources'][val('source_ref')]??''));
    $query=$url===''?val('query',150):'';
    if($query!==''){
        check(!preg_match('~://|www\.|\.[a-z]{2,}/~i',$query),'Nhập từ khóa hoặc link sản phẩm hợp lệ.');
        $url='/?p=quotes&keyword='.rawurlencode($query);
    }
    check($url!=='');
    $exact=linkGroup();
    $db->beginTransaction();
    // One writer per signed-in customer across device sessions.
    if($user&&!usingSqlite())sql('SELECT id FROM mz_users WHERE id=? FOR UPDATE',[$user['id']])->fetch();
    $input=['qty'=>isset($_POST['qty'])?num('qty',1,999):1,'model'=>val('model',120),'note'=>val('note',500),
        'phone'=>val('phone',24),'zalo'=>val('zalo',64),'query'=>$query];
    $exists=0;
    foreach(sql("SELECT id FROM mz_links WHERE owner=? AND $exact=?",[$owner,$url])->fetchAll(PDO::FETCH_COLUMN) as $candidate){
        $previous=metaRow('link:'.$candidate);
        if(empty($previous['rejected_at'])&&!isset($previous['zalo_snapshot'])&&!array_diff_assoc($input,$previous+['query'=>''])){$exists=$candidate;break;}
    }
    if(!$exists){
        sql('INSERT INTO mz_links(owner,url) VALUES(?,?)',[$owner,$url]);
        $rid=(int)$db->lastInsertId();
        $tel=val('phone',24);
        check($tel===''||preg_match('/^0[0-9]{9}$/D',$tel),'SĐT phải gồm 10 chữ số.');
        logCustomer('Tạo BG-'.$rid);
        putMeta('link:'.$rid,$input+['quote_request_id'=>$rid,'client'=>$user['login']??'Khách vãng lai']);
    }
    commitShop();
    $_SESSION['message']=($exists?'Bạn đã gửi link này.':'Đã gửi link thành công.').' BG-'.($exists?:$rid);
    go('/?p=links');
}
if($a==='add'){
    $p=sql('SELECT * FROM mz_products WHERE id=?',[num('id',1)])->fetch();
    check(available($p));
    $choices=variants($p);
    $index=array_search(val('variant',500),array_map('skuValue',$choices),true);
    check($index!==false);
    $variant=$choices[$index];
    $bg=isset($_POST['bg'])?num('bg',1):0;
    if(!$p['active']){
        $bound=metaRow('offer:'.$p['id'].':'.$owner)['request']??0;
        if($bound){check(!$bg||$bg===$bound,'Mã báo giá không phù hợp.');$bg=$bound;}
    }
    if($bg){
        $state=photoRequest($bg);
        check($state&&hash_equals($owner,$state[0]['owner'])&&(int)($state[2]['id']??0)===(int)$p['id'],'Yêu cầu báo giá không còn phù hợp.');
    }
    $version=verifyOfferVersion($p);
    if(isset($_POST['shown_fen']))check((string)sellingFen($p)===val('shown_fen'),'Giá đã thay đổi. Tải lại sản phẩm.');
    requireStock($p['id'],$variant,num('qty',1,999));
    $model=val('line_model',120);$note=val('line_note',250);
    if($model===$variant)$model='';
    $suffix=($model!==''?' · Mẫu: '.$model:'').($note!==''?' · Ghi chú: '.$note:'');
    check(!internalDisplayItem(['title'=>$p['title'].' '.$variant.$suffix]),'Mẫu hoặc ghi chú có nhãn nội bộ.');
    $key=cartLineKey($p['id'],$variant,$bg,$model,$note);
    $old=$_SESSION['cart'][$key]??[];
    check(!isset($old[4])||hash_equals($old[4],$version),'Báo giá đã thay đổi. Bỏ món cũ và chọn lại.');
    $quantity=($_SESSION['cart'][$key][2]??0)+num('qty',1,999);
    requireMinimum($p,$quantity);
    check($quantity<=999&&(isset($_SESSION['cart'][$key])||count($_SESSION['cart']??[])<50));
    unset($_SESSION['checkout']);
    $_SESSION['cart'][$key]=[$p['id'],$variant,$quantity,$bg,$version,['model'=>$model,'note'=>$note]];
    if(isset($_POST['buy_now']))go('/?p=cart');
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
    $p=sql('SELECT * FROM mz_products WHERE id=?',[$_SESSION['cart'][$key][0]])->fetch();
    check(available($p),'Sản phẩm không còn bán.');
    $qty=num('quantity',1,999);
    requireMinimum($p,$qty);
    $line=$_SESSION['cart'][$key];
    if(!empty($line[3]))check(cartQuoteState($line,false),'Mã báo giá không còn khớp. Bỏ món cũ và chọn lại.');
    $version=offerVersion($p);
    $changed='Báo giá đã thay đổi. Bỏ món cũ và chọn lại.';
    check(!isset($line[4])||hash_equals($line[4],$version),$changed);
    if(isset($_POST['line_version']))check(hash_equals(hash('sha256',serialize($line)),val('line_version')),'Giỏ đã thay đổi. Tải lại giỏ hàng.');
    $choices=variants($p);
    $index=isset($_POST['variant'])?array_search(val('variant',500),array_map('skuValue',$choices),true):array_search($line[1],$choices,true);
    check($index!==false,'Phân loại không còn bán.');
    $variant=$choices[$index];
    requireStock($p['id'],$variant,$qty,$key);
    $target=$key;
    if($variant!==$line[1]){
        $prefs=$line[5]??[];
        check(!internalDisplayItem(['title'=>$p['title'].' '.$variant.linePreferences($prefs)]),'Phân loại không còn bán.');
        $target=cartLineKey($line[0],$variant,$line[3]??0,$prefs['model']??'',$prefs['note']??'');
        $other=$_SESSION['cart'][$target]??[];
        check(!isset($other[4])||hash_equals($other[4],$version),$changed);
        $qty+=$other[2]??0;
        check($qty<=999,'Tổng số lượng của phân loại vượt 999.');
        unset($_SESSION['cart'][$key]);
    }
    $line[1]=$variant;
    $line[2]=$qty;
    $line[4]=$version;
    if($target!==$key||$line!==$_SESSION['cart'][$key])unset($_SESSION['checkout']);
    $_SESSION['cart'][$target]=$line;
    go('/?p=cart');
}
if($a==='remove'){
    $key=val('key');
    if(isset($_SESSION['cart'][$key]))unset($_SESSION['cart'][$key],$_SESSION['checkout']);
    go('/?p=cart');
}
if($a==='checkout'){
    $token=val('confirm_order');
    check($token!==''&&hash_equals($_SESSION['checkout']??'',$token),'Đơn đã gửi hoặc phiên chốt đã hết hạn. Kiểm tra đơn hàng.');
    $plan=val('plan');
    check(in_array($plan,['later','deposit','full'],true),'Chọn cách thanh toán.');
    $name=val('name',500);$phone=val('phone',96);$address=val('address',2000);
    $deliveryErrors=[];
    if(!preg_match('/^.{1,120}$/usD',$name))$deliveryErrors['name']='Nhập họ tên và rút gọn nếu quá dài.';
    if(!preg_match('/^0[0-9]{9}$/D',$phone))$deliveryErrors['phone']='Điện thoại cần 10 chữ số bắt đầu bằng 0.';
    if(!preg_match('/^.{1,500}$/usD',$address))$deliveryErrors['address']='Nhập địa chỉ nhận hàng và rút gọn nếu quá dài.';
    check(!$deliveryErrors,'Kiểm tra thông tin nhận hàng. '.implode(' ',$deliveryErrors));
    $db->beginTransaction();
    // Reserve the SQLite writer before the first read. InnoDB uses basket's FOR UPDATE.
    stockWriter();
    [$items,$total,$deposit,$quote,,$bill,$images,,$alternates]=basket(true);
    check($items&&hash_equals($quote,val('quote')),'Giỏ hoặc giá đã thay đổi. Kiểm tra lại trước khi chốt.');
    $code='MZ'.strtoupper(substr(hash('sha256',$owner.$token),0,16));
    $stockOut=deductStock($code);
    $due=dueNow($plan,$total,$deposit);
    sql('INSERT INTO mz_orders(code,owner,buyer,phone,address,items,total,due) VALUES(?,?,?,?,?,?,?,?)',
      [$code,$owner,$name,$phone,$address,json_encode($items,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$total,$due]);
    $bgCodes=[];$lineBG=[];
    foreach($_SESSION['cart'] as $key=>$line)if(!empty($line[3]))$bgCodes[]=$lineBG[$key]=(int)$line[3];
    $preferences=[];
    foreach($_SESSION['cart'] as $key=>$line)if(!empty($line[5]))$preferences[$key]=$line[5];
    putMeta('order:'.$code,['stock_out'=>$stockOut,'line_bg'=>$lineBG,'bg_codes'=>array_unique($bgCodes),'shipping_confirmed'=>!empty($bill['all_fees_confirmed']),'preferences'=>$preferences,'images'=>$images,'alternates'=>$alternates,'payment_method'=>$plan,'payment_mode'=>'simulation','simulated_paid'=>0,'bill'=>$bill,'paid'=>0,'audit'=>[]]);

    $summary=planAmounts($plan,$bill,$total,$due);
    logCustomer('Tạo đơn '.$code.' · '.$plan.' · '.$total.' VND · mô phỏng · '.$summary);
    sql('INSERT INTO mz_messages(owner,staff,body) VALUES(?,1,?)',[$owner,$code.' · '.$summary]);
    commitShop();
    $_SESSION['message']='Đã lưu đơn, không thu tiền · Mã đơn '.$code;
    unset($_SESSION['checkout']);$_SESSION['cart']=[];$_SESSION['profile']=[$name,$phone,$address];
    go('/?p=orders');
}
check(false);
