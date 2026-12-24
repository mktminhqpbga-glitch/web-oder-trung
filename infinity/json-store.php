<?php
// Single-shop preview storage. Mirror the application's fixed schema in RAM.
// Lock the stable sidecar, not the snapshot which is replaced on each save.
final class MoozSnapshot {
    private const TABLES=['mz_users','mz_attempts','mz_settings','mz_products','mz_links','mz_orders','mz_messages','mz_banners'];
    private const PREFIX="<?php exit; ?>\n";
    private $lock;
    private string $path;
    private string $key;
    public function __construct(array $cfg, private bool $write){
        check(preg_match('/^[a-f0-9]{40}$/D',$cfg['id']));
        $this->key=hex2bin($cfg['key']);
        $base=MOOZ_ROOT.'/mz-json-'.$cfg['id'];
        $this->path=$base.'.php';
        $this->lock=fopen($base.'-lock.php','c');
        check($this->lock&&flock($this->lock,$write?LOCK_EX:LOCK_SH),'Hosting không cho khóa file dữ liệu.');
    }
    public function open(bool $new):PDO {
        $pdo=new PDO('sqlite::memory:',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
        $pdo->exec('PRAGMA temp_store=MEMORY');
        $pdo->exec(require __DIR__.'/sqlite-schema.php');
        if($new){
            check(!file_exists($this->path));
            return $pdo;
        }
        $raw=file_get_contents($this->path);
        check(is_string($raw)&&str_starts_with($raw,self::PREFIX));
        $bytes=base64_decode(substr($raw,strlen(self::PREFIX)),true);
        check($bytes!==false&&strlen($bytes)>28);
        $plain=openssl_decrypt(substr($bytes,28),'aes-256-gcm',$this->key,OPENSSL_RAW_DATA,substr($bytes,0,12),substr($bytes,12,16));
        check($plain!==false);
        $tables=json_decode($plain,true,32,JSON_THROW_ON_ERROR);
        foreach(self::TABLES as $name){
            if($name==='mz_banners'&&!array_key_exists($name,$tables))continue; // v1.3
            check(isset($tables[$name])&&is_array($tables[$name]));
            $cols=$pdo->query("PRAGMA table_info($name)")->fetchAll(PDO::FETCH_COLUMN,1);
            $marks=implode(',',array_fill(0,count($cols),'?'));
            $stmt=$pdo->prepare("INSERT INTO $name VALUES($marks)");
            foreach($tables[$name] as $row){
                // Reserved, disabled envelope survives a round-trip through 1.6.x.
                if($name==='mz_banners'&&(int)$row['id']===-1){
                    $put=$pdo->prepare('INSERT INTO mz_meta(k,body) VALUES(?,?)');
                    foreach(json_decode($row['photo'],true,32,JSON_THROW_ON_ERROR) as $pair)$put->execute($pair);
                    continue;
                }
                check(array_keys($row)===$cols);
                $stmt->execute(array_values($row));
            }
        }
        return $pdo;
    }
    public function storedBytes():int {
        clearstatcache(true,$this->path);
        return (int)filesize($this->path);
    }
    public function save(PDO $pdo):void {
        check($this->write);
        $tables=[];
        foreach(self::TABLES as $name)$tables[$name]=$pdo->query("SELECT * FROM $name")->fetchAll();
        $meta=$pdo->query('SELECT k,body FROM mz_meta')->fetchAll(PDO::FETCH_NUM);
        // Keep the legacy JSON envelope. Escaping base64 slashes at every level
        // otherwise consumes the shared snapshot budget several times.
        $flags=JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES;
        if($meta)$tables['mz_banners'][]=['id'=>-1,'headline'=>'','photo'=>json_encode($meta,$flags),'enabled'=>0];
        $json=json_encode($tables,$flags);
        $iv=random_bytes(12);
        $encrypted=openssl_encrypt($json,'aes-256-gcm',$this->key,OPENSSL_RAW_DATA,$iv,$tag);
        check($encrypted!==false);
        $payload=self::PREFIX.base64_encode($iv.$tag.$encrypted);
        check(strlen($payload)<950000,'Kho thử gần 1 MB. Hãy sao lưu và chuyển sang cơ sở dữ liệu lớn hơn.');
        $tmp=$this->path.'.'.bin2hex(random_bytes(12)).'.php';
        try {
            check(file_put_contents($tmp,$payload)===strlen($payload)&&file_get_contents($tmp)===$payload
                &&rename($tmp,$this->path),'Không ghi được kho JSON. Kiểm tra dung lượng và quyền ghi htdocs.');
        } finally {
            if(file_exists($tmp))unlink($tmp);
        }
    }
}
function jsonSupport(){
    if(!extension_loaded('pdo_sqlite'))return 'Cần PDO SQLite để xử lý truy vấn trong bộ nhớ.';
    if(!function_exists('openssl_encrypt')||!function_exists('openssl_decrypt')||
       !in_array('aes-256-gcm',openssl_get_cipher_methods(),true))return 'Cần OpenSSL hỗ trợ AES-256-GCM.';
    if(!function_exists('flock'))return 'Hosting cần hỗ trợ khóa file.';
    return '';
}
function jsonDB(array $cfg,bool $new=false){
    global $snapshot,$post;
    check(jsonSupport()==='',jsonSupport());
    $snapshot=new MoozSnapshot($cfg,$post);
    return $snapshot->open($new);
}
function commitShop(){
    global $db,$snapshot;
    // JSON uses a disposable in-memory transaction. If disk save fails,
    // leave it open so the request error handler can roll back before rendering.
    $snapshot?->save($db);
    $db->commit();
}
