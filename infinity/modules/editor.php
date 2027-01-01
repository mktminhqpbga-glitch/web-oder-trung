<?php
if(!defined('MOOZ_ROOT'))exit;
function contentFields(){
    return ['name'=>'Tên cửa hàng','logo'=>'Logo HTTPS','announcement'=>'Thông báo đầu trang','quote'=>'Giới thiệu báo giá','zalo'=>'Mã Zalo','contact'=>'Liên hệ','address'=>'Địa chỉ liên hệ','warehouse'=>'Địa chỉ kho','hours'=>'Giờ làm việc','eta'=>'Thời gian hàng về','policy'=>'Chính sách hoàn cọc và hủy','footer'=>'Chân trang'];
}
function initialContent(){
    $initial=array_fill_keys(array_keys(contentFields()),'');
    $initial['name']='MooZ';$initial['quote']='Shop kiểm tra giá và mẫu từ 1688, Taobao hoặc Tmall.';
    $initial['policy']='Gửi yêu cầu hủy hoặc hoàn cọc qua chat để shop xét theo tình trạng đơn.';
    $initial['eta']='Shop xác nhận thời gian về hàng sau khi kiểm tra nguồn.';
    $initial['zalo']='';
    $slots=banners();
    foreach([1,2,3] as $i){
        $s=$slots[$i]??[];
        $initial['slides'][]=['id'=>$i,'headline'=>$s['headline']??($i===1?'MooZ':''),'photo'=>$s['photo']??'',
            'enabled'=>(bool)($s['enabled']??($i===1)),'description'=>'','cta'=>'','target'=>'/#shop'];
    }
    return $initial;
}
$contentState=metaRow('storefront');
$public=$contentState['published']??initialContent();
// Ignore an explicitly labelled demo slide without deleting its stored revision.
foreach($public['slides'] as $slot=>$slide){
    if(sampleBanner($slide['headline']))$public['slides'][$slot]=array_replace($slide,[
        'enabled'=>false,'headline'=>'','photo'=>'','description'=>'','cta'=>'','target'=>'/#shop'
    ]);
}
function announcementText($data){
    if(!($data['announcement_enabled']??true))return '';
    return trim($data['announcement']??'')?:'MooZ đang thử nghiệm · Vui lòng không chuyển tiền thật.';
}
function brand($c){
    return $c['logo']?'<img class="brand-img" src="'.imageAttr(slideUrl($c['logo'])).'" alt="'.h($c['name']).'">':h($c['name']);
}
function storeFooter(){
    global $public;
    echo '<section class="contact"><div><h3>Liên hệ</h3>';
    foreach(['contact','address','warehouse','hours'] as $k)if(!empty($public[$k]))echo '<p>'.($k==='warehouse'?'Kho · ':'').h($public[$k]).'</p>';
    echo '<a class="link-action" href="/?p=chat">Chat hỗ trợ</a>';
    echo '</div><div><h3>Hướng dẫn mua hộ</h3>
        <details><summary>Đặt hàng</summary><p>Tìm báo giá đã duyệt hoặc gửi link để shop kiểm tra. Chọn mẫu, số lượng rồi xác nhận đơn trong giỏ. Không thu tiền trực tuyến.</p></details>
        <details><summary>Vận chuyển</summary><p>'.h($public['eta']?:'Liên hệ shop để xác nhận thời gian giao hàng.').'</p></details>
        <details><summary>Hoàn cọc</summary><p>'.h($public['policy']?:'Liên hệ shop để hỏi về điều kiện hoàn cọc.').'</p></details><p>'.h($public['footer']).'</p></div></section>';
}
function slideUrl($value){
    if(str_starts_with($value,'img:'))return metaRow($value)['src']??'';
    if($value&&!mediaUrl($value))return MOOZ_ASSETS.'/hero.webp';
    return $value?:MOOZ_ASSETS.'/hero.webp';
}
// Public presentation only. Keep the editor and the published records intact.
function bannerSource($photo,$primary){
    if(!$photo)return $primary?MOOZ_ASSETS.'/hero.webp':'';
    if(str_starts_with($photo,'img:'))return slideUrl($photo);
    return mediaUrl($photo)?$photo:'';
}
function bannerKey($src){
    if($src===MOOZ_ASSETS.'/hero.webp'){
        $file=__DIR__.'/hero.webp';
        return is_file($file)?'img:'.hash_file('sha256',$file):$src;
    }
    if(str_starts_with($src,'data:'))return 'img:'.hash('sha256',base64_decode(explode(',',$src,2)[1]??''));
    $url=parse_url($src);
    // Keep image selectors, crop parameters and signatures intact.
    $params=array_filter(explode('&',$url['query']??''),fn($part)=>!preg_match('/^utm_[a-z_]+=/i',$part));
    return strtolower($url['host']??'').':'.($url['port']??443).($url['path']??'/').'?'.implode('&',$params);
}
function bannerFrame($src,$class){
    echo '<div class="cover-frame '.$class.'">';
    if($src)echo '<img class="cover loading" fetchpriority="high" src="'.imageAttr($src).'" alt=""><span aria-live="polite">Đang tải ảnh…</span>';
    else echo '<div class="cover banner-unavailable">Ảnh bìa chưa có sẵn</div>';
    echo '</div>';
}
function slideInput($id,$key,$max=250){
    $v=$_POST['slides'][$id][$key]??'';
    check(is_string($v)&&strlen($v)<=$max,'Thông tin banner quá dài.');
    return trim($v);
}
// File bytes never become executable files or use the client-supplied filename.
function mediaFile($name,$prefix='img:'){
    $f=$_FILES[$name]??null;
    if(!$f||$f['error']===UPLOAD_ERR_NO_FILE)return '';
    check($f['error']===UPLOAD_ERR_OK&&is_uploaded_file($f['tmp_name']),'Không nhận được ảnh. Kiểm tra giới hạn tải lên.');
    check(uploadLeaf($f),'Tên ảnh không được chứa đường dẫn.');
    check($f['size']<=350000,'Chọn ảnh dưới 350 KB hoặc bật JavaScript để nén ảnh.');
    $raw=file_get_contents($f['tmp_name']);
    $info=@getimagesizefromstring($raw);
    check($info&&in_array($info['mime'],['image/webp','image/jpeg','image/png'],true)
        &&$info[0]*$info[1]<=16000000,'Ảnh cần là JPEG, PNG hoặc WebP hợp lệ, tối đa 16 megapixel.');
    $key=$prefix.hash('sha256',$raw);
    putMeta($key,['src'=>'data:'.$info['mime'].';base64,'.base64_encode($raw)]);
    return $key;
}
function productImage($src){
    return str_starts_with($src,'pic:')?(metaRow($src)['src']??''):$src;
}
function uploadedImage($upload){
    check(str_starts_with($upload,'data:image/webp;base64,'),'Ảnh cần định dạng WebP.');
    $bytes=base64_decode(substr($upload,23),true);
    check($bytes&&strlen($bytes)<=65000&&(@getimagesizefromstring($bytes)['mime']??'')==='image/webp','Ảnh quá lớn hoặc không hợp lệ.');
    $id='img:'.hash('sha256',$bytes);
    putMeta($id,['src'=>$upload]);
    return $id;
}
function contentSections(){
    return ['content'=>'Nội dung','logo'=>'Logo','announcement'=>'Thông báo','banners'=>'Banner'];
}
function sectionData($data,$tab){
    return match($tab){
        'banners'=>array_intersect_key($data,['slides'=>true]),
        'logo'=>array_intersect_key($data,['logo'=>true]),
        'announcement'=>array_intersect_key($data,['announcement'=>true,'announcement_enabled'=>true]),
        'content'=>array_diff_key($data,['slides'=>true,'logo'=>true,'announcement'=>true,'announcement_enabled'=>true])
    };
}
function contentVersions($state,$live){
    // Migrate legacy snapshots without rolling back unrelated shop settings.
    foreach(['draft','previous'] as $key){
        $old=$state[$key]??($state['content'][$key]??[]);
        foreach(contentSections() as $tab=>$title){
            $part=sectionData($old,$tab);
            if(!$part)continue;
            if($tab==='content'&&isset($state['content'][$key]))$state['content'][$key]=$part;
            elseif($part!==sectionData($live,$tab))$state[$tab][$key]??=$part;
        }
        unset($state[$key]);
    }
    foreach($state['history']??[] as $entry){
        foreach(contentSections() as $tab=>$title){
            if(!str_ends_with($entry,' · '.$title))continue;
            $state[$tab]['history'][]=$entry;
            if(!isset($state[$tab]['liveRev'])&&!str_contains($entry,' · Lưu nháp · '))
                $state[$tab]['liveRev']=(int)substr($entry,1);
        }
    }
    unset($state['history']);
    return $state;
}
function saveContent(){
    global $db,$tab;
    $mode=val('mode');$isBanner=$tab==='banners';
    check(isset(contentSections()[$tab]));
    check(in_array($mode,['draft','publish','undo'],true)||($isBanner&&$mode==='restore_banner'));
    $db->beginTransaction();
    $state=metaRow('storefront',true);
    check(val('rev')===(string)($state['rev']??0),'Có thay đổi mới. Tải lại trước khi lưu.');
    $live=($state['published']??initialContent())+['announcement_enabled'=>true];
    $state=contentVersions($state,$live);
    $data=($state[$tab]['draft']??[])+$live;
    $state[$tab]['history']??=[];
    $draftSlides=$state[$tab]['draft']['slides']??null;
    $restore=$mode==='restore_banner';
    if($restore){
        $entry=$state['banner_archive'][val('snapshot')]??null;
        check($entry,'Bản banner không còn trong lịch sử.');
        $data=['slides'=>$entry['slides']]+$live;
    }elseif($mode==='undo'){
        check(!empty($state[$tab]['previous']));
        $data=$state[$tab]['previous']+$live;
    }elseif(!$isBanner){
        $previousLogo=$data['logo'];
        foreach(sectionData(contentFields(),$tab) as $key=>$label)$data[$key]=val($key,800);
        check($data['name']!==''&&strlen($data['name'])<=48,'Tên shop dài tối đa 48 byte.');
        if($tab==='announcement')$data['announcement_enabled']=isset($_POST['announcement_enabled']);
        if($tab==='logo'){
            check(!$data['logo']||(str_starts_with($data['logo'],'https://')&&filter_var($data['logo'],FILTER_VALIDATE_URL)),'Logo cần URL HTTPS.');
            if($upload=val('logo_upload',100000))$data['logo']=uploadedImage($upload);
            elseif(!$data['logo']&&val('keep_logo')&&str_starts_with($previousLogo,'img:'))$data['logo']=$previousLogo;
        }
    }else{
        $ids=array_keys($_POST['slides']??[]);
        $sorted=$ids;sort($sorted);check($sorted===[1,2,3]);
        $data['slides']=[];
        foreach($ids as $id){
            $row=['id'=>$id,'enabled'=>isset($_POST['slides'][$id]['enabled'])];
            foreach(['headline','description','cta','target','photo'] as $k)$row[$k]=slideInput($id,$k,900);
            $target=$row['target']?:'/#shop';
            check(preg_match('~^/(?!/)[^\\\\\s]*$~D',$target)||(str_starts_with($target,'https://')&&filter_var($target,FILTER_VALIDATE_URL)),'Liên kết phải bắt đầu bằng / hoặc HTTPS.');
            check(shopText($target)===$target,'Hãy dùng liên kết cửa hàng, không dùng link nguồn.');
            $row['target']=$target;
            $photo=$row['photo'];
            $upload=slideInput($id,'upload',100000);
            if($upload!==''){
                $photo=uploadedImage($upload);
            }elseif($file=mediaFile('banner_'.$id)){
                $photo=$file;
            }elseif(!$photo&&slideInput($id,'keep')){
                foreach(($state[$tab]['draft']??$live)['slides'] as $old)if($old['id']===$id&&str_starts_with($old['photo'],'img:'))$photo=$old['photo'];
            }else check(!$photo||(str_starts_with($photo,'https://')&&filter_var($photo,FILTER_VALIDATE_URL)),'Ảnh cần URL HTTPS.');
            check(!$photo||str_starts_with($photo,'img:')||mediaUrl($photo),'Hãy tải tệp banner thay vì dùng URL nguồn.');
            $row['photo']=$photo;
            check(!$row['enabled']||$row['headline']!=='','Nhập tiêu đề cho banner được bật.');
            check(!$row['enabled']||!sampleBanner($row['headline']),'Thay tiêu đề mẫu và kiểm tra ảnh trước khi bật banner.');
            $data['slides'][]=$row;
        }
    }
    if($isBanner&&$mode!=='draft'){
        $ids=array_column($data['slides'],'id');sort($ids);
        check($ids===[1,2,3],'Dữ liệu banner thiếu hoặc trùng vị trí.');
        foreach($data['slides'] as $slide){
            $ref=$slide['photo']??'';
            if(str_starts_with($ref,'img:'))check(slideUrl($ref)!=='','Không còn tệp ảnh banner. Giữ nguyên bản hiện tại.');
            check(empty($slide['enabled'])||!sampleBanner($slide['headline']),'Không khôi phục banner nội bộ.');
        }
        $archive=$state['banner_archive']??[];
        // Preserve a legacy previous version before replacing it. Only store references.
        foreach([$state['banners']['previous']['slides']??[],$live['slides']] as $slides){
            if(!$slides)continue;
            $fingerprint=hash('sha256',json_encode($slides,JSON_THROW_ON_ERROR));
            $archive=[$fingerprint=>($archive[$fingerprint]??['slides'=>$slides,'saved'=>auditStamp()])]+$archive;
        }
        $state['banner_archive']=array_slice($archive,0,5,true);
    }
    if($mode==='draft')$state[$tab]['draft']=sectionData($data,$tab);
    else{
        $state[$tab]['previous']=sectionData($live,$tab);
        $state['published']=$data;
        if($mode!=='undo'||$isBanner)unset($state[$tab]['draft']);
    }
    $label=['draft'=>'Lưu nháp','publish'=>'Xuất bản','undo'=>'Quay lại','restore_banner'=>'Khôi phục banner'][$mode];
    $state['rev']=($state['rev']??0)+1;
    if($mode!=='draft')$state[$tab]['liveRev']=$state['liveRev']=$state['rev'];
    array_unshift($state[$tab]['history'],'#'.$state['rev'].' · '.auditStamp().' · '.$label.' · '.contentSections()[$tab]);
    $state[$tab]['history']=array_slice($state[$tab]['history'],0,30);
    putMeta('storefront',$state);
    $changes='';
    if($isBanner){
        $prior=$mode==='draft'?($draftSlides??$live['slides']):$live['slides'];
        $prior=array_column($prior,null,'id');
        foreach($data['slides'] as $slide){
            $slot=$slide['id'];
            $from=$prior[$slot]['photo']??'';
            $to=$slide['photo']??'';
            if($from!==$to)$changes.=' · Banner '.$slot.' '.($from?($to?'thay':'gỡ'):'tải').' '.($from?substr(hash('sha256',$from),0,10):'–').' → '.($to?substr(hash('sha256',$to),0,10):'–');
        }
    }
    logAdmin($label.' · '.contentSections()[$tab].' #'.$state['rev'].($restore?' · '.substr(val('snapshot'),0,12):'').$changes);
    $keep=[];
    foreach($state['banner_archive']??[] as $record)
        foreach($record['slides'] as $slide)$keep[]=$slide['photo']??'';
    foreach([$state['published']??$live,$state['logo']['previous']??[],$state['logo']['draft']??[],$state['banners']['previous']??[],$state['content']['previous']??[],
        $state['banners']['draft']??[],$state['content']['draft']??[]] as $part){
        $keep[]=$part['logo']??'';
        foreach($part['slides']??[] as $s)$keep[]=$s['photo'];
    }
    foreach(sql("SELECT k FROM mz_meta WHERE k LIKE 'img:%'")->fetchAll(PDO::FETCH_COLUMN) as $k)
        if(!in_array($k,$keep,true))sql('DELETE FROM mz_meta WHERE k=?',[$k]);
    commitShop();$_SESSION['message']=$label.($mode==='draft'?' · Khách vẫn xem bản đang chạy.':' · Đã cập nhật cửa hàng.');
    go('/admin/?p='.$tab);
}
function contentEditor(){
    global $contentState,$public,$tab;
    $b=$tab==='banners';$contentState=contentVersions($contentState,$public);
    $data=($contentState[$tab]['draft']??[])+$public;
    $data+=array_fill_keys(array_keys(contentFields()),'');
    $titles=['content'=>'Nội dung cửa hàng','banners'=>'Banner trang chủ','logo'=>'Logo cửa hàng','announcement'=>'Thông báo đầu trang'];
    echo '<h1>'.$titles[$tab].'</h1><nav class="studio-tabs" aria-label="Nội dung công khai">';
    foreach(contentSections() as $key=>$label)
        echo '<a href="/admin/?p='.$key.'"'.($tab===$key?' aria-current="page"':'').'>'.$label.'</a>';
    echo '</nav>';
    echo '<p>'.(isset($contentState[$tab]['draft'])?'Đang sửa bản nháp. ':'').'Xuất bản và quay lại chỉ áp dụng cho mục này. Lịch sử chỉ dành cho shop.</p>';
    echo '<div class="scope"><div><strong>Nội bộ</strong><p>Lưu nháp để tiếp tục sửa. Chỉ nhân viên xem được lịch sử.</p><a href="#journal">Nhật ký thao tác</a></div><div><strong>Công khai</strong><p>Khách thấy nội dung sau khi xuất bản. Khôi phục thay ngay mục đang mở, giữ nguyên nháp.</p><a href="#preview">Xem trước bản đang sửa</a></div></div>';
    if($tab==='logo')echo '<div class="live-brand">Logo đang dùng <span class="logo">'.brand($public).'</span></div>';
    echo '<section class="revision"><div><b>Đang công khai · v'.(int)($contentState[$tab]['liveRev']??0).'</b><p>'.h($contentState[$tab]['history'][0]??'Chưa có thao tác được ghi nhận. Lưu nháp hoặc xuất bản để bắt đầu lịch sử.').'</p><a href="#journal">Xem lịch sử ↓</a></div>';
    if(isset($contentState[$tab]['previous'])){
        echo '<div class="rollback"><strong>Khôi phục một bước</strong>';
        if($tab==='logo')echo '<p>Logo bản trước</p><span class="logo">'.brand($contentState[$tab]['previous']+$public).'</span>';
        form('content');hidden('rev',$contentState['rev']);
        echo '<button name="mode" value="undo">Quay lại bản trước</button></form></div>';
    }else echo '<small>Chưa có bản trước để khôi phục.</small>';
    echo '</section><form method="post" enctype="multipart/form-data" class="studio">';
    hidden('csrf',$_SESSION['csrf']);hidden('action','content');hidden('rev',$contentState['rev']??0);
    if($b){
        echo '<p class="sort-tip">Kéo ⠿ hoặc dùng ↑ ↓ để sắp xếp. Banner bật đầu tiên là ảnh bìa, banner phụ chỉ hiện khi có ảnh riêng tải được. Ảnh trùng giữ vị trí đầu tiên.</p><div class="slide-list" id="preview">';
        $live=array_values(array_filter($public['slides'],fn($s)=>$s['enabled']&&!internalDisplayItem(['title'=>$s['headline']])));
        $seen=[];$omitted=[];
        foreach($live as $index=>$row){
            $src=bannerSource($row['photo'],$index===0);
            if(!$src){$omitted[$row['id']]='Thiếu ảnh · Chọn ảnh riêng';continue;}
            $key=bannerKey($src);
            if(isset($seen[$key]))$omitted[$row['id']]='Ẩn do trùng banner '.$seen[$key].' · Đổi ảnh';
            else $seen[$key]=$row['id'];
        }
        foreach($data['slides'] as $i=>$s){
            $id=$s['id'];$pos=array_search($id,array_column($live,'id'),true);
            $status=$pos===false?'Đang ẩn':($pos===0?'Ảnh bìa hiện tại':'Đang hiện · '.($pos+1));
            $status=$omitted[$id]??$status;
            $img=slideUrl($s['photo']);
            echo '<article class="slide" data-slide="'.$id.'"><div class="heading"><button class="drag" type="button" draggable="true" aria-label="Kéo banner '.$id.'">⠿</button><b>Banner '.$id.'</b><span class="pill '.($pos===false||isset($omitted[$id])?'inactive':'live').'">'.h($status).'</span><button type="button" class="up" aria-label="Đưa lên '.$id.'">↑</button><button type="button" class="down" aria-label="Đưa xuống '.$id.'">↓</button></div>';
            echo '<div class="studio-grid"><div><div class="device"><button type="button" class="light wide">Desktop</button> <button type="button" class="light narrow">Mobile 390px</button></div>';
            echo '<div class="sample"><img src="'.h($img).'" data-default="'.h(MOOZ_ASSETS.'/hero.webp').'" alt="Ảnh xem trước"><strong>'.h($s['headline']).'</strong><p>'.h($s['description']).'</p><a class="btn" href="'.h($s['target']).'" target="_blank" rel="noreferrer" '.(!$s['cta']?'hidden':'').'>'.h($s['cta']).'</a></div>';
            $saved=$s['photo'];
            $key=str_starts_with($saved,'img:')?'IMG-'.strtoupper(substr($saved,4,12)):($saved?'URL-'.strtoupper(substr(hash('sha256',$saved),0,12)):'MOOZ-DEFAULT');
            echo '<p class="asset-key">Mã ảnh đã lưu · <strong>'.h($key).'</strong></p>';
            echo '<small class="image-status">'.(str_starts_with($s['photo'],'img:')?'Ảnh trên hosting · '.substr($s['photo'],4,12):($s['photo']?'Ảnh từ URL':'Ảnh mặc định chỉ dùng cho bìa chính. Banner phụ cần ảnh riêng.')).'</small><div class="file-zone"><label>Ảnh banner '.$id.' · JPEG, PNG, WebP<input type="file" name="banner_'.$id.'" accept="image/jpeg,image/png,image/webp"></label><label class="original-choice" hidden><input type="checkbox" class="keep-original" checked> Giữ ảnh gốc · tối đa 350 KB</label><button type="button" class="pick-photo" hidden>Chọn ảnh tải lên</button><button class="upload-draft" name="mode" value="draft">Tải lên hosting và lưu nháp</button><small>Lưu nháp giữ cả ba vị trí. Chỉ bỏ chọn giữ ảnh gốc khi cần cắt và nén. Xuất bản để khách thấy ảnh mới.</small></div></div><div>';
            $prefix="slides[$id]";
            echo '<label class="toggle-line"><input type="checkbox" name="'.$prefix.'[enabled]" '.($s['enabled']?'checked':'').'> Hiển thị khi xuất bản</label>';
            foreach(['headline'=>'Tiêu đề','description'=>'Mô tả','cta'=>'Chữ trên nút','target'=>'Liên kết đích','photo'=>'URL ảnh HTTPS'] as $k=>$label)field($prefix."[$k]",$label,$k==='photo'&&str_starts_with($s[$k],'img:')?'':$s[$k],'text',false);
            hidden($prefix.'[upload]','');hidden($prefix.'[keep]','1');
            echo '<div class="crop" hidden><label>Phóng và cắt giữa<input type="range" min="1" max="3" step=".05" value="1"></label></div><button type="button" class="light clear-image">Dùng ảnh mặc định</button></div></div></article>';
        }
        echo '</div>';
    }else{
        echo '<article class="studio-grid"><div>';
        if($tab==='announcement'){
            echo '<p>Đang công khai · '.(announcementText($public)?'Bật':'Tắt').'</p><label><input type="checkbox" name="announcement_enabled" '.(($data['announcement_enabled']??true)?'checked':'').'> Hiển thị sau khi xuất bản</label><small>Để trống sẽ dùng cảnh báo thử nghiệm mặc định.</small>';
        }
        $logo=$data['logo'];
        if(str_starts_with($logo,'img:'))$data['logo']='';
        foreach(sectionData(contentFields(),$tab) as $k=>$label){
            field($k,$label,$data[$k],'text',$k==='name');
            if($k==='logo'){
                hidden('logo_upload','');hidden('keep_logo','1');
                echo '<label>Tải logo lên hosting<input id="logo-file" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="light" id="reset-logo">Dùng chữ MooZ</button>';
            }
        }
        echo '</div><div class="content-sample" id="preview"><small>Xem trước · Nội dung công khai</small><div class="device"><button type="button" class="wide">Desktop</button> <button type="button" class="narrow">Mobile 390px</button></div><div class="sample">';
        if($tab==='logo')echo '<img id="logo-preview" alt="Logo" '.($logo?'src="'.imageAttr(slideUrl($logo)).'"':'hidden').'>';
        if($tab==='logo')echo '<div id="wordmark" '.($logo?'hidden':'').'>'.h($data['name']).'</div><small id="logo-status"></small>';
        if($tab==='announcement')echo '<p id="notice-preview" data-default="'.h(announcementText([])).'">'.h(announcementText($data)?:'Đã tắt thông báo').'</p>';
        if($tab==='content')foreach(sectionData(contentFields(),$tab) as $k=>$label)echo '<p data-copy="'.$k.'">'.h($data[$k]).'</p>';
        echo '</div></div></article>';
    }
    echo '<div class="publish"><button name="mode" value="draft">Lưu nháp</button> <button name="mode" value="publish">Xuất bản</button>';

    echo '</div></form><details id="journal" open><summary>Lịch sử chỉnh sửa nội bộ</summary>';
    if(empty($contentState[$tab]['history']))echo '<p>Chưa có lịch sử. Các thay đổi mới sẽ ghi người sửa và giờ Việt Nam.</p>';
    foreach($contentState[$tab]['history']??[] as $log)echo '<p>'.h($log).'</p>';
    if($b)foreach($contentState['banner_archive']??[] as $fingerprint=>$entry){
        if($entry['slides']===$public['slides'])continue;
        form('content');hidden('rev',$contentState['rev']);hidden('snapshot',$fingerprint);
        $sources=array_map(static fn($slide)=>substr((string)($slide["photo"]??""),0,14) ?: "Không có ảnh",$entry["slides"]);
        echo '<p>'.h(implode(' / ',array_column($entry['slides'],'headline'))).' · '.h($entry['saved']).' · '.h(implode(' / ',$sources)).'</p><button name="mode" value="restore_banner">Khôi phục banner</button></form>';
    }
    echo '</details>';
}

