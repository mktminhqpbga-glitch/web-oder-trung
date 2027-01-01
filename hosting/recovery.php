<?php
// Offline only. Run outside the web root, with the unpacked build as working directory.
if(PHP_SAPI!=='cli')exit;
umask(0077);
ini_set('display_errors','0');
ini_set('zend.exception_ignore_args','1');
set_error_handler(static function(){throw new RuntimeException();});
function check($ok,$msg=''){if(!$ok)throw new DomainException($msg);}
function sql($query,$args=[]){
    global $db;
    $s=$db->prepare($query);
    $s->execute($args);
    return $s;
}
function privatePath($path){
    $dir=realpath(dirname($path));
    check($dir!==false&&!str_starts_with($dir.'/',MOOZ_ROOT.'/')&&!is_link($path));
    if(file_exists($path))check(is_file($path)&&(fileperms($path)&0077)===0);
    return $path;
}
function writeNew($path,$data){
    $f=fopen($path,'xb');
    check(fwrite($f,$data)===strlen($data)&&fsync($f));
    fclose($f);
    check(file_get_contents($path)===$data);
}
function manifest(){
    return sql('SELECT id,login,role FROM mz_users ORDER BY id')->fetchAll();
}
try{
    define('MOOZ_ROOT',getcwd());
    define('MOOZ_CONFIG',true);
    $_SERVER['DOCUMENT_ROOT']=MOOZ_ROOT;
    $mode=$argv[1]??'';
    $path=privatePath($argv[2]??'');
    if($mode==='keygen'){
        writeNew($path,random_bytes(32));
        exit("OK keygen\n");
    }
    check(in_array($mode,['export','verify','recover-empty','issue','activate'],true));
    $key=file_get_contents($path);
    check(strlen($key)===32);
    $file=privatePath($argv[3]??'');
    $restore=$mode==='recover-empty';
    $cfg=require MOOZ_ROOT.'/config.php';
    require MOOZ_ROOT.'/storage.php';
    require MOOZ_ROOT.'/json-store.php';
    $snapshot=null;
    $post=true;
    if(($cfg['engine']??'')==='json')$db=jsonDB($cfg,$restore);
    elseif(($cfg['engine']??'')==='sqlite')$db=sqliteDB(false,$cfg['guard']??null);
    else{
        [$host,$name,$login,$pass]=$cfg;
        $db=new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4",$login,$pass,
            [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
        $db->exec("SET time_zone='+00:00'");
    }
    require MOOZ_ROOT.'/helpers.php';
    $db->beginTransaction();
    stockWriter();
    if(in_array($mode,['issue','activate'],true)){
        // Only the holder of the recovery key for this restore may authorize a reset.
        $authority=metaRow('safe:authority',true);
        check(isset($authority['proof'])&&hash_equals($authority['proof'],hash_hmac('sha256','mooz-reissue-v1',$key)));
        $id=filter_var($argv[4]??'',FILTER_VALIDATE_INT);
        $role=$argv[5]??'';
        check($id>0&&in_array($role,['admin','operator','viewer','customer'],true));
        $u=sql('SELECT role,hash FROM mz_users WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[$id])->fetch();
        check($u&&$u['role']===$role&&$u['hash']==='!locked');
        $slot='safe:reset:'.$id;
        $pending=metaRow($slot,true);
        if($mode==='issue'){
            check(!$pending||$pending['until']<time());
            $ticket=random_bytes(32);
            writeNew($file,$ticket);
            putMeta($slot,['digest'=>hash('sha256',$ticket),'role'=>$role,'until'=>time()+900]);
        }else{
            check($pending&&$pending['until']>=time()&&$pending['role']===$role);
            check(hash_equals($pending['digest'],hash_file('sha256',$file)));
            // Do not echo or accept a password in argv, environment or a visible terminal.
            check(!stream_isatty(STDIN));
            $password=rtrim(fgets(STDIN,76),"\r\n");
            check(strlen($password)>=12&&strlen($password)<=72&&trim($password)!=='');
            $hash=password_hash($password,PASSWORD_DEFAULT);
            check(sql("UPDATE mz_users SET hash=? WHERE id=? AND role=? AND hash='!locked'",[$hash,$id,$role])->rowCount()===1);
            sql("DELETE FROM mz_meta WHERE k IN (?,?)",[$slot,'reset:'.$id]);
        }
        journalEntry('CLI · '.$mode.' #'.$id.' · '.$role.' · '.gmdate(DATE_ATOM));
        commitShop();
        exit("OK $mode\n");
    }
    $tables=backupLayout();
    if(!usingSqlite())check(sql("SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='mz_users'")->fetchColumn()==='InnoDB');
    $layout=$tables+['identity_manifest'=>['id','login','role']];
    if($mode==='export'){
        $data=businessRows($tables)+['identity_manifest'=>manifest()];
        $raw=sealBackup($layout,$data,$key);
        check(readBackup($raw,$layout,$key)===$data);
        $db->rollBack();
        writeNew($file,$raw);
    }else{
        check(filesize($file)<=16500000);
        $data=readBackup(file_get_contents($file),$layout,$key);
        $ids=array_pop($data);
        if($restore){
            foreach([...array_keys($tables),'mz_users','mz_attempts'] as $table)
                check(!sql("SELECT 1 FROM $table LIMIT 1")->fetchColumn());
            foreach($tables as $table=>$fields){
                $marks=implode(',',array_fill(0,count($fields),'?'));
                $stmt=$db->prepare("INSERT INTO $table (".implode(',',$fields).") VALUES ($marks)");
                foreach($data[$table] as $row)$stmt->execute(array_values($row));
            }
            // Invalid password hashes reserve IDs and prevent account takeover by re-registration.
            foreach($ids as $row){
                check(in_array($row['role'],['admin','customer','operator','viewer'],true));
                sql("INSERT INTO mz_users(id,login,role,hash) VALUES(?,?,?,'!locked')",array_values($row));
            }
            check(manifest()===$ids&&businessRows($tables)===$data);
            putMeta('safe:authority',['proof'=>hash_hmac('sha256','mooz-reissue-v1',$key)]);
            commitShop();
        }else $db->rollBack();
    }
    echo "OK $mode\n";
}catch(Throwable $e){
    if(isset($db)&&$db->inTransaction())$db->rollBack();
    fwrite(STDERR,"STOP · Kiểm tra quyền tệp, khóa, bản sao, giới hạn 12 MB hoặc DB đích trống.\n");
    exit(1);
}
