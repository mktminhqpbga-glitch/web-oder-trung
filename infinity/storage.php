<?php
// Only use a sibling of the document root. Never fall back to a public DB.
function sqliteFolder(){
    $root=realpath($_SERVER['DOCUMENT_ROOT']??'');
    $dir=dirname(__DIR__).'/.mooz-private';
    if(!$root || $root!==__DIR__ || dirname($root)===$root || is_link($dir))return null;
    return $dir;
}
function sqliteSupport(){
    if(!extension_loaded('pdo_sqlite'))return 'Hosting chưa bật PDO SQLite. Hãy kiểm tra PHP Extensions hoặc hỏi nhà cung cấp.';
    $dir=sqliteFolder();
    if(!$dir || !@is_writable(is_dir($dir)?$dir:dirname($dir)))
        return 'Không có quyền ghi thư mục riêng bên ngoài htdocs. Không lưu file SQLite trong thư mục web.';
    return '';
}
function sqliteDB(bool $create=false){
    check(sqliteSupport()==='',sqliteSupport());
    $dir=sqliteFolder();
    if($create&&!is_dir($dir))check(@mkdir($dir,0700),'Hosting không cho tạo thư mục riêng ngoài htdocs.');
    $path=$dir.'/mooz.sqlite';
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