function saveCover($id){
    if(!isset($_POST['cover_position']))return;
    $key='cover:'.$id;
    if(isset($_POST['reset_cover'])){putMeta($key,[]);return;}
    $position=val('cover_position');
    check(in_array($position,['top','center','bottom'],true));
    $url=val('cover_url',1000);
    check(!$url||preg_match('~^https://~i',$url)&&filter_var($url,FILTER_VALIDATE_URL),'Ảnh bìa cần URL HTTPS.');
    check(!$url||mediaUrl($url),'Hãy tải ảnh bìa thay vì dùng URL nguồn.');
    $previous=metaRow($key)['src']??'';
    $src=mediaFile('cover_file','pic:')?:($url?:(str_starts_with($previous,'pic:')?$previous:''));
    putMeta($key,['src'=>$src,'position'=>$position,'vi'=>val('cover_vi',240)]);
}

function coverForm($id,$photo){
    $cover=metaRow('cover:'.$id);
    $src=$cover['src']??'';
    $pos=$cover['position']??'center';
    echo '<section class="cover-editor"><h3>Ảnh bìa thẻ sản phẩm</h3><p>Chọn ảnh đúng mẫu đã làm sạch chữ Trung. Ảnh bìa dùng cho thẻ và chi tiết, kể cả khi phóng to. Kiểm tra ảnh trước khi xuất bản.</p>';
    echo '<div class="tile-media crop-'.$pos.'"><img id="cover-preview" '.($src?'data-custom="1"':'').' alt="Xem trước bìa" '.($src||$photo?'src="'.imageAttr(productImage($src?:$photo)).'"':'hidden').'><span class="tile-caption">'.h($cover['vi']??'').'</span></div>';
    echo '<label>Thay ảnh bìa · tối đa 350 KB<input type="file" name="cover_file" accept="image/png,image/jpeg,image/webp"></label>';
    field('cover_url','Hoặc URL bìa HTTPS',str_starts_with($src,'pic:')?'':$src,'url',false);
    echo '<label>Vùng ảnh ưu tiên<select name="cover_position">';
    foreach(['center'=>'Giữa','top'=>'Trên','bottom'=>'Dưới'] as $k=>$v)echo '<option value="'.$k.'" '.($pos===$k?'selected':'').'>'.$v.'</option>';
    echo '</select></label><label>Chữ Trung trên ảnh (chép để dịch)<input id="cover-zh" maxlength="60"></label><p>AI gửi nội dung sản phẩm hoặc ảnh cho OpenAI và có thể tính phí. Kiểm tra trước khi lưu.</p>
    <div class="ai-tools"><button type="button" id="cover-translate" data-ai="translate">Gợi ý dịch</button>
    <button type="button" data-ai="remake">Làm lại ảnh</button>
    <button type="button" data-ai="localize">Dịch chữ trên ảnh</button>
    <button type="button" data-ai="erase">Xóa chữ Trung</button></div><small role="status" aria-live="polite"></small>';
    echo '<label>Chú thích tiếng Việt trên bìa<input name="cover_vi" maxlength="60" value="'.h($cover['vi']??'').'"></label>';
    echo '<label><input type="checkbox" name="reset_cover"> Dùng lại ảnh gốc và bỏ chú thích khi lưu</label></section>';
}

