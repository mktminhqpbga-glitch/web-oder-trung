<?php
// Prefer a sibling of the document root. Guarded storage requires a separate setup challenge.
function sqliteFolder(){
    $root=realpath($_SERVER['DOCUMENT_ROOT']??'');
    $dir=dirname(MOOZ_ROOT).'/.mooz-private';
    if(!$root || $root!==MOOZ_ROOT || dirname($root)===$root || is_link($dir))return null;
    return $dir;
}
function sqliteSupport(){
    if(!extension_loaded('pdo_sqlite'))return 'Hosting chưa bật PDO SQLite. Hãy kiểm tra PHP Extensions hoặc hỏi nhà cung cấp.';
    $dir=sqliteFolder();
    if(!$dir || !@is_writable(is_dir($dir)?$dir:dirname($dir)))
        return 'Không có quyền ghi thư mục riêng bên ngoài htdocs.';
    return '';
}
function sqliteDB(bool $create=false,?array $guard=null){
    if($guard){
        $dir=verifyGuard($guard);
        $path=$dir.'/data-'.$guard['file'].'.sqlite';
    }else{
        check(sqliteSupport()==='',sqliteSupport());
        $dir=sqliteFolder();
        if($create&&!is_dir($dir))check(@mkdir($dir,0700),'Hosting không cho tạo thư mục riêng ngoài htdocs.');
        $path=$dir.'/mooz.sqlite';
    }
    check(realpath($dir)===$dir&&!is_link($path),'Thư mục dữ liệu không hợp lệ.');
    if(!$create)check(is_file($path)&&filesize($path)>0,'Thiếu dữ liệu SQLite. Hãy khôi phục bản sao lưu.');
    $db=new PDO('sqlite:'.$path,null,null,[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT=>5,
        PDO::SQLITE_ATTR_OPEN_FLAGS=>PDO::SQLITE_OPEN_READWRITE|($create?PDO::SQLITE_OPEN_CREATE:0)
    ]);
    $db->exec('PRAGMA foreign_keys=ON');
    return $db;
}
function usingSqlite(){
    global $db;
    return $db->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite';
}

// Apache-only alternative for accounts restricted to the document root.
// Keep the legacy rule for already installed shops. New installs allow one harmless control.
function guardedDir($id){
    check(is_string($id)&&preg_match('/^[a-f0-9]{40}$/D',$id),'Mã thư mục không hợp lệ.');
    $dir=MOOZ_ROOT.'/mz-store-'.$id;
    check(realpath($dir)===$dir&&!is_link($dir),'Không tìm thấy thư mục dữ liệu hoặc thư mục đã đổi.');
    return $dir;
}
function guardRules($marker,$version=1){
    if($version===2)return "Require all denied\n<Files \"control.txt\">\nRequire all granted\n</Files>\n";
    return "Require all denied\nErrorDocument 403 \"mooz-$marker\"\n";
}
function prepareGuard(){
    $id=bin2hex(random_bytes(20));
    $marker=bin2hex(random_bytes(16));
    $dir=MOOZ_ROOT.'/mz-store-'.$id;
    check(@mkdir($dir,0700),'Không tạo được thư mục bảo vệ trong htdocs.');
    $rules=guardRules($marker,2);
    check(file_put_contents($dir.'/.htaccess',$rules)===strlen($rules),'Hosting không cho ghi .htaccess.');
    $control='mooz-'.$marker;
    check(file_put_contents($dir.'/control.txt',$control)===strlen($control),'Không tạo được file đối chứng.');
    foreach(['check.txt','check.sqlite','check.sqlite-journal'] as $name)
        check(file_put_contents($dir.'/'.$name,'test')===4,'Không tạo được file kiểm tra.');
    return ['version'=>2,'id'=>$id,'marker'=>$marker,'file'=>bin2hex(random_bytes(24))];
}
function verifyGuard($cfg){
    $dir=guardedDir($cfg['id']);
    check(!is_link($dir.'/.htaccess')&&@file_get_contents($dir.'/.htaccess')===guardRules($cfg['marker'],$cfg['version']??1),
        'Quy tắc bảo vệ dữ liệu bị thiếu hoặc thay đổi. Không thể mở SQLite.');
    return $dir;
}
