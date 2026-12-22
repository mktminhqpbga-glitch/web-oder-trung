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
function updateShop(string $op,string $from):string {
    check(in_array($op,['check','install','rollback'],true));
    $lock=@fopen(MOOZ_ROOT.'/mz-release.lock','c');
    check($lock&&flock($lock,LOCK_EX|LOCK_NB),'Đang có lượt cập nhật khác hoặc hosting không cho khóa file.');
    try{
        clearstatcache();
        $state=activeRelease();
        $active=$state['active'];
        $v=releaseVersion($active);
        check($from===$v&&MOOZ_ASSETS===($active?'/' . $active:''),'Phiên bản vừa thay đổi. Hãy tải lại trang.');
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
                if(!$changed)return "Đang dùng $v. Không có bản mới. $detail Tất cả file cập nhật trùng khớp.";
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
        return "Đã chuyển từ $v sang $next. Hãy kiểm tra trang chủ và đơn hàng.";
    }finally{fclose($lock);}
}
function renderUpdater($state){
    $v=releaseVersion($state['active']);
    echo '<h1>Cập nhật website</h1><article><h2>MooZ PHP · '.h($v).'</h2><p>GitHub · web-oder-trung / main</p>';
    echo "<p>Nguồn bản đang chạy · ".($state["active"]!==""?"Cập nhật từ GitHub":"Gói cài đặt ban đầu")."</p>";
    if(!empty($state['sha']))echo '<p>Commit đã cài · '.h(substr($state['sha'],0,12)).'</p>';
    if(isset($state['time']))echo '<small>Lần chuyển bản gần nhất · '.h($state['time']).' UTC</small>';
    echo '<p>Cài bản PHP mới nhất và giữ bản hiện tại để quay lại. Hãy sao lưu dữ liệu và config.php trước khi cập nhật.</p>';
    form('release');hidden('current',$v);
    echo '<button name="operation" value="install">Cập nhật từ GitHub</button> <button name="operation" value="check">Kiểm tra phiên bản</button>';
    if($state['previous']!==null)echo ' <button name="operation" value="rollback">Quay lại bản trước</button>';
    echo '</form><p>Quay lại chỉ đổi mã nguồn. Dữ liệu và cấu hình vẫn giữ nguyên.</p></article>
        <details><summary>Nếu hosting chặn GitHub</summary><p>Phương án dự phòng · <a href="https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/MooZ-InfinityFree.zip">Tải gói PHP</a></p></details>';
}
