<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; img-src 'self' https: data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
$local = in_array($_SERVER['SERVER_NAME'],['localhost','127.0.0.1'],true);
if (!$local && (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS']==='off')) exit('Vui lòng bật HTTPS và truy cập bằng https://');
ini_set('session.use_strict_mode','1');
session_name('mooz_php');
session_start(['cookie_httponly'=>true,'cookie_secure'=>!$local,'cookie_samesite'=>'Lax']);
$_SESSION['csrf'] ??= bin2hex(random_bytes(24));
function h($s){return htmlspecialchars((string)$s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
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
    echo '<form method="post"><input type="hidden" name="csrf" value="'.h($_SESSION['csrf']).'"><input type="hidden" name="action" value="'.h($action).'">';
}
function field($name,$label,$value='',$type='text',$required=true){
    echo '<label>'.h($label).'<input name="'.h($name).'" type="'.$type.'" value="'.h($value).'" '.($required?'required':'').'></label>';
}
function sql($query,$args=[]){
    global $db;
    $stmt=$db->prepare($query);
    $stmt->execute($args);
    return $stmt;
}
function connectDB($cfg){
    [$host,$name,$user,$pass]=$cfg;
    return new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4",$user,$pass,
      [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
}
function money($n){return number_format($n,0,',','.').' ₫';}
function price($p,$s){return intdiv($p['fen']*$s['rate']*(100+$s['fee'])+5000,10000);}
function page($title){
    echo '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.h($title).' · MooZ</title><link rel="stylesheet" href="/shop.css"><body><header><a class="logo" href="/">MooZ</a>';
}
function finish(){echo '</main></body></html>';exit;}
function notice($message){if($message)echo '<p role="status">'.h($message).'</p>';}
function authInput(){
    $login=strtolower(val('login',32));
    $pass=$_POST['password']??'';
    check(preg_match('/^[a-z0-9._-]{4,32}$/D',$login)&&is_string($pass)&&strlen($pass)>=12&&strlen($pass)<=72,'Tên 4–32 ký tự không dấu, mật khẩu 12–72 byte.');
    return [$login,$pass];
}
function authFields(){
    field('login','Tên đăng nhập');
    field('password','Mật khẩu (12–72 byte)','','password');
}
$config=__DIR__.'/config.php';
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
    if(PHP_VERSION_ID<80100 || PHP_INT_SIZE<8 || !extension_loaded('pdo_mysql'))exit('Cần PHP 8.1+ 64-bit và PDO MySQL.');
    if(!$install)go('/install/');
    $proof='owner-'.($_SESSION['proof']??=bin2hex(random_bytes(12))).'.txt';
    if($post)try{
        check(is_file(__DIR__.'/'.$proof)&&filesize(__DIR__.'/'.$proof)===0,'Chưa tìm thấy file xác minh trong htdocs.');
        [$login,$pass]=authInput();
        $cfg=[val('host'),val('database'),val('user'),$_POST['dbpass']??''];
        check(preg_match('/^[a-zA-Z0-9.-]+$/D',$cfg[0])&&preg_match('/^[a-zA-Z0-9_]+$/D',$cfg[1])&&is_string($cfg[3]));
        $db=connectDB($cfg);
        foreach(explode(';',trim(require __DIR__.'/schema.php')) as $query)if(trim($query))$db->exec($query);
        check(!sql('SELECT 1 FROM mz_users LIMIT 1')->fetchColumn(),'Database đã có tài khoản. Dùng database mới hoặc khôi phục cấu hình cũ.');
        $db->beginTransaction();
        sql("INSERT INTO mz_users(id,login,hash,role) VALUES(1,?,?,'admin')",[$login,password_hash($pass,PASSWORD_DEFAULT)]);
        sql('INSERT INTO mz_settings(id) VALUES(1)');
        $file=fopen($config,'x');
        check($file!==false,'Không tạo được config.php. Kiểm tra quyền ghi htdocs.');
        $content='<?php if(!defined("MOOZ_CONFIG"))exit; return '.var_export($cfg,true).';';
        try{
            check(fwrite($file,$content)===strlen($content)&&fclose($file));
            $db->commit();
        }catch(Throwable $e){unlink($config);throw $e;}
        unlink(__DIR__.'/'.$proof);
        $_SESSION=['message'=>'Đã cài đặt. Hãy đăng nhập quản trị.'];
        go('/admin/');
    }catch(Throwable $e){
        if(isset($db)&&$db->inTransaction())$db->rollBack();
        $error=$e instanceof DomainException?$e->getMessage():'Không cài được. Kiểm tra PHP 8.1+, PDO MySQL, thông tin database và quyền ghi.';
    }
    page('Cài đặt');
    echo '</header><main class="small"><h1>Cài đặt cửa hàng</h1><p>Trong File Manager, tạo một file trống ngay trong htdocs với tên sau rồi giữ nguyên cửa sổ này.</p><code>'.$proof.'</code>';
    notice($error);form('install');
    field('host','MySQL Hostname');field('database','MySQL Database Name');field('user','MySQL Username');field('dbpass','MySQL Password','','password',false);
    echo '<h2>Quản trị viên đầu tiên</h2>';authFields();
    echo '<button>Cài đặt MooZ</button></form>';finish();
}
if($install)go('/admin/');
define('MOOZ_CONFIG',true);
try{$db=connectDB(require $config);}catch(Throwable $e){http_response_code(503);exit('Không kết nối được MySQL. Kiểm tra config.php.');}
$user=sql('SELECT id,login,role FROM mz_users WHERE id=?',[$_SESSION['uid']??0])->fetch();
$manager=($user['role']??'')==='admin';
$owner=$user?'u'.$user['id']:($_SESSION['guest']??=bin2hex(random_bytes(20)));
require __DIR__."/helpers.php";
$settings=sql('SELECT * FROM mz_settings WHERE id=1')->fetch();
$stages=['Đã đặt','Xác nhận đơn hoặc cọc','Shop đã đặt','Hàng về kho','Đang giao','Đã giao'];
$tab=$updates?'updates':(is_string($_GET['p']??null)?$_GET['p']:'shop');
if($post)try{
    require __DIR__.'/actions.php';
}catch(Throwable $e){
    if($db->inTransaction())$db->rollBack();
    $error=$e instanceof DomainException?$e->getMessage():'Không lưu được. Kiểm tra dữ liệu và thử lại.';
}
page($admin?'Quản trị':'Đặt hàng Trung Quốc');
require __DIR__.'/views.php';
finish();
