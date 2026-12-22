<?php
declare(strict_types=1);
// Stable entry point shared by the shop, installer and dashboard.
const MOOZ_ROOT=__DIR__;
const MOOZ_STATE=__DIR__.'/mz-release.json';
function activeRelease():array {
    $base=['active'=>'','previous'=>null];
    if(!is_file(MOOZ_STATE))return $base;
    $state=json_decode((string)file_get_contents(MOOZ_STATE),true);
    if(!is_array($state))return $base;
    foreach(['active','previous'] as $k){
        if(!isset($state[$k])||!is_string($state[$k])||
           ($state[$k]!==''&&!preg_match('/^mz-code-[a-f0-9]{32}$/D',$state[$k])))return $base;
    }
    return $state;
}
$release=activeRelease();
define('MOOZ_ASSETS',$release['active']===''?'':'/'.$release['active']);
$source=MOOZ_ROOT.MOOZ_ASSETS;
if(is_link($source)||!is_file($source.'/app.php')){
    http_response_code(503);exit('Thiếu mã nguồn. Khôi phục thư mục phiên bản hoặc bản sao lưu.');
}
require $source.'/app.php';
