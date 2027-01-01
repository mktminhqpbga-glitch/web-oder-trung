<?php
declare(strict_types=1);
if(!defined('MOOZ_ROOT'))exit;
require __DIR__.'/updater.php';
ini_set('display_errors','0');
ini_set('zend.exception_ignore_args','1');
function incident(Throwable $e){
    $id=bin2hex(random_bytes(6));
    $kind=$e instanceof PDOException?'db':($e instanceof DomainException?'user':'system');
    error_log(json_encode(['event'=>'mooz.error','id'=>$id,'kind'=>$kind,'utc'=>gmdate(DATE_ATOM),
        'scope'=>!empty($GLOBALS['admin'])?'admin':'shop']));
    return $id;
}
set_exception_handler(static function(Throwable $error){
    if(!headers_sent())http_response_code(500);
    exit('Không thể xử lý yêu cầu. Vui lòng thử lại hoặc liên hệ quản trị. Mã '.incident($error));
});
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; connect-src 'self' data: blob: https://*.alicdn.com; img-src 'self' https: data: blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
$local = in_array($_SERVER['SERVER_NAME'],['localhost','127.0.0.1'],true);
if (!$local && (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS']==='off')) exit('Vui lòng bật HTTPS và truy cập bằng https://');
ini_set('session.use_strict_mode','1');
session_name('mooz_php_v2');
session_start(['cookie_httponly'=>true,'cookie_secure'=>!$local,'cookie_samesite'=>'Lax']);
$_SESSION['csrf'] ??= bin2hex(random_bytes(24));
function shopText($s,$fallback=''){
    $s=(string)$s;
    $s=preg_replace('~(?:https?://)?(?:[a-z0-9-]+\.)*(?:1688|taobao|tmall|alicdn)\.com\b[^\s<>]*|\p{sc=Han}+~iu','',$s);
    return trim($s??'')!==''?trim($s):$fallback;
}
function h($s){
    $s=(string)$s;
    if(empty($GLOBALS['admin'])&&!str_starts_with($s,'data:image/')&&preg_match('~\p{sc=Han}|(?:1688|taobao|tmall|alicdn)\.com~iu',$s))$s=shopText($s);
    return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function go($url){header('Location: '.$url,true,303);exit;}
function check($ok,$msg='Dữ liệu chưa hợp lệ.'){if(!$ok)throw new DomainException($msg);}
function val($key,$max=200){
    $v=$_POST[$key]??'';
    check(is_string($v) && strlen($v)<=$max);
    return trim($v);
}
function num($key,$min=0,$max=10000000){
    $v=filter_var(val($key),FILTER_VALIDATE_INT);
    check($v!==false && $v>=$min && $v<=$max);
    return $v;
}
function form($action){
    echo '<form method="post"'.(in_array($action,['save','request_image','fill_images','restore_backup'],true)?' enctype="multipart/form-data"':'').'><input type="hidden" name="csrf"  value="'.h($_SESSION['csrf']).'"><input type="hidden" name="action" value="'.h($action).'">';
}
function field($name,$label,$value='',$type='text',$required=true){
    echo '<label>'.h($label).'<input name="'.h($name).'" type="'.$type.'" value="'.h($value).'" '.($required?'required':'').'></label>';
}
function sql($query,$args=[]){
    global $db;
    $stmt=$db->prepare($query);
    $stmt->execute($args);
    global $snapshot;
    if($snapshot && !$db->inTransaction() && preg_match('/^\s*(INSERT|DELETE|UPDATE|REPLACE)\b/i',$query))$snapshot->save($db);
    return $stmt;
}
require __DIR__.'/storage.php';
require __DIR__.'/json-store.php';
$snapshot=null;
function connectDB($cfg){
    if(($cfg['engine']??'')==='json')return jsonDB($cfg);
    if(($cfg['engine']??'')==='sqlite')return sqliteDB(false,$cfg['guard']??null);
    [$host,$name,$user,$pass]=$cfg;
    $mysql=new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4",$user,$pass,
      [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $mysql->exec("SET time_zone = '+00:00'");
    return $mysql;
}
function moneyText($n){return number_format($n,0,',','.').' ₫';}
function money($n){
    return '<span class="money">'.number_format($n,0,',','.').' <span>₫</span></span>';
}
function price($p,$s){$fen=isset($p['id'])?sellingFen($p):$p['fen'];$unit=intdiv($fen*$s['rate']+50,100);return $unit+intdiv($unit*$s['fee']+50,100);}
function runningVersion():string{
    static $version;
    return $version??=releaseVersion(ltrim(MOOZ_ASSETS,'/'));
}
function page($title){
    global $public;
    echo '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.h($title).' · MooZ</title><link rel="stylesheet" href="'.MOOZ_ASSETS.'/shop.css?v='.str_replace('.','',runningVersion()).'"><body class="'.($title==='Quản trị'?'seller':'store').'"><a class="skip-main" href="#main-content">Đến nội dung chính</a><header><a class="logo" href="/">'.(isset($public)&&$title!=='Quản trị'?brand($public):'MooZ').'</a>';
}
function finish(){
    global $admin,$install;
    if($admin&&!$install)echo '<small data-version="'.runningVersion().'">MooZ '.runningVersion().'</small>';
    echo '</main>';
    if(!$admin&&!$install)echo '<footer><a class="logo" href="/" data-version="'.runningVersion().'">MooZ '.runningVersion().'</a><nav aria-label="Cuối trang"><a href="/?p=shop#shop">Sản phẩm</a><a href="/?p=links">Đặt theo link</a><a href="/?p=orders">Theo dõi đơn</a><a href="/?p=chat">Chat hỗ trợ</a></nav></footer>';
    if(!$admin&&!$install&&isset($GLOBALS['public']))storeFooter();
    echo '</body></html>';exit;
}
function notice($message){
    if(!$message)return;
    $kind=preg_match('/^(Không |Lỗi|Thiếu|Cần |Chưa |Vui lòng|Dữ liệu chưa|Sai )/u',$message)?'attention':
        (preg_match('/^(Đã lưu|Đã tạo|Đã gửi|Đã cập nhật|Đã chuyển|Đã thêm|Đã đăng|Đặt hàng thành công)/u',$message)?'confirmed':'info');
    echo '<p role="status" class="'.$kind.'">'.h($message).'</p>';
}
function authInput(){
    global $admin;
    if($admin&&is_string($_POST['login']??null)&&str_contains($_POST['login'],'@'))
        check(false,'Tên đăng nhập admin không phải email. Hãy nhập tên đã tạo khi cài đặt.');
    $login=strtolower(val('login',32));
    $pass=$_POST['password']??'';
    check(preg_match('/^[a-z0-9._-]{4,32}$/D',$login)&&is_string($pass)&&strlen($pass)>=12&&strlen($pass)<=72,'Tên 4–32 ký tự không dấu, mật khẩu 12–72 byte.');
    return [$login,$pass];
}
function authFields(){
    global $admin;
    if($admin)echo '<label>Tên đăng nhập<input name="login" autocomplete="username" aria-describedby="login-help" required><small id="login-help">Tên đăng nhập admin không phải email.</small></label>';
    else field('login','Tên đăng nhập');
    field('password','Mật khẩu (12–72 byte)','','password');
}
$config=MOOZ_ROOT.'/config.php';
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
$admin=str_starts_with($path,'/admin');
$updates=str_starts_with($path,'/admin/updates');
$install=str_starts_with($path,'/install');
$post=$_SERVER['REQUEST_METHOD']==='POST';
if($post && (!is_string($_POST['csrf']??null)||!hash_equals($_SESSION['csrf'],$_POST['csrf']))){
    http_response_code(403);exit('Phiên đã hết hạn. Hãy tải lại trang.');
}
$error=$_SESSION['message']??'';
unset($_SESSION['message']);
if(!is_file($config)){
    if(PHP_VERSION_ID<80100 || PHP_INT_SIZE<8)exit('Cần PHP 8.1+ 64-bit.');
    if(!$install)go('/install/');
    $proof='owner-'.($_SESSION['proof']??=bin2hex(random_bytes(12))).'.txt';
    $mode=$_GET['db']??'json';
    $json=!in_array($mode,['sqlite','guard','mysql'],true);
    $sqlite=$mode!=='mysql';
    $unsupported=$sqlite?sqliteSupport():(extension_loaded('pdo_mysql')?'':'Hosting chưa bật PDO MySQL.');
    $guarded=$sqlite&&extension_loaded('pdo_sqlite')&&($unsupported!==''||($_GET['db']??'')==='guard');
    if($guarded)$unsupported='';
    if($json){$guarded=false;$unsupported=jsonSupport();}
    // A pending session from 1.2.1 used a different HTTP challenge.
    if(($_SESSION['guard']['version']??0)!==2)unset($_SESSION['guard']);
    $step='Xác minh';
    $keep=static fn($key)=>is_string($_POST[$key]??null)?substr($_POST[$key],0,200):'';
    if($post)try{
        check(is_file(MOOZ_ROOT.'/'.$proof)&&filesize(MOOZ_ROOT.'/'.$proof)===0,'Chưa tìm thấy file xác minh trong htdocs.');
        $probe=val('mode')==='probe';
        check(!$unsupported,$unsupported);
        if($json){
            check(!$probe);
            $step='Thông tin quản trị';
            authInput();
            $step='Tạo kho JSON';
            $cfg=['engine'=>'json','id'=>bin2hex(random_bytes(20)),'key'=>bin2hex(random_bytes(32))];
            $db=jsonDB($cfg,true);
        }elseif($sqlite){
            check(!$probe);
            if($guarded){
                if(val('action')==='prepare'){
                    $_SESSION['guard']??=prepareGuard();
                    go('/install/?db=guard');
                }
                $guard=$_SESSION['guard']??null;
                check($guard&&hash_equals('mooz-'.$guard['marker'],val('guard_token')),'Chưa xác minh được bảo vệ thư mục.');
                verifyGuard($guard);
            }
            $step='Thông tin quản trị';
            authInput();
            $step='Khởi tạo SQLite';
            $cfg=['engine'=>'sqlite'];
            if($guarded)$cfg['guard']=$guard;
            $db=sqliteDB(true,$cfg['guard']??null);
        }else{
            $step='Thông tin MySQL';
            $cfg=[val('host'),val('database'),val('user'),$_POST['dbpass']??''];
            check(preg_match('/^[a-zA-Z0-9.-]+$/D',$cfg[0])&&preg_match('/^[a-zA-Z0-9_]+$/D',$cfg[1])&&is_string($cfg[3])&&$cfg[2]!=='','Kiểm tra Hostname (không kèm https:// hay cổng), tên database và username đầy đủ.');
            $step='Kết nối MySQL';
            $db=connectDB($cfg);
        }
        if($probe){
            $db->query('SELECT 1')->fetchColumn();
            $error='Kết nối MySQL thành công. Chưa tạo bảng. Nhập lại mật khẩu MySQL và thông tin quản trị rồi bấm Cài đặt MooZ.';
        }else{
            $step='Thông tin quản trị';
            [$login,$pass]=authInput();
            $step='Đọc schema.php';
            $schema=require __DIR__.($sqlite?'/sqlite-schema.php':'/schema.php');
            foreach(explode(';',trim($schema)) as $i=>$query){
                if(!trim($query))continue;
                $step='Tạo bảng số '.($i+1);
                $db->exec($query);
            }
            $step='Kiểm tra tài khoản hiện có';
            check(!sql('SELECT 1 FROM mz_users LIMIT 1')->fetchColumn(),'Database đã có tài khoản. Dùng database mới hoặc khôi phục cấu hình cũ.');
            $step='Tạo quản trị viên';
            $db->beginTransaction();
            sql("INSERT INTO mz_users(id,login,hash,role) VALUES(1,?,?,'admin')",[$login,password_hash($pass,PASSWORD_DEFAULT)]);
            $step='Tạo cấu hình shop';
            sql('INSERT INTO mz_settings(id) VALUES(1)');
            $step='Ghi config.php';
            $file=fopen($config,'x');
            check($file!==false,'Không tạo được config.php. Kiểm tra quyền ghi htdocs.');
            $content='<?php if(!defined("MOOZ_CONFIG"))exit; return '.var_export($cfg,true).';';
            try{
                check(fwrite($file,$content)===strlen($content)&&fclose($file),'Không ghi đủ config.php. Kiểm tra quyền ghi và dung lượng hosting.');
                $step='Xác nhận giao dịch';
                commitShop();
            }catch(Throwable $e){unlink($config);throw $e;}
            if($guarded)@unlink(guardedDir($guard['id']).'/control.txt');
            unlink(MOOZ_ROOT.'/'.$proof);
            $_SESSION=['message'=>'Đã cài đặt. Hãy đăng nhập quản trị.'];
            go('/admin/');
        }
    }catch(Throwable $e){
        try{if(isset($db)&&$db->inTransaction())$db->rollBack();}catch(Throwable){}
        // Never output driver messages, credentials, SQL or server paths.
        $code=$e instanceof PDOException?(int)($e->errorInfo[1]??$e->getCode()):0;
        $hint=$sqlite?'Kiểm tra quyền ghi, dung lượng, khóa file và hỗ trợ SQLite của hosting.':match($code){
            1045,1698=>'MySQL từ chối đăng nhập. Kiểm tra MySQL Username và mật khẩu hosting của đúng tài khoản.',
            1044=>'Tài khoản không được truy cập database này. Đối chiếu tên đầy đủ và tiền tố tài khoản.',
            1049=>'Không tìm thấy database. Tạo database rồi chép đầy đủ tên gồm tiền tố.',
            2002,2003,2005=>'Không kết nối được máy chủ. Chép đúng MySQL Hostname trong MySQL Databases, không dùng tên miền shop.',
            1040,1203,1226=>'Máy chủ đang giới hạn kết nối. Đợi vài phút rồi thử lại.',
            1142,1143=>'Thiếu quyền trên bảng. Kiểm tra tài khoản và quyền của database.',
            1062=>'Đã có dữ liệu trùng. Không xóa bảng. Kiểm tra bản cài cũ.',
            1064,1071,1118,1273=>'Máy chủ không chấp nhận cấu trúc bảng. Kiểm tra phiên bản MySQL.',
            2006,2013=>'Mất kết nối MySQL. Kiểm tra trạng thái database trước khi thử lại.',
            default=>'Kiểm tra bước này trong bảng điều khiển hosting. Chỉ chia sẻ tên bước và mã lỗi.',
        };
        $error=$step.($code?' ('.($sqlite?'SQLite':'MySQL').' '.$code.')':'').' — '.($e instanceof DomainException?$e->getMessage():$hint);
    }
    page('Cài đặt');
    echo '</header><main id="main-content" tabindex="-1" class="small"><h1>Cài đặt cửa hàng</h1>';
    if($json)echo '<h2>JSON · '.runningVersion().'</h2><p>Dành cho cửa hàng thử. Dữ liệu được mã hóa trong file. Không cần nhập MySQL.</p><a href="?db=mysql">Dùng MySQL</a> · <a href="?db=sqlite">Dùng SQLite</a>';
    else echo '<p><a href="/install/?db=json">Cài bằng JSON, không kiểm tra HTTP 403 →</a></p>';
    if($guarded)echo '<h2>SQLite · Hosting giới hạn · '.runningVersion().'</h2><p>Kiểm tra chặn tải file trong thư mục riêng trước khi tạo dữ liệu.</p><a href="?db=mysql">Dùng MySQL</a>';
    elseif(!$json)echo $sqlite?'<h2>SQLite</h2><p>Tự tạo dữ liệu riêng bên ngoài htdocs. Chỉ cần xác minh quyền sở hữu và tạo quản trị viên.</p><a href="?db=mysql">Dùng MySQL</a>':'<a href="?db=sqlite">Dùng SQLite</a>';
    if($unsupported){notice($unsupported);finish();}
    echo '<p>Trong File Manager, tạo một file trống ngay trong htdocs với tên sau rồi giữ nguyên cửa sổ này.</p><code>'.$proof.'</code>';
    notice($error);
    if($guarded&&!isset($_SESSION['guard'])){
        form('prepare');
        echo '<button>Kiểm tra bảo vệ thư mục</button></form>';
        finish();
    }
    form('install');
    if($guarded){
        echo '<p id="guard-status" data-path="/mz-store-'.h($_SESSION['guard']['id']).'/">Đang kiểm tra… Nếu quá 15 giây, kiểm tra file verify.js và bật JavaScript.</p>
              <input type="hidden" name="guard_token"><button type="button" id="retry-guard" hidden>Kiểm tra lại</button><script defer src="'.MOOZ_ASSETS.'/verify.js?v=122"></script>';
    }
    if(!$sqlite){
        field('host','MySQL Hostname',$keep('host'));
        field('database','MySQL Database Name',$keep('database'));
        field('user','MySQL Username',$keep('user'));
        field('dbpass','MySQL Password','','password',false);
        echo '<button name="mode" value="probe" formnovalidate>Kiểm tra MySQL</button><p>Chỉ kiểm tra kết nối, không tạo bảng. Mật khẩu luôn được xóa khỏi biểu mẫu sau khi gửi.</p>';
    }
    echo '<h2>Quản trị viên đầu tiên</h2>';field('login','Tên đăng nhập',$keep('login'));field('password','Mật khẩu (12–72 byte)','','password');
    echo '<button id="install-submit"'.($guarded?' disabled':'').'>Cài đặt MooZ</button></form>';finish();
}
if($install)go('/admin/');
define('MOOZ_CONFIG',true);
try{$db=connectDB(require $config);}catch(Throwable $e){http_response_code(503);exit('Không mở được cơ sở dữ liệu. Mã '.incident($e));}
$user=sql('SELECT id,login,role,hash FROM mz_users WHERE id=?',[$_SESSION['uid']??0])->fetch();
if(isset($_SESSION['uid'])&&(!$user||!hash_equals(hash('sha256',$user['hash']),$_SESSION['auth']??'')
    ||($_SESSION['login_role']??'')!==$user['role'])){
    $_SESSION=['csrf'=>bin2hex(random_bytes(24))];session_regenerate_id(true);$user=false;
}
$rootAdmin=($user['role']??'')==='admin';
$manager=in_array($user['role']??'',['admin','operator','viewer'],true);
$canOperate=$rootAdmin||($user['role']??'')==='operator';
$owner=$user?'acct:'.$user['id']:($_SESSION['guest']??='visit:'.bin2hex(random_bytes(20)));
require __DIR__."/helpers.php";
$settings=sql('SELECT * FROM mz_settings WHERE id=1')->fetch();
$stages=['Đã đặt','Đã xác nhận','Đang xử lý','Hàng về kho','Đang giao','Đã giao','Hoàn thành'];
$tab=$updates?'updates':(is_string($_GET['p']??null)?$_GET['p']:'shop');
staffGate();
$routes=$admin?['safety','reconcile','orders','links','chat','products','settings','banners','content','logo','announcement','inventory','photo','ai']:['account','reset','quotes','shop','detail','cart','orders','login','chat','links'];
$validPaths=['/','/index.php','/admin','/admin/','/admin/index.php','/admin/updates','/admin/updates/','/admin/updates/index.php'];
if(!in_array($path,$validPaths,true)||isset($_GET['p'])&&!in_array($_GET['p'],$routes,true)){
    http_response_code(404);
    page('Không tìm thấy trang');
    echo '</header><main id="main-content" tabindex="-1" class="small"><article><small>404</small><h1>Không tìm thấy trang</h1><p>Đường dẫn không tồn tại hoặc đã thay đổi.</p>';
    echo $admin&&$manager?'<a class="btn" href="/admin/?p=links">Mở link khách gửi</a>':'<a class="btn" href="/">Về trang chủ</a>';
    echo '</article>';finish();
}
if(!$post&&!$admin&&$tab==='shop'&&queryText('public_revision')==='1'){
    header('Content-Type: application/json');
    echo json_encode(['revision'=>liveVersion()]);
    exit;
}
if($post&&$admin&&$rootAdmin&&$tab==='products'&&($_POST['action']??'')==='ai')serveAI();
if($post)try{
    if($admin&&$updates&&$rootAdmin&&val('action')==='release'){
        // Don't hold the JSON order lock during outbound HTTPS.
        $snapshot=null;
        $db=null;
        try{
            $_SESSION['message']=updateShop(val('operation'),val('current'));
        }catch(Throwable $e){
            $_SESSION['message']=$e instanceof DomainException?$e->getMessage():'Không thể cập nhật. Kiểm tra kết nối GitHub, dung lượng và quyền ghi.';
        }
        go('/admin/updates/');
    }
    require __DIR__.'/actions.php';
}catch(Throwable $e){
    $incident=incident($e);
    if($db->inTransaction())$db->rollBack();
    if(($_POST['response']??'')==='json'&&($_POST['action']??'')==='add'&&$e instanceof DomainException){
        header('Content-Type: application/json');
        echo json_encode(['error'=>$e->getMessage()]);
        exit;
    }
    $error=$e instanceof DomainException?$e->getMessage():'Không lưu được. Kiểm tra dữ liệu và thử lại. Mã '.$incident;
}
page($admin?'Quản trị':'Đặt hàng Trung Quốc');
require __DIR__.'/views.php';
finish();
