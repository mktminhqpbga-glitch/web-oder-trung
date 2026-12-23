<?php
if(!defined('MOOZ_ROOT'))exit;
function contentFields(){
    return ['name'=>'Tên cửa hàng','logo'=>'Logo HTTPS','announcement'=>'Thông báo đầu trang','quote'=>'Giới thiệu báo giá','zalo'=>'Mã Zalo thử','contact'=>'Liên hệ','address'=>'Địa chỉ liên hệ','warehouse'=>'Địa chỉ kho','hours'=>'Giờ làm việc','eta'=>'Thời gian hàng về','policy'=>'Chính sách hoàn cọc và hủy','footer'=>'Chân trang'];
}
function initialContent(){
    $initial=array_fill_keys(array_keys(contentFields()),'');
    $initial['name']='MooZ';$initial['quote']='Shop kiểm tra giá và mẫu từ 1688, Taobao hoặc Tmall.';
    $initial['policy']='Gửi yêu cầu hủy hoặc hoàn cọc qua chat để shop xét theo tình trạng đơn.';
    $initial['eta']='Shop xác nhận thời gian về hàng sau khi kiểm tra nguồn.';
    $initial['zalo']='ZALO-TEST';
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
function brand($c){
    return $c['logo']?'<img class="brand-img" src="'.h(slideUrl($c['logo'])).'" alt="'.h($c['name']).'">':h($c['name']);
}
function storeFooter(){
    global $public;
    echo '<section class="contact"><div><h3>Liên hệ</h3>';
    foreach(['contact','address','warehouse','hours'] as $k)if(!empty($public[$k]))echo '<p>'.($k==='warehouse'?'Kho · ':'').h($public[$k]).'</p>';
    echo '<a class="link-action" href="/?p=chat&amp;zalo=1">Gửi Zalo giả lập · '.h($public['zalo']).'</a></div><div><h3>Đặt hàng và hoàn cọc</h3><p>'.h($public['eta']).'</p><p>'.h($public['policy']).'</p><p>'.h($public['footer']).'</p></div></section>';
}
function slideUrl($value){
    if(str_starts_with($value,'img:'))return metaRow($value)['src']??'';
    return $value?:MOOZ_ASSETS.'/hero.webp';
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
function sectionData($data,$banner){
    return $banner?['slides'=>$data['slides']]:array_diff_key($data,['slides'=>true]);
}
function contentVersions($state,$live){
    // Split existing shared snapshots on first use, preserving both sets of edits.
    foreach(['draft','previous'] as $key){
        if(!isset($state[$key]))continue;
        foreach(['banners','content'] as $section){
            $part=sectionData($state[$key],$section==='banners');
            if($part!==sectionData($live,$section==='banners'))$state[$section][$key]=$part;
        }
        unset($state[$key]);
    }
    return $state;
}
function saveContent(){
    global $db,$tab;
    $mode=val('mode');$isBanner=$tab==='banners';
    check(in_array($tab,['content','banners'],true));
    check(in_array($mode,['draft','publish','undo'],true));
    $db->beginTransaction();
    $state=metaRow('storefront',true);
    check(val('rev')===(string)($state['rev']??0),'Có thay đổi mới. Tải lại trước khi lưu.');
    $live=$state['published']??initialContent();
    $state=contentVersions($state,$live);
    $data=($state[$tab]['draft']??[])+$live;
    $state['history']??=[];
    if($mode==='undo'){
        check(!empty($state[$tab]['previous']));
        $data=$state[$tab]['previous']+$live;
    }elseif(!$isBanner){
        $previousLogo=$data['logo'];
        foreach(contentFields() as $key=>$label)$data[$key]=val($key,800);
        check($data['name']!==''&&strlen($data['name'])<=48,'Tên shop dài tối đa 48 byte.');
        check(!$data['logo']||(str_starts_with($data['logo'],'https://')&&filter_var($data['logo'],FILTER_VALIDATE_URL)),'Logo cần URL HTTPS.');
        if($upload=val('logo_upload',100000))$data['logo']=uploadedImage($upload);
        elseif(!$data['logo']&&val('keep_logo')&&str_starts_with($previousLogo,'img:'))$data['logo']=$previousLogo;
    }else{
        $ids=array_keys($_POST['slides']??[]);
        $sorted=$ids;sort($sorted);check($sorted===[1,2,3]);
        $data['slides']=[];
        foreach($ids as $id){
            $row=['id'=>$id,'enabled'=>isset($_POST['slides'][$id]['enabled'])];
            foreach(['headline','description','cta','target','photo'] as $k)$row[$k]=slideInput($id,$k,900);
            $target=$row['target']?:'/#shop';
            check(preg_match('~^/(?!/)[^\\\\\s]*$~D',$target)||(str_starts_with($target,'https://')&&filter_var($target,FILTER_VALIDATE_URL)),'Liên kết phải bắt đầu bằng / hoặc HTTPS.');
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
            $row['photo']=$photo;
            check(!$row['enabled']||$row['headline']!=='','Nhập tiêu đề cho banner được bật.');
            $data['slides'][]=$row;
        }
    }
    if($mode==='draft')$state[$tab]['draft']=sectionData($data,$isBanner);
    else{
        $state[$tab]['previous']=sectionData($live,$isBanner);
        $state['published']=$data;
        if($mode!=='undo')unset($state[$tab]['draft']);
    }
    $label=['draft'=>'Lưu nháp','publish'=>'Xuất bản','undo'=>'Quay lại'][$mode];
    $state['rev']=($state['rev']??0)+1;
    if($mode!=='draft')$state['liveRev']=$state['rev'];
    array_unshift($state['history'],'#'.$state['rev'].' · '.auditStamp().' · '.$label.' · '.($isBanner?'Banner':'Nội dung'));
    $state['history']=array_slice($state['history'],0,20);
    putMeta('storefront',$state);
    $keep=[];
    foreach([$state['published']??$live,$state['banners']['previous']??[],$state['content']['previous']??[],
        $state['banners']['draft']??[],$state['content']['draft']??[]] as $part){
        $keep[]=$part['logo']??'';
        foreach($part['slides']??[] as $s)$keep[]=$s['photo'];
    }
    foreach(sql("SELECT k FROM mz_meta WHERE k LIKE 'img:%'")->fetchAll(PDO::FETCH_COLUMN) as $k)
        if(!in_array($k,$keep,true))sql('DELETE FROM mz_meta WHERE k=?',[$k]);
    commitShop();$_SESSION['message']=$label.($mode==='draft'?' · Khách vẫn xem bản đang chạy.':' · Đã cập nhật cửa hàng.');
    go('/admin/?p='.($isBanner?'banners':'content'));
}
function contentEditor(){
    global $contentState,$public,$tab;
    $b=$tab==='banners';$contentState=contentVersions($contentState,$public);
    $data=($contentState[$tab]['draft']??[])+$public;
    $data+=array_fill_keys(array_keys(contentFields()),'');
    echo '<div class="heading"><h1>'.($b?'Banner trang chủ':'Nội dung cửa hàng').'</h1><a class="link-action" href="/admin/?p='.($b?'content':'banners').'">'.($b?'Nội dung cửa hàng':'Banner trang chủ').' →</a></div>';
    echo '<p>'.(isset($contentState[$tab]['draft'])?'Đang sửa bản nháp. ':'').'Xuất bản và quay lại chỉ áp dụng cho mục này. Lịch sử chỉ dành cho shop.</p>';
    echo '<section class="revision"><div><b>Đang công khai · v'.(int)($contentState['liveRev']??0).'</b><p>'.h($contentState['history'][0]??'Chưa có thao tác được ghi nhận. Lưu nháp hoặc xuất bản để bắt đầu lịch sử.').'</p><a href="#journal">Xem lịch sử ↓</a></div>';
    if(isset($contentState[$tab]['previous'])){
        form('content');hidden('rev',$contentState['rev']);
        echo '<button name="mode" value="undo">Quay lại bản trước</button></form>';
    }else echo '<small>Chưa có bản trước để khôi phục.</small>';
    echo '</section><form method="post" enctype="multipart/form-data" class="studio">';
    hidden('csrf',$_SESSION['csrf']);hidden('action','content');hidden('rev',$contentState['rev']??0);
    if($b){
        echo '<p class="sort-tip">Kéo ⠿ hoặc dùng ↑ ↓ để sắp xếp. Banner bật đầu tiên là ảnh bìa, các banner tiếp theo nằm dưới danh sách sản phẩm.</p><div class="slide-list">';
        $live=array_values(array_filter($public['slides'],fn($s)=>$s['enabled']));
        foreach($data['slides'] as $i=>$s){
            $id=$s['id'];$pos=array_search($id,array_column($live,'id'),true);
            $status=$pos===false?'Đang ẩn':($pos===0?'Ảnh bìa hiện tại':'Đang hiện · '.($pos+1));
            $img=slideUrl($s['photo']);
            echo '<article class="slide" data-slide="'.$id.'"><div class="heading"><button class="drag" type="button" draggable="true" aria-label="Kéo banner '.$id.'">⠿</button><b>Banner '.$id.'</b><span class="pill '.($pos===false?'inactive':'live').'">'.h($status).'</span><button type="button" class="up" aria-label="Đưa lên '.$id.'">↑</button><button type="button" class="down" aria-label="Đưa xuống '.$id.'">↓</button></div>';
            echo '<div class="studio-grid"><div><div class="device"><button type="button" class="light wide">Desktop</button> <button type="button" class="light narrow">Mobile 390px</button></div>';
            echo '<div class="sample"><img src="'.h($img).'" data-default="'.h(MOOZ_ASSETS.'/hero.webp').'" alt="Ảnh xem trước"><strong>'.h($s['headline']).'</strong><p>'.h($s['description']).'</p><a class="btn" href="'.h($s['target']).'" target="_blank" rel="noreferrer" '.(!$s['cta']?'hidden':'').'>'.h($s['cta']).'</a></div>';
            $saved=$s['photo'];
            $key=str_starts_with($saved,'img:')?'IMG-'.strtoupper(substr($saved,4,12)):($saved?'URL-'.strtoupper(substr(hash('sha256',$saved),0,12)):'MOOZ-DEFAULT');
            echo '<p class="asset-key">Mã ảnh đã lưu · <strong>'.h($key).'</strong></p>';
            echo '<small class="image-status">'.(str_starts_with($s['photo'],'img:')?'Ảnh trên hosting · '.substr($s['photo'],4,12):($s['photo']?'Ảnh từ URL':'Ảnh bìa MooZ mặc định')).'</small><div class="file-zone"><label>Ảnh banner '.$id.' · JPEG, PNG, WebP<input type="file" name="banner_'.$id.'" accept="image/jpeg,image/png,image/webp"></label><label class="original-choice" hidden><input type="checkbox" class="keep-original"> Giữ ảnh gốc · tối đa 350 KB</label><button type="button" class="pick-photo" hidden>Chọn ảnh tải lên</button><button class="upload-draft" name="mode" value="draft">Tải lên hosting và lưu nháp</button><small>Xuất bản để khách thấy ảnh mới.</small></div></div><div>';
            $prefix="slides[$id]";
            echo '<label class="toggle-line"><input type="checkbox" name="'.$prefix.'[enabled]" '.($s['enabled']?'checked':'').'> Hiển thị khi xuất bản</label>';
            foreach(['headline'=>'Tiêu đề','description'=>'Mô tả','cta'=>'Chữ trên nút','target'=>'Liên kết đích','photo'=>'URL ảnh HTTPS'] as $k=>$label)field($prefix."[$k]",$label,$k==='photo'&&str_starts_with($s[$k],'img:')?'':$s[$k],'text',false);
            hidden($prefix.'[upload]','');hidden($prefix.'[keep]','1');
            echo '<div class="crop" hidden><label>Phóng và cắt giữa<input type="range" min="1" max="3" step=".05" value="1"></label></div><button type="button" class="light clear-image">Dùng ảnh mặc định</button></div></div></article>';
        }
        echo '</div>';
    }else{
        echo '<article class="studio-grid"><div>';
        $logo=$data['logo'];
        if(str_starts_with($logo,'img:'))$data['logo']='';
        foreach(contentFields() as $k=>$label){
            field($k,$label,$data[$k],'text',$k==='name');
            if($k==='logo'){
                hidden('logo_upload','');hidden('keep_logo','1');
                echo '<label>Tải logo lên hosting<input id="logo-file" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="light" id="reset-logo">Dùng chữ MooZ</button>';
            }
        }
        echo '</div><div class="content-sample"><small>Xem trước · Nội dung công khai</small><div class="device"><button type="button" class="wide">Desktop</button> <button type="button" class="narrow">Mobile 390px</button></div><div class="sample">';
        echo '<img id="logo-preview" alt="Logo" '.($logo?'src="'.h(slideUrl($logo)).'"':'hidden').'>';
        foreach(contentFields() as $k=>$label)if($k!=='logo')echo '<p data-copy="'.$k.'">'.h($data[$k]).'</p>';
        echo '</div></div></article>';
    }
    echo '<div class="publish"><button name="mode" value="draft">Lưu nháp</button> <button name="mode" value="publish">Xuất bản</button>';

    echo '</div></form><details id="journal" open><summary>Lịch sử chỉnh sửa nội bộ</summary>';
    if(empty($contentState['history']))echo '<p>Chưa có lịch sử. Các thay đổi mới sẽ ghi người sửa và giờ Việt Nam.</p>';
    foreach($contentState['history']??[] as $log)echo '<p>'.h($log).'</p>';
    echo '</details>';
}
