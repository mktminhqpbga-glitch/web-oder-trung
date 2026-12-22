<?php
if(!defined('MOOZ_ROOT'))exit;
const MOOZ_API='https://api.github.com/repos/mktminhqpbga-glitch/web-oder-trung';
const MOOZ_CHANNEL='https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/hosting/php-release.json';
const MOOZ_FILES=['app.php','updater.php','actions.php','helpers.php','json-store.php','schema.php','sqlite-schema.php','storage.php','views.php','verify.js','shop.css','hero.webp','version.txt'];
function releaseVersion(string $folder):string {
    $file=MOOZ_ROOT.'/'.$folder.'/version.txt';
    $v=trim((string)@file_get_contents($file));
    check((bool)preg_match('/^\d{1,5}\.\d{1,5}\.\d{1,5}$/D',$v),'Không đọc được phiên bản.');
    return $v;
}
function githubPackage(?string &$sha=null):string {
    $sha=null;
    $nonce=bin2hex(random_bytes(10));
    try{
        $ref=json_decode(githubRead(MOOZ_API.'/git/ref/heads/main?nocache='.$nonce),true);
        $head=$ref['object']['sha']??'';
        check(is_string($head)&&preg_match('/^[a-f0-9]{40}$/D',$head),'GitHub không trả mã commit.');
    }catch(DomainException){
        // A shared hosting IP can exhaust GitHub's anonymous API quota.
        return githubRead(MOOZ_CHANNEL.'?nocache='.$nonce);
    }
    $sha=$head;
    try{
        $row=json_decode(githubRead(MOOZ_API.'/contents/hosting/php-release.json?ref='.$head),true);
    }catch(DomainException){
        return githubRead(str_replace('/main/','/'.$head.'/',MOOZ_CHANNEL));
    }
    $bad='Gói cập nhật không khớp với file GitHub. Đã dừng.';
    check(($row['encoding']??null)==='base64'&&is_string($row['content']??null),$bad);
    $raw=base64_decode($row['content'],true);
    check(is_string($raw)&&strlen($raw)<=1500000&&
        sha1("blob ".strlen($raw)."\0".$raw)===($row['sha']??null),$bad);
    return $raw;
}
function githubRead(string $url):string {
    $limit=1500000;
    $headers=['User-Agent: MooZ-PHP-Updater','Accept: application/vnd.github+json','Cache-Control: no-cache','Pragma: no-cache'];
    $error='Hosting không tải được bản phát hành từ GitHub. Kiểm tra HTTPS, cURL hoặc allow_url_fopen. Bản hiện tại vẫn chạy.';
    if(function_exists('curl_init')){
        $h=curl_init($url);
        $body='';
        curl_setopt_array($h,[
            CURLOPT_HTTPHEADER=>$headers,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>8,CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_WRITEFUNCTION=>function($h,$chunk)use(&$body,$limit){
                if(strlen($body)+strlen($chunk)>$limit)return 0;
                $body.=$chunk;
                return strlen($chunk);
            }
        ]);
        check(curl_exec($h)!==false && curl_getinfo($h,CURLINFO_RESPONSE_CODE)===200,$error);
    }else{
        check(ini_get('allow_url_fopen')&&in_array('https',stream_get_wrappers(),true),$error);
        $ctx=stream_context_create(['http'=>['timeout'=>8,'follow_location'=>0,'header'=>implode("\r\n",$headers)."\r\nConnection: close\r\n"],
            'ssl'=>['verify_peer'=>true,'verify_peer_name'=>true]]);
        $body=@file_get_contents($url,false,$ctx,0,$limit+1);
        check(is_string($body)&&preg_match('~^HTTP/\S+ 200\b~',$http_response_header[0]??''),$error);
    }
    check(strlen($body)<=$limit,'Gói vượt giới hạn 1,5 MB.');
    return $body;
}
function unpackShop(string $body):array {
    $bad='Gói GitHub thiếu file, không tương thích hoặc sai SHA-256. Đã dừng trước khi đổi bản.';
    $p=json_decode($body,true,8);
    check(($p['format']??null)===1&&is_array($p['files']??null)&&count($p['files'])===count(MOOZ_FILES),$bad);
    $files=[];
    foreach(MOOZ_FILES as $name){
        $item=$p['files'][$name]??null;
        check(is_string($item['data']??null),$bad);
        $data=base64_decode($item['data'],true);
        check(is_string($data)&&$data!==''&&hash('sha256',$data)===($item['sha256']??null),$bad);
        if(str_ends_with($name,'.php')){
            check(str_starts_with($data,'<?php'),$bad);
            if(function_exists('token_get_all'))token_get_all($data,TOKEN_PARSE);
        }
        $files[$name]=$data;
    }
    $v=trim($files['version.txt']);
    check(preg_match('/^\d{1,5}\.\d{1,5}\.\d{1,5}$/D',$v)&&$v===($p['version']??null),$bad);
    return [$v,$files];
}
function stageShop(array $files):string {
    $name='mz-code-'.bin2hex(random_bytes(16));
    $dir=MOOZ_ROOT.'/'.$name;
    check(@mkdir($dir,0755),'Không tạo được thư mục mới. Kiểm tra quyền ghi htdocs.');
    try{
        foreach(MOOZ_FILES as $key){
            $path=$dir.'/'.$key;
            check(@file_put_contents($path,$files[$key])===strlen($files[$key])&&
                @file_get_contents($path)===$files[$key],'Không ghi đủ gói cập nhật. Bản cũ vẫn chạy.');
        }
    }catch(Throwable $e){
        foreach(MOOZ_FILES as $key)@unlink($dir.'/'.$key);
        @rmdir($dir);
        throw $e;
    }
    return $name;
}
const UPDATE_LOG=MOOZ_ROOT.'/mz-update-history.php';
const UPDATE_GUARD="<?php exit; ?>\n";
function updateLog(array $state):array {
    $log=['auto'=>false,'rows'=>[]];
    if(is_file(UPDATE_LOG)){
        $raw=(string)@file_get_contents(UPDATE_LOG);
        $log=json_decode(substr($raw,strlen(UPDATE_GUARD)),true);
        check(str_starts_with($raw,UPDATE_GUARD)&&is_bool($log['auto']??null)&&is_array($log['rows']??null),'Không đọc được lịch sử. Kiểm tra bản sao lưu.');
    }
    // A previous updater may have switched releases without writing this journal.
    if(isset($state['time'])&&($log['last']??null)!==$state['active']){
        $old=$state['previous'];
        $from=$old!==null&&is_file(MOOZ_ROOT.'/'.$old.'/version.txt')?trim(file_get_contents(MOOZ_ROOT.'/'.$old.'/version.txt')):'?';
        array_unshift($log['rows'],[$state['time'],'Chuyển bản',$from,releaseVersion($state['active']),$state['sha']??'','Thành công']);
        $log['last']=$state['active'];
    }
    return $log;
}
function saveUpdateLog(array $log):bool {
    $log['rows']=array_slice($log['rows'],0,4);
    $bytes=UPDATE_GUARD.json_encode($log,JSON_INVALID_UTF8_SUBSTITUTE);
    $tmp=MOOZ_ROOT.'/mz-history-'.bin2hex(random_bytes(10)).'.php';
    try{
        return @file_put_contents($tmp,$bytes)===strlen($bytes)&&@rename($tmp,UPDATE_LOG);
    }finally{if(is_file($tmp))@unlink($tmp);}
}
function releaseSpace(array $state,bool $clean=false):array {
    $used=$free=$removed=0;
    $safe=!is_file(MOOZ_STATE)||$state['previous']!==null;
    foreach(@scandir(MOOZ_ROOT)?:[] as $name){
        $path=MOOZ_ROOT.'/'.$name;
        if(is_link($path))continue;
        $dir=preg_match('/^mz-code-[a-f0-9]{32}$/D',$name)&&is_dir($path);
        if($dir){
            $names=@scandir($path);
            if(!$names)continue;
            $names=array_diff($names,['.','..']);
            $eligible=$safe&&!in_array($name,[$state['active'],$state['previous']],true)&&!array_diff($names,MOOZ_FILES);
            $paths=[];
            foreach($names as $file){
                $entry=$path.'/'.$file;
                if(is_link($entry)||!is_file($entry))$eligible=false;
                else $paths[]=$entry;
            }
        }elseif(preg_match('/^mz-(release-[a-f0-9]{20}\.tmp|history-[a-f0-9]{20}\.php)$/D',$name)&&is_file($path)){
            $eligible=$safe;
            $paths=[$path];
        }else continue;
        foreach($paths as $entry){
            $size=(int)@filesize($entry);
            $used+=$size;
            if(!$eligible)continue;
            $free+=$size;
            if($clean&&@unlink($entry))$removed+=$size;
        }
        if($clean&&$eligible&&$dir)@rmdir($path);
    }
    return [$used,$free,$removed];
}
function cleanReleases(array $state):string {
    [, $free,$removed]=releaseSpace($state,true);
    return 'Đã giải phóng '.number_format($removed).' byte.'.($removed<$free?' Một số file chưa xóa được.':'');
}
function vietnamTime(string $utc):string {
    $time=DateTimeImmutable::createFromFormat('!Y-m-d H:i:s',$utc,new DateTimeZone('UTC'));
    if(!$time||$time->format('Y-m-d H:i:s')!==$utc)return 'Chưa có thời gian';
    return $time->setTimezone(new DateTimeZone('Asia/Ho_Chi_Minh'))->format('d/m/Y H:i:s').' · giờ Việt Nam';
}
function renderMaintenance(array $state,string $v):void {
    try{$log=updateLog($state);}catch(DomainException $e){echo '<p>'.h($e->getMessage()).'</p>';return;}
    echo '<article id="history"><h2>Lịch sử cập nhật</h2><small>4 lần gần nhất · Giờ Việt Nam</small>';
    if(!$log['rows'])echo '<p>Chưa có lần cập nhật nào.</p>';
    foreach(array_slice($log['rows'],0,4) as [$time,$action,$from,$to,$sha,$result]){
        $date=vietnamTime($time);
        echo '<p><b>'.h("$action · $from → $to").'</b><br>'.h($result).'<br><small>'.h($date.($sha?' · '.substr($sha,0,12):'')).'</small></p>';
    }
    [$used,$free]=releaseSpace($state);
    echo '</article><article><h2>Dọn dẹp bản cập nhật</h2><p>Mã tải về và file tạm · '.number_format($used).' byte<br>Có thể giải phóng · '.number_format($free).' byte</p>';
    echo '<p>Giữ mã gốc, bản đang chạy và một bản dự phòng. Dọn tự động sau khi cập nhật · <b>'.($log['auto']?'Bật':'Tắt').'</b></p>';
    form('release');hidden('current',$v);
    echo '<button name="operation" value="clean">Dọn dẹp ngay</button> <button name="operation" value="'.($log['auto']?'disable':'enable').'">'.($log['auto']?'Tắt':'Bật').' dọn tự động</button></form></article>';
}
function updateShop(string $op,string $from):string {
    check(in_array($op,['check','install','rollback','clean','enable','disable','route'],true));
    if(in_array($op,['check','install','rollback'],true))unset($_SESSION['latest_release']);
    $lock=@fopen(MOOZ_ROOT.'/mz-release.lock','c');
    check($lock&&flock($lock,LOCK_EX|LOCK_NB),'Đang có lượt cập nhật khác hoặc hosting không cho khóa file.');
    try{
        clearstatcache();
        $state=activeRelease();
        $active=$state['active'];
        $v=releaseVersion($active);
        check($from===$v&&MOOZ_ASSETS===($active?'/' . $active:''),'Phiên bản vừa thay đổi. Hãy tải lại trang.');
        if($op==='route'){
            // Old updaters only deploy files under mz-code-*; this one entry lives outside.
            $dir=MOOZ_ROOT.'/admin/links';
            check(!is_link(MOOZ_ROOT.'/admin')&&!is_link($dir),'Không tạo đường dẫn qua liên kết tượng trưng.');
            check(is_dir($dir)||@mkdir($dir,0755),'Không tạo được thư mục admin/links.');
            $file=$dir.'/index.php';
            $handle=@fopen($file,'xb');
            check($handle!==false,'Không thể tạo điểm vào. Không ghi đè file cũ.');
            $code="<?php require dirname(__DIR__,2).'/index.php';\n";
            $written=fwrite($handle,$code);
            fclose($handle);
            if($written!==strlen($code)){@unlink($file);throw new DomainException('Không ghi đủ điểm vào.');}
            return 'Đã bật trang báo lỗi MooZ cho /admin/links/.';
        }
        if($op==='clean')return cleanReleases($state);
        $log=updateLog($state);
        if(in_array($op,['enable','disable'],true)){
            $log['auto']=$op==='enable';
            check(saveUpdateLog($log),'Không lưu được cài đặt.');
            return $log['auto']?'Đã bật dọn tự động.':'Đã tắt dọn tự động.';
        }
        $label=$op==='rollback'?'Quay lại':'Cập nhật';
        if($op==='rollback'){
            $target=$state['previous'];
            check($target!==null&&!is_link(MOOZ_ROOT.'/'.$target),'Chưa có bản lưu.');
            foreach(MOOZ_FILES as $file)check(is_file(MOOZ_ROOT.'/'.$target.'/'.$file),'Bản lưu thiếu file.');
            $next=releaseVersion($target);
            $sha=$state['previous_sha']??null;
        }else{
            [$next,$files]=unpackShop(githubPackage($sha));
            $origin=$sha?'main @ '.substr($sha,0,12):'Nguồn dự phòng · chưa xác nhận được commit main';
            $detail="GitHub trả bản $next · $origin.";
            if(version_compare($next,$v,'<'))return "Đang dùng $v. $detail Không tự hạ phiên bản.";
            if($next===$v){
                $changed=0;
                foreach($files as $name=>$bytes){
                    if(@file_get_contents(MOOZ_ROOT.MOOZ_ASSETS.'/'.$name)!==$bytes)$changed++;
                }
                if(!$sha)return "Đang dùng $v. $detail Hãy thử lại khi GitHub API khả dụng.";
                if(!$changed){
                    $_SESSION['latest_release']=[$active,$v,time()+300];
                    return "Đang dùng $v. Không có bản mới. $detail Tất cả file cập nhật trùng khớp.";
                }
                if($op==='check')return "$detail Có $changed file khác. Bấm Cập nhật từ GitHub để đồng bộ lại mã.";
            }elseif($op==='check')return "Đã có bản $next trên GitHub. $origin. Bấm Cập nhật từ GitHub để cài.";
            $target=stageShop($files);
        }
        $pointer=json_encode(['active'=>$target,'previous'=>$active,'sha'=>$sha,'previous_sha'=>$state['sha']??null,'time'=>gmdate('Y-m-d H:i:s')],JSON_THROW_ON_ERROR);
        $tmp=MOOZ_ROOT.'/mz-release-'.bin2hex(random_bytes(10)).'.tmp';
        try{
            check(@file_put_contents($tmp,$pointer)===strlen($pointer)&&@file_get_contents($tmp)===$pointer&&@rename($tmp,MOOZ_STATE),
                'Không đổi được bản đang chạy. Bản cũ vẫn được giữ.');
        }finally{if(is_file($tmp))@unlink($tmp);}
        $switched=true;
        if($op==='install'&&$sha)$_SESSION['latest_release']=[$target,$next,time()+300];
        $log['last']=$target;
        array_unshift($log['rows'],[gmdate('Y-m-d H:i:s'),$label,$v,$next,$sha??'','Thành công']);
        $msg="Đã chuyển từ $v sang $next. Hãy kiểm tra trang chủ và đơn hàng.";
        if(!saveUpdateLog($log))return $msg.' Không lưu được lịch sử.';
        if($op==='install'&&$log['auto'])$msg.=' '.cleanReleases(json_decode($pointer,true));
        return $msg;
    }catch(Throwable $e){
        if(isset($label)&&!isset($switched)&&$op!=='check'){
            $reason=$e instanceof DomainException?$e->getMessage():'Lỗi hệ thống';
            array_unshift($log['rows'],[gmdate('Y-m-d H:i:s'),$label,$v,$next??'?', $sha??'','Thất bại · '.$reason]);
            saveUpdateLog($log);
        }
        throw $e;
    }finally{fclose($lock);}
}
function renderUpdater($state){
    $v=releaseVersion($state['active']);
    echo '<h1>Cập nhật website</h1><article><h2>MooZ PHP · '.h($v).'</h2><p>GitHub · web-oder-trung / main</p>';
    echo "<p>Nguồn bản đang chạy · ".($state["active"]!==""?"Cập nhật từ GitHub":"Gói cài đặt ban đầu")."</p>";
    if(!empty($state['sha']))echo '<p>Commit đã cài · '.h(substr($state['sha'],0,12)).'</p>';
    if(isset($state['time']))echo '<small>Lần chuyển bản gần nhất · '.h(vietnamTime($state['time'])).'</small>';
    echo '<p>Cài bản PHP mới nhất và giữ bản hiện tại để quay lại. Hãy sao lưu dữ liệu và config.php trước khi cập nhật.</p>';
    form('release');hidden('current',$v);
    // A 1.6.5 installer hands off to the new renderer before it can set the session flag.
    if(!isset($_SESSION['latest_release'])&&!empty($state['sha'])&&str_starts_with($GLOBALS['error']??'','Đã chuyển từ ')){
        try{
            $last=updateLog($state)['rows'][0]??[];
            if(($last[1]??'')==='Cập nhật'&&$last[3]===$v&&$last[4]===$state['sha'])
                $_SESSION['latest_release']=[$state['active'],$v,time()+300];
        }catch(DomainException $e){ /* History panel reports the error. */ }
    }
    [$dir,$version,$expires]=$_SESSION['latest_release']??[null,null,0];
    if($dir===$state['active']&&$version===$v&&$expires>time())
        echo '<span class="pill latest">Đã mới nhất</span> ';
    else echo '<button name="operation" value="install">Cập nhật từ GitHub</button> ';
    echo '<button name="operation" value="check">Kiểm tra phiên bản</button>';
    if($state['previous']!==null)echo ' <button name="operation" value="rollback">Quay lại bản trước</button>';
    echo '</form><p>Quay lại chỉ đổi mã nguồn. Dữ liệu và cấu hình vẫn giữ nguyên.</p></article>
        <details><summary>Nếu hosting chặn GitHub</summary><p>Phương án dự phòng · <a href="https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/MooZ-InfinityFree.zip">Tải gói PHP</a></p></details>';
    if(!file_exists(MOOZ_ROOT.'/admin/links/index.php')){
        echo '<article><h2>Đường dẫn cũ</h2><p>Tạo trang báo lỗi MooZ cho /admin/links/ và hướng dẫn đến đúng mục Link khách.</p>';
        form('release');hidden('current',$v);
        echo '<button name="operation" value="route">Bật trang lỗi MooZ</button></form></article>';
    }
    renderMaintenance($state,$v);
}