function saveGallery($id,$primary){
    $old=metaRow('gallery:'.$id,true);
    $refs=$old;
    $seen=[$primary=>true];
    for($i=1;$i<=4;$i++){
        $field='gallery_'.$i;
        $upload=mediaFile($field,'pic:');
        if($upload)$refs[$i]=$upload;
        elseif(isset($_POST['remove_'.$field]))unset($refs[$i]);
        if(!isset($refs[$i]))continue;
        if(isset($seen[$refs[$i]]))unset($refs[$i]);
        else $seen[$refs[$i]]=true;
    }
    ksort($refs);
    if($old===$refs)return false;
    putMeta('gallery:'.$id,$refs);
    return true;
}
function galleryFields($id){
    $refs=metaRow('gallery:'.$id);
    echo '<details><summary>Ảnh chi tiết đã duyệt</summary><p>Chỉ tải ảnh đúng sản phẩm cho phép khách xem. Thứ tự sau bìa, mỗi ảnh tối đa 350 KB.</p>';
    for($i=1;$i<=4;$i++){
        echo '<label>Ảnh '.$i.'<input type="file" name="gallery_'.$i.'" accept="image/png,image/jpeg,image/webp"></label>';
        if(empty($refs[$i]))continue;
        $src=usablePhoto($refs[$i]);
        if($src)photoThumb($src,'Ảnh chi tiết '.$i);
        else echo '<small>Thiếu hoặc hỏng ảnh '.$i.'</small>';
        echo '<label><input type="checkbox" name="remove_gallery_'.$i.'">Bỏ ảnh '.$i.'</label>';
    }
    echo '</details>';
}
function detailGallery($id,$primary){
    $seen=[$primary=>true];
    foreach(metaRow('gallery:'.$id) as $slot=>$ref){
        if(isset($seen[$ref])||!usablePhoto($ref))continue;
        $seen[$ref]=true;
        echo '<button type="button" class="zoom-photo" data-gallery="'.(int)$slot.'"><img loading="lazy" src="'.imageAttr(productImage($ref)).'" alt="Ảnh chi tiết '.(int)$slot.'">Phóng to ảnh</button>';
    }
}
