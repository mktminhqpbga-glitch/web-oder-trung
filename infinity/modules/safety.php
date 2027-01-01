<?php
if(!defined('MOOZ_ROOT'))exit;

function staffRole($role){return in_array($role,['admin','operator','viewer'],true);}
function denyStaff(){
    http_response_code(403);
    exit('Bạn không có quyền thực hiện thao tác này.');
}
function staffGate(){
    global $admin,$user,$tab,$post,$manager;
    if(!$admin)return;
    $action=$_POST['action']??'';
    if($post&&in_array($action,['logout','login'],true))return;
    if(!$manager){
        if($post)denyStaff();
        return;
    }
    if($user['role']==='admin')return;
    $orders=in_array($tab,['shop','orders'],true);
    if(!$post&&($orders||$tab==='reconcile'||($tab==='products'&&queryText('manage')==='stock')))return;
    if($orders&&$user['role']==='operator'&&($action==='advance'||($action==='manage'&&($_POST['op']??'')==='note')))return;
    denyStaff();
}
function safetyJson($value){
    return json_encode($value,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
}
function businessMeta($k){
    return in_array($k,['storefront','departments:v1','movement-count','config-history'],true)
        ||preg_match('/^(?:offer|product|catalog|sku|stock|movement|cover|gallery|shop-confirm|order|link|bg-audit|book|pic|img|zalo):/D',$k);
}
// The installation key stays in the database, outside the business-data export.
function vaultKey($create=false){
    $key=metaRow('safe:key',true)['hex']??'';
    if($key===''&&$create){
        $key=bin2hex(random_bytes(32));
        putMeta('safe:key',['hex'=>$key]);
    }
    check(preg_match('/^[a-f0-9]{64}$/D',$key),'Thiếu khóa sao lưu của cửa hàng.');
    return hex2bin($key);
}
function backupLayout(){
    $tables=['mz_settings','mz_products','mz_links','mz_orders','mz_messages','mz_meta'];
    if(usingSqlite()){
        if(sql("SELECT 1 FROM sqlite_master WHERE type='table' AND name='mz_banners'")->fetchColumn())$tables[]='mz_banners';
    }else{
        $engines=sql('SELECT TABLE_NAME,ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchAll(PDO::FETCH_KEY_PAIR);
        if(isset($engines['mz_banners']))$tables[]='mz_banners';
        foreach($tables as $name)check(($engines[$name]??'')==='InnoDB','Các bảng phải dùng InnoDB để khôi phục an toàn.');
    }
    // Never silently export new columns, even on a locally extended schema.
    $allowed=[
        'mz_settings'=>'id,rate,fee,deposit,minimum,china,local_fee',
        'mz_products'=>'id,title,fen,photo,source,variants,description,active',
        'mz_links'=>'id,owner,url,created',
        'mz_orders'=>'id,code,owner,buyer,phone,address,items,total,due,stage,created',
        'mz_messages'=>'id,owner,staff,body,created',
        'mz_meta'=>'k,body',
        'mz_banners'=>'id,headline,photo,enabled',
    ];
    $result=[];
    foreach($tables as $name){
        $result[$name]=usingSqlite()?sql("PRAGMA table_info($name)")->fetchAll(PDO::FETCH_COLUMN,1):sql("SHOW COLUMNS FROM $name")->fetchAll(PDO::FETCH_COLUMN);
        check(implode(',',$result[$name])===$allowed[$name],'Thiếu bảng hoặc cấu trúc không tương thích.');
    }
    return $result;
}
function businessRows($layout){
    $data=[];
    $tail=usingSqlite()?'':' FOR UPDATE';
    foreach($layout as $table=>$fields){
        $data[$table]=[];
        $where=$table==='mz_meta'?" WHERE k NOT LIKE 'safe:%'":'';
        foreach(sql("SELECT * FROM $table$where ORDER BY 1$tail") as $row){
            if($table==='mz_meta'&&!businessMeta($row['k']))continue;
            check(array_keys($row)===$fields,'Cấu trúc bảng đã thay đổi.');
            $data[$table][]=$row;
        }
    }
    check(count($data['mz_settings'])===1&&(int)$data['mz_settings'][0]['id']===1,'Thiếu cấu hình cửa hàng.');
    return $data;
}
function sealBackup($layout,$rows,$key){
    $header=['format'=>'mooz-business','version'=>1,'timezone'=>'Asia/Ho_Chi_Minh',
        'created'=>(new DateTimeImmutable('now',new DateTimeZone('Asia/Ho_Chi_Minh')))->format(DATE_ATOM),'layout'=>$layout];
    $plain=safetyJson($rows);
    // Refuse labelled credentials accidentally pasted into otherwise public fields.
    $scan=str_replace('\\"','"',$plain);
    check(0===preg_match('~(?:password|passwd|secret|api[_-]?key|(?:access_|refresh_)?token|authorization|mật khẩu)["\s]*[:=]|Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----~iu',$scan),
        'Có trường nghi chứa thông tin bảo mật. Kiểm tra dữ liệu trước khi sao lưu.');
    check(strlen($plain)<=12000000,'Vượt 12 MB trước mã hóa. Dừng sao lưu, cần phương án lưu trữ lớn hơn.');
    $iv=random_bytes(12);
    $cipher=openssl_encrypt($plain,'aes-256-gcm',$key,OPENSSL_RAW_DATA,$iv,$tag,safetyJson($header),16);
    check($cipher!==false,'Không mã hóa được bản sao.');
    $file=['header'=>$header,'payload'=>base64_encode($iv.$tag.$cipher)];
    $file['sha256']=hash('sha256',safetyJson($file));
    return safetyJson($file);
}
function readBackup($raw,$layout,$key){
    $failure='Tệp hỏng, sai phiên bản, khác cửa hàng hoặc thiếu bảng. Chưa ghi dữ liệu.';
    try{
        $file=json_decode($raw,true,16,JSON_THROW_ON_ERROR);
        check(is_array($file)&&array_keys($file)===['header','payload','sha256'],$failure);
        $checksum=array_pop($file);
        $head=$file['header'];
        check(is_string($checksum)&&hash_equals(hash('sha256',safetyJson($file)),$checksum)
            &&($head['format']??'')==='mooz-business'&&($head['version']??0)===1
            &&($head['timezone']??'')==='Asia/Ho_Chi_Minh'&&($head['layout']??null)===$layout,$failure);
        $bytes=base64_decode($file['payload'],true);
        check($bytes!==false&&strlen($bytes)>28,$failure);
        $plain=openssl_decrypt(substr($bytes,28),'aes-256-gcm',$key,OPENSSL_RAW_DATA,substr($bytes,0,12),substr($bytes,12,16),safetyJson($head));
        check(is_string($plain),$failure);
        $data=json_decode($plain,true,64,JSON_THROW_ON_ERROR);
        check(array_keys($data)===array_keys($layout)&&count($data['mz_settings'])===1,$failure);
        foreach($layout as $table=>$columns){
            check(array_is_list($data[$table]),$failure);
            foreach($data[$table] as $row){
                check(array_keys($row)===$columns,$failure);
                if($table==='mz_meta')check(businessMeta($row['k']),$failure);
            }
        }
        return $data;
    }catch(Throwable $e){throw new DomainException($failure);}
}
function sendBackup($raw){
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="mooz-'.gmdate('Ymd-His').'.json"');
    echo $raw;
    exit;
}
function uploadLeaf($file){
    $name=$file['full_path']??$file['name'];
    return is_string($name)&&$name!==''&&!preg_match('~[\\\\/\\x00-\\x1f]~',$name);
}
function archiveIndex(){
    $all=[];
    foreach(sql("SELECT k FROM mz_meta WHERE k LIKE 'safe:before:%'")->fetchAll() as $entry){
        $k=$entry['k'];
        $row=metaRow($k);
        $head=json_decode($row['file'],true,16,JSON_THROW_ON_ERROR)['header'];
        $all[$k]=['date'=>$head['created'],'order'=>$row['order']??0];
    }
    uasort($all,fn($a,$b)=>[$b['order'],$b['date']]<=>[$a['order'],$a['date']]);
    return $all;
}
function expiredArchive($k,$all){
    return isset($all[$k])&&$k!==array_key_first($all)&&strtotime($all[$k]['date'])<time()-30*86400;
}
function backupAction($action){
    global $db;
    check(function_exists('openssl_encrypt')&&function_exists('openssl_decrypt'),'Cần bật OpenSSL để sao lưu.');
    $db->beginTransaction();
    stockWriter();
    $layout=backupLayout();
    $key=vaultKey($action==='export_backup');
    if($action==='prune_archive'){
        $slot='safe:before:'.val('archive',24);
        check(isset($_POST['copied'])&&expiredArchive($slot,archiveIndex()),'Chỉ dọn bản quá 30 ngày đã lưu riêng, giữ bản mới nhất.');
        readBackup(metaRow($slot,true)['file'],$layout,$key);
        sql('DELETE FROM mz_meta WHERE k=?',[$slot]);
        logAdmin('Dọn một bản tự lưu đã hết hạn');
        commitShop();
        $_SESSION['message']='Đã dọn bản đã xác nhận.';
        go('/admin/?p=safety');
    }
    if($action==='download_before'){
        $id=val('archive',24);
        check(preg_match('/^[a-f0-9]{24}$/D',$id),'Bản lưu không hợp lệ.');
        $raw=metaRow('safe:before:'.$id)['file']??'';
        readBackup($raw,$layout,$key);
        logAdmin('Tải bản trước khôi phục');commitShop();sendBackup($raw);
    }
    if($action==='export_backup'){
        $raw=sealBackup($layout,businessRows($layout),$key);
        readBackup($raw,$layout,$key);
        putMeta('safe:size',['at'=>time(),'plain'=>strlen(base64_decode(json_decode($raw,true)['payload']))-28]);
        logAdmin('Xuất bản sao nghiệp vụ');commitShop();sendBackup($raw);
    }
    check(val('confirm_restore')==='KHÔI PHỤC'&&isset($_POST['accept_restore']),'Cần xác nhận và nhập KHÔI PHỤC.');
    check(!empty($_SESSION['restore_once'])&&hash_equals($_SESSION['restore_once'],val('restore_once')),'Phiên khôi phục đã hết. Tải lại trang.');
    unset($_SESSION['restore_once']);
    $upload=$_FILES['backup']??[];
    check(($upload['error']??null)===UPLOAD_ERR_OK&&$upload['size']<=16500000&&is_uploaded_file($upload['tmp_name'])
        &&uploadLeaf($upload)&&str_ends_with(strtolower($upload['name']),'.json'),'Chọn một tệp JSON hợp lệ, không dùng đường dẫn.');
    $new=readBackup(file_get_contents($upload['tmp_name']),$layout,$key);
    $current=businessRows($layout);
    $before=sealBackup($layout,$current,$key);
    readBackup($before,$layout,$key);
    $slot='safe:before:'.bin2hex(random_bytes(12));
    $archives=archiveIndex();
    check(count($archives)<5,'Đủ 5 bản tự lưu. Kiểm tra và dọn bản hết hạn trước khi khôi phục.');
    putMeta($slot,['file'=>$before,'order'=>1+($archives[array_key_first($archives)]['order']??0)]);
    check((metaRow($slot,true)['file']??null)===$before,'Không tạo được bản lưu an toàn.');
    foreach($layout as $table=>$fields){
        if($table==='mz_meta'){
            foreach($current[$table] as $row)sql('DELETE FROM mz_meta WHERE k=?',[$row['k']]);
        }else sql("DELETE FROM $table");
        $cols=implode(',',$fields);
        $marks=implode(',',array_fill(0,count($fields),'?'));
        $insert=$db->prepare("INSERT INTO $table ($cols) VALUES ($marks)");
        foreach($new[$table] as $row)$insert->execute(array_values($row));
    }
    check(businessRows($layout)===$new,'Dữ liệu đọc lại khác bản sao. Đã hủy khôi phục.');
    logAdmin('Khôi phục dữ liệu nghiệp vụ · Đã lưu trạng thái trước đó');
    commitShop();
    $_SESSION['message']='Đã khôi phục và lưu bản trước khi ghi đè.';
    go('/admin/?p=safety');
}
function assignStaff(){
    global $db;
    $role=val('new_role');
    check(isset($_POST['approve_role'])&&in_array($role,['customer','operator','viewer'],true),'Cần xác nhận thay đổi quyền.');
    $db->beginTransaction();stockWriter();
    $target=sql('SELECT id,login,role,hash FROM mz_users WHERE login=?'.(usingSqlite()?'':' FOR UPDATE'),[val('staff_login',32)])->fetch();
    check($target&&$target['hash']!=='!locked'&&$target['role']!=='admin'&&$target['role']!==$role,'Kiểm tra tài khoản. Không thể sửa quyền quản trị gốc.');
    sql('UPDATE mz_users SET role=? WHERE id=?',[$role,$target['id']]);
    putMeta('reset:'.$target['id'],[]);
    logAdmin('Phân quyền #'.$target['id'].' · '.$target['role'].' → '.$role);
    commitShop();
    $_SESSION['message']='Đã cập nhật quyền. Tài khoản cần đăng nhập lại.';
    go('/admin/?p=safety');
}
function safetyPage(){
    $info=metaRow('safe:size');
    $size=$info['plain']??null;
    $age=empty($info['at'])?'Chưa có mốc sao lưu web. Cần xuất và kiểm tra bản sao.':
        ((time()-$info['at']>86400?'Quá 24 giờ · Cần sao lưu lại. ':'Trong 24 giờ · ').
        (new DateTimeImmutable('@'.$info['at']))->setTimezone(new DateTimeZone('Asia/Ho_Chi_Minh'))->format('d/m/Y H:i').' giờ Việt Nam');
    $status=$size===null?'Chưa đo':(($size>=10800000?'Gần giới hạn · ':'').($size<10000?number_format($size,0,',','.').' byte':number_format($size/1000000,2,',','.').' MB').' / 12 MB');
    echo '<div class="heading"><h1>An toàn dữ liệu</h1><a class="btn" href="/admin/?p=reconcile">Đối soát kho</a></div>
    <article class="health"><strong>DB đang kết nối · '.(isset($GLOBALS['snapshot'])?'JSON thử nghiệm':(usingSqlite()?'SQLite':'MySQL PDO')).'</strong>
    <p><strong>'.h($age).'</strong></p><p>Lần xuất gần nhất trước mã hóa · '.$status.'</p>
    <p>Khóa web nằm cùng DB. Nếu chỉ lưu trên máy này, mất DB có thể mất cả khóa. Cần bản phục hồi CLI và khóa riêng ngoài máy.</p></article>
    <div class="safety-grid"><article><h2>Sao lưu nghiệp vụ</h2><p>Tệp JSON mã hóa gồm đơn, hàng hóa, tồn, tin nhắn và cấu hình bán hàng. Chỉ khôi phục trên cùng cửa hàng. Không gồm tài khoản, khóa và phiên đăng nhập.</p>';
    form('export_backup');echo '<button>Tải bản sao</button></form><h3>Trước các lần khôi phục</h3><small>Giờ Việt Nam · Bản mới nhất ở trên</small>';
    $archives=archiveIndex();
    foreach($archives as $k=>$head){
        $when=(new DateTimeImmutable($head['date']))->setTimezone(new DateTimeZone('Asia/Ho_Chi_Minh'));
        form('download_before');hidden('archive',substr($k,12));
        echo '<button>Tải #'.h(substr($k,-6)).' · '.$when->format('d/m/Y H:i:s').'</button></form>';
        if(expiredArchive($k,$archives)){
            form('prune_archive');hidden('archive',substr($k,12));
            echo '<label><input required type="checkbox" name="copied"> Đã lưu riêng và không còn cần bản này</label><button>Dọn bản hết hạn</button></form>';
        }
    }
    if(!$archives)echo '<p>Chưa có bản tự lưu.</p>';
    echo '<p>'.count($archives).'/5 bản · Giữ ít nhất 30 ngày và luôn giữ bản mới nhất.</p>';
    echo '</article><article class="restore-box"><h2>Khôi phục dữ liệu</h2><p>Ghi đè toàn bộ dữ liệu nghiệp vụ. Hãy dừng nhận đơn trước. Hệ thống kiểm tra tệp và lưu trạng thái hiện tại trước khi thay thế.</p>';
    form('restore_backup');
    hidden('restore_once',$_SESSION['restore_once']??=bin2hex(random_bytes(24)));
    echo '<label>Bản sao MooZ<input name="backup" type="file" accept=".json" required></label>';
    field('confirm_restore','Nhập KHÔI PHỤC để tiếp tục');
    echo '<label><input type="checkbox" required name="accept_restore"> Tôi xác nhận ghi đè dữ liệu</label><button class="danger">Khôi phục ngay</button></form></article>
      <article><h2>Phân quyền</h2><p>Vận hành được chuyển bước và ghi chú đơn. Chỉ xem được đọc đơn, kho và đối soát. Chỉ cấp quyền cho tài khoản nhân viên đã xác minh.</p>';
    form('staff_role');field('staff_login','Tên đăng nhập hiện có',submitted('staff_login'));
    echo '<label>Quyền mới<select name="new_role"><option value="viewer">Chỉ xem</option><option value="operator">Vận hành</option><option value="customer">Thu hồi quyền nhân viên</option></select></label>
    <label><input type="checkbox" name="approve_role" required> Đã xác minh đúng người và quyền</label><button>Cập nhật quyền</button></form></article></div>';
}
