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
function uploadedImage($upload){
    check(str_starts_with($upload,'data:image/webp;base64,'),'Ảnh cần định dạng WebP.');
    $bytes=base64_decode(substr($upload,23),true);
    check($bytes&&strlen($bytes)<=65000&&(@getimagesizefromstring($bytes)['mime']??'')==='image/webp','Ảnh quá lớn hoặc không hợp lệ.');
    $id='img:'.hash('sha256',$bytes);
    putMeta($id,['src'=>$upload]);
    return $id;
}
function saveContent(){
    global $db,$tab;
    $mode=val('mode');$isBanner=$tab==='banners';
    check(in_array($mode,['draft','publish','undo'],true));
    $db->beginTransaction();
    $state=metaRow('storefront',true);
    check(val('rev')===(string)($state['rev']??0),'Có thay đổi mới. Tải lại trước khi lưu.');
    $live=$state['published']??initialContent();
    $data=$state['draft']??$live;
    $state['history']??=[];
    if($mode==='undo'){
        check(!empty($state['previous']));
        $data=$state['previous'];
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
            }elseif(!$photo&&slideInput($id,'keep')){
                foreach(($state['draft']??$live)['slides'] as $old)if($old['id']===$id&&str_starts_with($old['photo'],'img:'))$photo=$old['photo'];
            }else check(!$photo||(str_starts_with($photo,'https://')&&filter_var($photo,FILTER_VALIDATE_URL)),'Ảnh cần URL HTTPS.');
            $row['photo']=$photo;
            check(!$row['enabled']||$row['headline']!=='','Nhập tiêu đề cho banner được bật.');
            $data['slides'][]=$row;
        }
    }
    if($mode==='draft')$state['draft']=$data;
    else{
        $state['previous']=$live;
        $state['published']=$data;
        unset($state['draft']);
    }
    $label=['draft'=>'Lưu nháp','publish'=>'Xuất bản','undo'=>'Quay lại'][$mode];
    $state['rev']=($state['rev']??0)+1;
    array_unshift($state['history'],auditStamp().' · '.$label.' · '.($isBanner?'Banner':'Nội dung'));
    $state['history']=array_slice($state['history'],0,20);
    putMeta('storefront',$state);
    $keep=[];
    foreach(['published','previous','draft'] as $part){
        $keep[]=$state[$part]['logo']??'';
        foreach($state[$part]['slides']??[] as $s)$keep[]=$s['photo'];
    }
    foreach(sql("SELECT k FROM mz_meta WHERE k LIKE 'img:%'")->fetchAll(PDO::FETCH_COLUMN) as $k)
        if(!in_array($k,$keep,true))sql('DELETE FROM mz_meta WHERE k=?',[$k]);
    commitShop();$_SESSION['message']=$label.($mode==='draft'?' · Khách vẫn xem bản đang chạy.':' · Đã cập nhật cửa hàng.');
    go('/admin/?p='.($isBanner?'banners':'content'));
}
function contentEditor(){
    global $contentState,$public,$tab;
    $b=$tab==='banners';$data=$contentState['draft']??$public;
    $data+=array_fill_keys(array_keys(contentFields()),'');
    echo '<div class="heading"><h1>'.($b?'Banner trang chủ':'Nội dung cửa hàng').'</h1><a class="link-action" href="/admin/?p='.($b?'content':'banners').'">'.($b?'Nội dung cửa hàng':'Banner trang chủ').' →</a></div>';
    echo '<p>'.(isset($contentState['draft'])?'Đang sửa bản nháp. ':'').'Xuất bản áp dụng cả banner và nội dung đã lưu nháp. Lịch sử chỉ dành cho shop.</p>';
    echo '<form method="post" class="studio">';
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
            echo '<small class="image-status">'.($s['photo']?'Ảnh đã chọn':'Ảnh bìa MooZ mặc định').'</small><button type="button" class="pick-photo">Chọn ảnh tải lên</button><button class="upload-draft" name="mode" value="draft" hidden>Tải lên hosting và lưu nháp</button></div><div>';
            $prefix="slides[$id]";
            echo '<label class="toggle-line"><input type="checkbox" name="'.$prefix.'[enabled]" '.($s['enabled']?'checked':'').'> Hiển thị khi xuất bản</label>';
            foreach(['headline'=>'Tiêu đề','description'=>'Mô tả','cta'=>'Chữ trên nút','target'=>'Liên kết đích','photo'=>'URL ảnh HTTPS'] as $k=>$label)field($prefix."[$k]",$label,$k==='photo'&&str_starts_with($s[$k],'img:')?'':$s[$k],'text',false);
            hidden($prefix.'[upload]','');hidden($prefix.'[keep]','1');
            echo '<label>Tải ảnh từ thiết bị<input type="file" accept="image/jpeg,image/png,image/webp"></label><div class="crop" hidden><label>Phóng và cắt giữa<input type="range" min="1" max="3" step=".05" value="1"></label></div><button type="button" class="light clear-image">Dùng ảnh mặc định</button></div></div></article>';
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
    if(isset($contentState['previous']))echo ' <button name="mode" value="undo" formnovalidate>Quay lại bản trước</button>';
    echo '</div></form><details open><summary>Lịch sử chỉnh sửa nội bộ</summary>';
    foreach($contentState['history']??[] as $log)echo '<p>'.h($log).'</p>';
    echo '</details>';
}
