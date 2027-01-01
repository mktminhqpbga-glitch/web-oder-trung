<?php
if(!isset($db))exit;
// Map obsolete storefront links in published banners without editing saved revisions.
function catalogTarget($target){
    $url=shopText($target,'/?p=shop#shop');
    if(preg_match('~^/(?:products(?:\.php)?/?|san-pham/?|\?p=products)?(?:#shop)?$~iD',$url)&&$url!=='/')return '/?p=shop#shop';
    return $url;
}
function viewIcon($key){
    $icons=[
        'bag'=>'M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 018 0v3',
        'menu'=>'M3 6h18M3 12h18M3 18h18',
        'link'=>'M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-2 2M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l2-2',
        'search'=>'M17 10a7 7 0 11-14 0 7 7 0 0114 0ZM15 15l6 6'
    ];
    return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'.$icons[$key].'"/></svg>';
}
if($admin&&$manager){
    echo '<strong>Kênh người bán</strong><nav aria-label="Quản lý">';
    $section=$updates?'updates':(in_array($tab,['safety','reconcile','links','products','chat','settings','banners','content','inventory'])?$tab:'orders');
    if(in_array($tab,['logo','announcement'],true))$section='content';
    if($tab==='photo')$section='links';
    if($tab==='ai')$section='settings';
    $menu=[
        'orders'=>['Đơn hàng','M4 5h16v16H4z M8 3h8v5H8z M8 12h8 M8 16h5'],
        'links'=>['Link khách','M9 15l6-6 M10 6l2-2a6 6 0 018 8l-3 3 M14 18l-2 2a6 6 0 01-8-8l3-3'],
        'products'=>['Sản phẩm','M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10'],
        'chat'=>['Chat','M3 4h18v13H9l-6 4z M8 9h8 M8 13h4'],
        'content'=>['Nội dung','M4 5h16v14H4z M8 10h8 M8 14h5'],
        'banners'=>['Banner','M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h1'],
        'settings'=>['Cấu hình','M3 6h4m4 0h10 M3 18h10m4 0h4 M7 4h4v4H7z M13 16h4v4h-4z'],
        'inventory'=>['Kiểm kê','M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5'],
        'updates'=>['Cập nhật','M4 11a8 8 0 0114-4l2 2 M20 4v5h-5 M20 13a8 8 0 01-14 4l-2-2 M4 20v-5h5']
    ];
    $menu['reconcile']=['Đối soát','M4 4h16v16H4z M7 12l3 3 7-7'];
    $menu['safety']=['An toàn','M12 2l9 4v6q-1 7-9 10-8-3-9-10V6z M8 12l3 3 5-6'];
    $pendingRows=$rootAdmin?linkRows(true,'',true,'',false):[];
    $menu['links'][0].=' ('.count($pendingRows).')';
    if(!$rootAdmin)$menu=array_intersect_key($menu,array_flip(['orders','reconcile']));
    foreach($menu as $key=>[$title,$path]){
        $dest=$key==='orders'?'':($key==='updates'?'updates/':'?p='.$key);
        echo '<a href="/admin/'.$dest.'" '.($key===$section?'aria-current="page"':'').'><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="'.$path.'"/></svg>'.$title.'</a>';
    }
    echo '</nav><a href="/">Xem cửa hàng →</a>';
}elseif(!$admin){
    echo '<button class="toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navigation" hidden>'.viewIcon('menu').'</button>
        <nav id="navigation" aria-label="Cửa hàng">';
    $current=$tab==='detail'?'shop':$tab;
    $links=['shop'=>'Sản phẩm','quotes'=>'Báo giá','links'=>'Dán link','orders'=>'Đơn hàng','chat'=>'Hỗ trợ'];
    $links[$user?'account':'login']='Tài khoản';
    foreach($links as $key=>$label){
        $href=$key==='shop'?'/?p=shop#shop':'/?p='.$key;
        echo '<a href="'.$href.'"'.($current===$key?' aria-current="page"':'').'>'.h($label).'</a>';
    }
    if($manager)echo '<a class="menu-manager" href="/admin/">Quản trị</a>';
    echo '</nav><a class="bag"'.($current==='cart'?' aria-current="page"':'').' aria-live="polite" href="/?p=cart">'.viewIcon('bag').'Giỏ hàng (<b>'.array_sum(array_column($_SESSION['cart']??[],2)).'</b>)</a>';
}
if($user){form('logout');echo '<button>Đăng xuất</button></form>';}
echo '</header><main id="main-content" tabindex="-1"><script defer src="'.MOOZ_ASSETS.'/verify.js?v='.str_replace('.','',runningVersion()).'"></script>';notice($error);
if($admin && in_array($tab,['products','links'],true)&&queryText('manage')===''){
    echo '<aside class="guide"><strong>1688 · Admin nhập thủ công</strong><span>Kiểm tra đúng mẫu trên trang nguồn. Tự nhập giá, ảnh, số lượng tối thiểu và phí vận chuyển trước khi duyệt.</span></aside>';
}
if($admin&&in_array($tab,['orders','settings'],true)){
    echo '<aside class="guide"><strong>Thanh toán mô phỏng</strong><span>Trạng thái do shop ghi nhận. Hệ thống không thu tiền hoặc xác nhận giao dịch ngân hàng.</span></aside>';
}
if($admin&&in_array($tab,['chat','links','orders'],true)){
    echo '<p class="service-note">Zalo mô phỏng · Thông tin liên hệ chỉ lưu tại shop. Không gửi tin qua Zalo.</p>';
}
if(!$admin&&$rootAdmin){
    echo '<nav class="manager-entry" aria-label="Quản trị cửa hàng"><a href="/admin/">Vào Admin</a><a href="/admin/?p=links">Xử lý BG</a><a href="/admin/?p=inventory#bg-status">Ảnh BG</a></nav>';
}
if(!$admin){
    $departments=departments();
    $dept=$tab==='shop'?queryText('dept'):'';
    if(!isset($departments[$dept]))$dept='';
    echo '<div class="service-row">';
    if(in_array($tab,['shop','detail','cart','orders'],true)){
        $local=$tab==='shop'&&!$dept&&queryText('q')===''&&queryText('sort')===''&&queryText('group')==='';
        echo '<a class="departments-link" href="'.($local?'':'/').'#departments">'.viewIcon('menu').'Danh mục</a>';
    }
    echo '<form class="search finder" id="search" action="/#shop"><input type="search" name="q" placeholder="Tìm hàng" aria-label="Tìm sản phẩm" value="'.h($tab==='shop'?queryText('q'):'').'">';
    if($tab==='shop'){hidden('dept',$dept);hidden('group',queryText('group'));hidden('sort',queryText('sort'));}
    echo '<button aria-label="Tìm"><span>'.viewIcon('search').'</span></button></form><a href="/?p=quotes">Báo giá</a><a href="/?p=chat&amp;zalo=1">Chat / Zalo</a></div>';
}
if(!$admin && in_array($tab,['quotes','links'],true)){
    echo '<ol class="quote-path" aria-label="Các bước mua hộ"><li>Tìm báo giá</li><li>Shop kiểm tra mẫu</li><li>Chọn hàng và đặt</li></ol>';
}
$paymentScreen=!$admin&&in_array($tab,['cart','orders'],true);
if($paymentScreen&&!str_contains((string)$error,'Thanh toán mô phỏng'))echo '<p class="service-note">Thanh toán mô phỏng · Không chuyển tiền thật.</p>';
if(!$admin&&$tab==='chat')echo '<p class="service-note">Zalo mô phỏng · Tin nhắn chỉ lưu tại shop.</p>';
if(!$admin&&$tab!=='detail'&&($notice=announcementText($public))){
    if(preg_match('/thử nghiệm|mô phỏng|nội bộ|chờ shop/iu',$notice))$notice='Vui lòng không chuyển tiền thật.';
    if(!$paymentScreen||$notice!=='Vui lòng không chuyển tiền thật.')echo '<aside class="shop-alert">'.h($notice).'</aside>';
}
if(!$admin&&$tab==='account'){accountPage();return;}
if(!$admin&&$tab==='reset'){
    echo '<h1>Đặt lại mật khẩu</h1><p>Dùng mã đã tạo trong Hồ sơ. Nếu chưa có mã, liên hệ shop để xác minh.</p>';
    form('reset');authFields();field('recovery','Mã khôi phục');echo '<button>Đổi mật khẩu</button></form>';return;
}
if(($admin&&!$manager)||(!$admin&&$tab==='login')){
    if($user){echo '<p>Phiên này không có quyền truy cập. Hãy đăng xuất trước.</p>';return;}
    echo '<section class="small"><h1>'.($admin?'Quản trị MooZ':'Tài khoản').'</h1>';
    form('login');authFields();echo '<button>Đăng nhập</button></form>';
    if(!$admin){
        echo '<details><summary>Tạo tài khoản</summary>';form('register');authFields();echo '<button>Đăng ký</button></form></details><a href="/?p=reset">Quên mật khẩu?</a>';
    }
    echo '</section>';return;
}
if($admin&&$tab==='safety'){safetyPage();
}elseif($admin&&$tab==='reconcile'){reconcilePage();
}elseif($admin&&$updates){
    renderUpdater($release);
}elseif($admin&&isset(contentSections()[$tab])){contentEditor();
}elseif($admin&&$tab==='inventory'){inventoryPage();
}elseif($admin&&$tab==='photo'){requestImagePage();
}elseif($admin&&$tab==='ai'){aiPage();
}elseif($admin&&$tab==='settings'){echo '<a class="btn" href="/admin/?p=ai">Cấu hình AI</a>';configPage();
}elseif($admin&&$tab==='products'&&queryText('manage')==='stock'){
    warehousePage();
}elseif($admin&&$tab==='products'&&queryText('manage')==='departments'){
    departmentEditor();
}elseif($admin&&$tab==='products'){
    $p=sql('SELECT * FROM mz_products WHERE id=?',[(int)($_GET['id']??0)])->fetch();
    if(submitted('action')==='save'){
        $p=$p?:[];
        foreach(['title','photo','source','description','variants'] as $key)$p[$key]=submitted($key);
        $p['active']=isset($_POST['active']);
    }
    echo '<h1>Sản phẩm</h1><a class="btn" href="/admin/?p=products&amp;manage=stock">Kho hàng và cảnh báo</a> <a class="btn" href="/admin/?p=products&amp;manage=departments">Quản lý ngành hàng</a> <a class="btn" href="/admin/?p=ai">Cấu hình AI</a> <a class="link-action" href="#product-list">Danh sách sản phẩm ↓</a><div class="split"><article id="product-editor"><h2>Thông tin sản phẩm</h2><p class="service-note">Dùng tên tiếng Việt và ảnh đúng mẫu. Link gốc dành cho nội bộ.</p>';
    if(!empty($p['id'])&&submitted('action')!=='save'){
        $facts=productFacts($p);$rev=shopRevision($p,$facts);
        $confirmed=metaRow('shop-confirm:'.$p['id']);
        if(($confirmed['revision']??'')===$rev)echo '<p>Đã xác nhận shop · '.h($confirmed['by']).'</p>';
        else{
            echo '<p>'.(shopReady($facts)?'Shop chờ xác nhận':'Cần tên shop và nơi gửi đã dịch').'</p>';
            form('confirm_shop');hidden('id',$p['id']);hidden('revision',$rev);
            echo '<button '.(shopReady($facts)?'':'disabled').'>Xác nhận shop</button></form>';
        }
    }
    form('save');hidden('submission',bin2hex(random_bytes(16)));hidden('id',$p['id']??0);field('title','Tên sản phẩm',sampleTitle($p['title']??'')?'':($p['title']??''));
    field('price','Giá CNY (ví dụ 20.50)',submitted('price',isset($p['fen'])?(string)($p['fen']/100):''));
    $photo=$p['photo']??'';
    echo '<div class="file-zone"><label>Ảnh sản phẩm · tối đa 350 KB<input type="file" name="product_file" accept="image/png,image/jpeg,image/webp"></label>';
    field('photo','Hoặc URL ảnh HTTPS',str_starts_with($photo,'pic:')?'':$photo,'url',false);
    echo '<img id="item-preview" alt="Xem trước ảnh sản phẩm" '.($photo?'src="'.imageAttr(productImage($photo)).'"':'hidden').'>';
    if(str_starts_with($photo,'pic:'))echo '<small>Ảnh gốc trên hosting · '.h(substr($photo,4,12)).'</small><label><input type="checkbox" name="remove_photo"> Bỏ ảnh đã tải khi lưu</label>';
    echo '</div>';
    coverForm($p["id"]??0,$photo);
    galleryFields($p["id"]??0);
    echo '<section class="source-panel"><h3>Nguồn hàng · Nội bộ</h3><p>Nhập tay từ 1688, Taobao hoặc Tmall. Đối chiếu đúng mẫu, giá CNY và MOQ trên trang nguồn trước khi lưu.</p>';
    if(!empty($p['source'])&&sourceCandidate($p['source'])){
        $identity=listingIdentity($p['source']);
        echo '<a class="link-action" target="_blank" rel="noopener noreferrer" href="'.h($p['source']).'">Mở nguồn '.h($identity?:marketLabel($p['source'])).' ↗</a>';
    }
    field('source','Link gốc',$p['source']??(is_string($_GET['url']??null)?$_GET['url']:''),'url',false);
    echo '</section>';
    $req=(int)queryText('request');
    $info=!empty($p['id'])?productFacts($p):[];
    foreach(['shop_vi'=>'Tên shop tiếng Việt','origin_vi'=>'Nơi gửi tiếng Việt'] as $name=>$label)
        field($name,$label,submitted($name,$info[$name]??''),'text',false);
    $catalog=!empty($p['id'])?metaRow('catalog:'.$p['id']):[];
    hidden('catalog_rev',submitted('catalog_rev',hash('sha256',serialize($catalog))));
    $selected=submitted('department',$catalog['department']??'');
    if($selected!==''&&!isset(departments(true)[$selected]))$selected='other';
    echo '<label>Ngành hàng<select name="department"><option value="">Theo tên sản phẩm</option>';
    foreach(departments(true) as $id=>[$label])echo '<option value="'.$id.'" '.($selected===$id?'selected':'').'>'.h($label).'</option>';
    echo '</select></label>';
    $mode=submitted('flash',isset($catalog['start'])?'scheduled':(isset($catalog['flash'])?($catalog['flash']?'yes':'no'):'auto'));
    echo '<label>Flash Sale<select name="flash">';
    foreach(['auto'=>'Theo tên sản phẩm','yes'=>'Hiển thị','no'=>'Tắt','scheduled'=>'Theo lịch'] as $key=>$label)echo '<option value="'.$key.'" '.($mode===$key?'selected':'').'>'.$label.'</option>';
    echo '</select></label><fieldset class="sale-editor"><legend>Lịch Flash Sale · Giờ Việt Nam</legend><small>Chọn Theo lịch để áp dụng giá ưu đãi từ giờ bắt đầu đến ngay trước giờ kết thúc. Các chế độ khác giữ giá bán thường.</small>';
    foreach(['start'=>'Bắt đầu','end'=>'Kết thúc'] as $key=>$label)
        field('sale_'.$key,$label,submitted('sale_'.$key,isset($catalog[$key])?saleLocal($catalog[$key]):''),'datetime-local',false);
    field('sale_price','Giá Flash Sale (CNY)',submitted('sale_price',isset($catalog['sale_fen'])?(string)($catalog['sale_fen']/100):''),'text',false);
    if($state=saleState($catalog,time()))echo '<strong>Lịch đã lưu · '.$state.'</strong>';
    echo '</fieldset>';
    field('original_price','Giá gốc CNY trước ưu đãi',submitted('original_price',empty($catalog['original_fen'])?'':(string)($catalog['original_fen']/100)),'text',false);
    field('tags','Thẻ tìm kiếm',submitted('tags',$info['tags']??''),'text',false);
    field('shop','Shop nguồn',submitted('shop',$info['shop']??''),'text',false);
    foreach(['origin'=>'Nơi gửi','moq'=>'MOQ (số lượng tối thiểu)','freight'=>'Ship nội địa Trung Quốc (tham khảo)'] as $key=>$label)
        field($key,$label,submitted($key,$info[$key]??''),'text',false);
    if($req){
        hidden('request',$req);field('hours','Hạn báo giá BG-'.$req.' (giờ)',24,'number');
        echo '<p>Gửi báo giá tạo bản riêng cho khách sau khi xác minh nguồn. Đăng bán chỉ áp dụng khi lưu sản phẩm. Chỉ lưu nháp sẽ không gửi cho khách.</p>';
    }
    field('variants','Mẫu, cách nhau bằng dấu phẩy',$p['variants']??'','text',false);
    $inventory=!empty($p['id'])?metaRow('stock:'.$p['id']):[];
    hidden('stock_rev',submitted('stock_rev',hash('sha256',serialize($inventory))));
    echo '<fieldset class="sale-editor" id="stock-input"><legend>Tồn kho theo phân loại</legend><label>Mỗi dòng một mẫu<textarea rows="4" name="stock_text" placeholder="Trắng = 10&#10;Đen = 0">'.h(submitted('stock_text',stockText($inventory))).'</textarea></label><small>Điền đủ các mẫu theo tên ở trên. Không có mẫu riêng thì nhập = 10 cho 10 chiếc. Số 0 là hết hàng. Để trống nếu chưa theo dõi.</small>';
    field('stock_reason','Lý do cập nhật kho',submitted('stock_reason'),'text',false);
    if($inventory)echo '<a class="link-action" href="/admin/?p=products&amp;manage=stock&amp;item='.(int)$p['id'].'">Đổi tên mẫu và xem nhật ký →</a>';
    if($inventory)echo '<label><input name="untrack"  type="checkbox"> Xác nhận bỏ theo dõi nếu xóa hết các dòng</label>';
    echo '</fieldset>';
    echo '<label>Mô tả<textarea name="description">'.h(submitted('description',$info['description']??'')).'</textarea></label><label><input type="checkbox" name="reviewed"> Đã kiểm tra nguồn, mẫu và giá (bắt buộc khi đăng sản phẩm có link)</label><label><input type="checkbox" name="active" '.(($p['active']??1)?'checked':'').'> Đăng bán</label><details class="review-sheet"><summary>Xem trước '.($req?'báo giá BG-'.$req:'sản phẩm').'</summary><div class="review-content"></div><p>Đối chiếu giá CNY, mẫu và vận chuyển trước khi lưu. Khách chỉ thấy báo giá khi bạn gửi.</p></details><button>Lưu sản phẩm</button>'.($req?'<button name="send_offer" value="1">Gửi báo giá BG-'.$req.'</button>':'').'</form></article><div id="product-list"><a class="btn" href="/admin/?p=products#product-editor">+ Thêm mới</a>';
    $q=queryText('q');$status=queryText('status');
    echo '<form class="search"><input type="hidden" name="p" value="products"><input type="search" name="q" value="'.h($q).'" aria-label="Tên cần tìm" placeholder="Tên sản phẩm"><select name="status" aria-label="Trạng thái">';
    foreach([''=>'Tất cả','1'=>'Đang bán','0'=>'Nháp'] as $k=>$t)echo '<option value="'.$k.'" '.((string)$k===$status?'selected':'').'>'.$t.'</option>';
    echo '</select><button>Tìm</button></form>';
    $condition=in_array($status,['0','1'],true)?' AND active='.(int)$status:'';
    $matches=sql('SELECT * FROM mz_products WHERE '.textMatch('title').$condition.' ORDER BY id DESC',[searchTerm($q)])->fetchAll();
    echo '<p>'.count($matches).' sản phẩm</p>';
    foreach($matches as $row){
        $internal=internalDisplayItem($row);
        $src=requestPhoto([],$row);
        echo '<article class="admin-product"><a href="/admin/?p=products&amp;id='.$row['id'].'">';
        photoThumb($src,'Sản phẩm #'.$row['id'],alternatePhoto($src,$row['photo']));
        echo '<span><strong>'.h($internal?$row['title']:productLabel($row)).'</strong><br>'.money(price($row,$settings)).' · '.($internal?'<em class="internal-tag">Nội bộ · TEST</em>':($row['active']?'Đang bán':'Nháp')).'</span> →</a>';
        if(!$src&&!$internal)echo '<p>'.imageWarning((metaRow('cover:'.$row['id'])['src']??'')?:$row['photo']).'</p>';
        echo '</article>';
    }
    echo '</div></div>';
}elseif($tab==='links'||$tab==='quotes'){
    echo '<h1>'.($admin?'Link khách gửi':($tab==='quotes'?'Báo giá':'Đặt theo link')).'</h1>';
    if(!$admin){
        if($tab==='quotes'){
            echo '<section class="quote-cover"><div><strong>Mua hộ · 1688</strong><p>'.h($public['quote']).'</p></div>';
            foreach($public['slides'] as $slide){
                if(!$slide['enabled']||internalDisplayItem(['title'=>$slide['headline']]))continue;
                bannerFrame(bannerSource($slide['photo'],true),'artwork');
                break;
            }
            echo '</section><div class="quote-costs">
                <span>1 CNY = '.money($settings['rate']).'</span>
                <span>Phí '.$settings['fee'].'%</span>
                <span>Cọc '.$settings['deposit'].'%</span>
                <span>Ship '.money($settings['china']+$settings['local_fee']).' / đơn</span></div>';
            quoteSearch();
        }
        else echo '<a class="link-action" href="/?p=quotes">Tìm báo giá theo từ khóa hoặc link →</a>';
        echo '<section class="quote request-form" id="request-entry"><div><h2>Gửi yêu cầu mới</h2><p class="service-note">Shop kiểm tra và nhập giá thủ công. Thông tin liên hệ chỉ lưu tại shop.</p>'.($tab==='quotes'?'':'<span>'.h($public['quote']).'</span>').'</div>';
        form('link');
        $pendingUrl=$tab==='quotes'?queryText('keyword'):'';
        if(sourceCandidate($pendingUrl)){
            $ref=bin2hex(random_bytes(16));
            $_SESSION['sources'][$ref]=$pendingUrl;
            $_SESSION['sources']=array_slice($_SESSION['sources'],-10,null,true);
            hidden('source_ref',$ref);
            echo '<p>Đã giữ link vừa tìm. Bạn có thể gửi ngay hoặc thay link khác.</p>';
        }
        $keyword=!bgNumber($pendingUrl)&&$pendingUrl!==''&&!isset($ref)&&!preg_match('~://|www\.|\.[a-z]{2,}/~i',$pendingUrl);
        if($keyword)field('query','Từ khóa báo giá',$pendingUrl,'text',false);
        field('url','Link sản phẩm','','url',!isset($ref)&&!$keyword);
        field('qty','Số lượng',submitted('qty','1'),'number');
        foreach(['model'=>'Mẫu','phone'=>'SĐT','zalo'=>'Liên hệ tại shop','note'=>'Ghi chú'] as $k=>$label)field($k,$label,submitted($k),'text',false);
        echo '<button>Gửi link</button></form></section>';
    }
    $pending=$admin&&queryText('pending')==='1';$term=queryText('q');
    if(!$admin&&$tab==='quotes'&&bgNumber(queryText('keyword')))$term=queryText('keyword');
    $asc=queryText('sort')==='asc';
    if(!$admin){
        echo '<form class="search">';hidden('p','links');field('q','Tra mã BG của bạn',$term);
        echo '<button>Tra mã BG</button></form>';
    }
    if($admin){
        echo '<a href="/admin/?p=links">Tất cả</a> · <a href="/admin/?p=links&amp;pending=1">Chờ báo giá</a><form class="search">';
        hidden('p','links');hidden('pending',(int)$pending);
        echo '<input name="q" aria-label="Tìm yêu cầu" value="'.h($term).'" placeholder="Mã, khách, mẫu, phụ trách"></select><select name="sort" aria-label="Thứ tự"><option>Mới nhất</option><option value="asc" '.($asc?'selected':'').'>Cũ nhất</option></select><button>Lọc</button></form>';
    }
    $page=max(1,min(100000,(int)queryText('page')));
    $searching=!$admin&&$tab==='quotes'&&!bgNumber($term)&&trim(queryText('keyword'))!=='';
    if($searching)echo '<a class="link-action" href="/?p=links">Mở lịch sử yêu cầu riêng →</a>';
    $links=$searching?[]:array_slice(linkRows($admin,$owner,$pending,$term,$asc),($page-1)*20,21);
    $more=count($links)>20;
    if($more)array_pop($links);
    if(!$admin)$links=array_filter($links,fn($r)=>!$r['product']||!internalDisplayItem($r['product']));
    if(!$searching&&!$links){
        if(!$admin&&$tab==='quotes'&&$term===''&&$page===1)quoteExamples();
        elseif(!$admin&&bgNumber($term))echo '<p class="empty">Không tìm thấy báo giá của bạn. <a href="/?p=links">Xem yêu cầu đã gửi</a></p>';
        else echo '<p class="empty">Chưa có link nào.</p>';
    }
    if(!$admin&&!$searching&&($links||$tab!=='quotes'))echo '<div class="heading quotes"><h2>Báo giá của bạn</h2>'.($links?'<a class="link-action" href="/?p=links&amp;page='.$page.'">Kiểm tra báo giá</a>':'').'</div>';
    foreach($links as $r){
        echo '<article class="request" id="quote-'.(int)$r['latest'].'" aria-live="polite">';
        if($admin)echo '<a rel="noreferrer" target="_blank" href="'.h($r['url']).'">'.h($r['url']).'</a> ';
        $p=$r['product'];$request=$r['latest'];
        if(!empty($r['meta']['rejected_at'])){
            echo '<span class="pill">Đã từ chối</span>';
            foreach($r['rows'] as [$row,$meta])requestInfo($row,$meta,$admin);
            if(!$admin)echo '<a href="/?p=quotes">Gửi yêu cầu mới</a>';
            echo '</article>';
            continue;
        }
        echo $r['quoted']?'<span class="pill quoted">Đã báo giá</span>':'<span class="pill waiting">Chờ báo giá</span>';
        if($admin)echo '<span>'.count($r['rows']).' khách</span>';
        foreach($r['rows'] as [$row,$meta]){
            requestInfo($row,$meta,$admin);
            if($r['quoted'])bgSummary($meta,$p);
            if($admin)bgControls($row['id']);
            if($admin){
                $src=quoteImage($meta,$r['quoted']?$p:null,$row['url']);
                if($src)photoThumb($src,'Ảnh BG-'.$row['id'],alternatePhoto($src,$p['photo']??''));
                else echo '<small>Thiếu ảnh BG-'.(int)$row['id'].' · Tải ảnh đúng mẫu hoặc kiểm tra URL ảnh.</small>';
            }
            if($admin)echo '<a class="btn photo-link" href="/admin/?p=photo&amp;request='.$row['id'].'">'.(empty($meta['request_photo'])?'Bổ sung ảnh':'Đổi ảnh').' BG-'.$row['id'].'</a>';
        }
        if($admin){
            if($p){
                $info=productFacts($p);
                quoteFacts($p,$r['meta'],false);
                $missing=[];
                foreach(['shop'=>'shop','moq'=>'MOQ','freight'=>'ship nội địa','origin'=>'nơi gửi'] as $k=>$label)
                    if(($info[$k]??'')==='')$missing[]=$label;
                if($missing)echo '<a class="link-action" href="/admin/?p=products&amp;id='.(int)$p['id'].'">Bổ sung '.h(implode(', ',$missing)).' →</a>';
            }
            echo '<a class="btn" href="/admin/?p=products&amp;request='.$request.'&amp;'.($p?'id='.$p['id']:'url='.rawurlencode(sourceCandidate($r['url'])?$r['url']:'')).'">'.(!$p?'Nhập tay':($r['quoted']?'Xem báo giá':'Tiếp tục nháp')).'</a>';
        }elseif($r['quoted']){
            $p['original_photo']=$p['photo'];
            $p['photo']=quoteImage($r['meta'],$p,$r['url']);
            listing($p,$request);
            echo '<a class="btn" href="/?p=detail&amp;id='.$p['id'].'&amp;bg='.$request.'">Xem sản phẩm →</a>';
            quoteFacts($p,$r['meta'],false);echo '<p>Hạn: '.(isset($r['meta']['expires'])?h(vietnamTime(gmdate('Y-m-d H:i:s',$r['meta']['expires']))):'Theo giá đang bán').'</p>';
            buyForm($p,true,$request);
        }
        if(!$admin&&!$r['quoted']){
            echo '<p class="step-hint"><strong>Đã nhận BG-'.(int)$request.'</strong> Shop đang kiểm tra mẫu và giá. Dùng mã này để tra lại trong mục Dán link.</p>';
            $img=quoteImage($r['meta'],null,$r['url']);
            if($img)echo '<img class="quote-photo" alt="Ảnh BG-'.$request.'" src="'.imageAttr(productImage($img)).'">';
            else echo '<p class="no-quote-image">Shop chưa có ảnh cho yêu cầu này.</p>';
        }
        echo '</article>';
    }
    $base=($admin?'/admin/':'/').'?p=links'.($pending?'&amp;pending=1':'').'&amp;q='.rawurlencode($term).'&amp;sort='.($asc?'asc':'desc').'&amp;page=';
    if(!$searching&&$page>1)echo '<a class="btn" href="'.$base.($page-1).'">Trang trước</a> ';
    if($more)echo '<a class="btn" href="'.$base.($page+1).'">Trang sau</a>';
}elseif($tab==='chat'){
    echo '<h1>Chat hỗ trợ</h1>';
    if(!$admin){form('message');field('body','Tin nhắn','');echo '<button>Gửi</button></form>';}
    echo '<a href="?p=chat">Làm mới</a>';
    foreach(sql('SELECT * FROM mz_messages '.($admin?'':'WHERE owner=?').' ORDER BY id DESC LIMIT 100',$admin?[]:[$owner]) as $m){
        if(!$admin&&str_starts_with($m['body'],'Zalo mô phỏng · '))$m['body']='Đã lưu yêu cầu liên hệ tại shop.';
        echo '<article><small>'.($m['staff']?'Shop':'Khách').' · '.h(vietnamTime($m['created'])).'</small><p>'.h(shopText($m['body'],'Nội dung cần dịch')).'</p>';
        if($m['staff']&&preg_match('/^(MZ[A-F0-9]{16}) · /D',$m['body'],$match)){
            $ref=$match[1];
            echo '<a class="link-action" href="?p=orders&amp;code='.$ref.'">Xem đơn →</a>';
        }
        if($admin&&!$m['staff']){form('message');hidden('owner',$m['owner']);field('body','Trả lời');echo '<button>Gửi</button></form>';}
        echo '</article>';
    }
}elseif($admin||$tab==='orders'){
    $q=queryText('q');
    $stageFilter=queryText('stage');
    // Keep legacy stage numbers. Closed orders retain the stage at which they stopped.
    $joinKey=usingSqlite()?"'order:' || o.code":"CONCAT('order:',o.code)";
    $orderFrom=" FROM mz_orders o LEFT JOIN mz_meta om ON om.k=($joinKey)";
    $stateSql="CASE WHEN json_extract(om.body,'$.closed') IS NOT NULL THEN -1 ELSE o.stage END";
    $filters=$stages+[-1=>'Đã hủy / từ chối'];
    $pending=waitingCondition();
    if($admin){
        $counts=sql("SELECT $stateSql AS state_code,COUNT(*) AS n $orderFrom GROUP BY state_code")->fetchAll(PDO::FETCH_KEY_PAIR);
        $amount=(int)sql("SELECT SUM(o.total) $orderFrom WHERE ($stateSql)<>-1")->fetchColumn();
        $waiting=count($pendingRows);
        echo '<div class="heading"><h1>Quản lý đơn hàng</h1><a class="btn" href="/admin/?p=products&amp;manage=stock">Kho hàng</a>'.($rootAdmin?'<a class="btn" href="/admin/?p=products">+ Thêm sản phẩm</a>':'').'</div>';
        echo '<div class="metrics">';
        foreach([
            ['/admin/','Giá trị đơn chưa hủy',moneyText($amount??0),'Tất cả '.array_sum($counts).' đơn'],
            ['/admin/?stage=0','Chờ xác nhận',$counts[0]??0,'Xử lý đơn'],
            ['/admin/?p=links&pending=1','Link chờ báo giá',$waiting,'Kiểm tra nguồn'],
            ['/admin/?stage=3','Hàng về kho',$counts[3]??0,'Chuẩn bị giao']
        ] as [$href,$caption,$num,$hint]){
            if(!$rootAdmin&&str_contains($href,'p=links'))continue;
            echo '<a href="'.h($href).'">'.h($caption).'<strong>'.h($num).'</strong><span>'.h($hint).' →</span></a>';
        }
        echo '</div>';
    }elseif(queryText('code'))echo '<a class="link-action" href="/?p=orders">← Tất cả đơn hàng</a><h1>Chi tiết đơn hàng</h1>';
    else echo '<h1>Đơn hàng</h1>';
    $url=$admin?'/admin/':'/?p=orders';
    $filter=[];$args=[];
    if(!$admin){$filter[]='owner=?';$args[]=$owner;}
    if($code=queryText('code')){$filter[]='code=?';$args[]=$code;}
    if(isset($filters[$stageFilter])){$filter[]="($stateSql)=CAST(? AS SIGNED)";$args[]=$stageFilter;}
    else $stageFilter='';
    if(!$admin&&$code)echo '<section class="desk single-order">';
    else{
    echo '<section class="desk"><nav class="tabs">';
    foreach([''=>'Tất cả']+$filters as $i=>$label){
        $params=array_filter(['q'=>$q,'stage'=>(string)$i],fn($x)=>$x!=='');
        $href=$url.($admin?'?':'&').http_build_query($params);
        echo '<a '.((string)$i===$stageFilter?'aria-current="page"':'').' href="'.h($href).'">'.h($label).($admin?' <b>'.($i===''?array_sum($counts):($counts[$i]??0)).'</b>':'').'</a>';
    }
    echo '</nav><form class="search" method="get">';
    if(!$admin)hidden('p','orders');
    if($stageFilter!=='')hidden('stage',$stageFilter);
    echo '<input type="search" aria-label="Tìm đơn" name="q" placeholder="Mã đơn, tên, SĐT" value="'.h($q).'"><button>Tìm đơn</button></form>';
    }
    if($q!==''){
        $filter[]='(instr(lower(code),lower(?))>0 OR '.textMatch('buyer').' OR instr(phone,?)>0)';
        array_push($args,$q,searchTerm($q),$q);
    }
    $page=max(1,min(100000,(int)queryText('page')));
    $rows=sql('SELECT o.* '.$orderFrom.' '.($filter?'WHERE '.implode(' AND ',$filter):'').' ORDER BY id DESC LIMIT 21 OFFSET '.(($page-1)*20),$args)->fetchAll();
    $more=count($rows)>20;
    if($more)array_pop($rows);
    if(!$rows)echo '<p class="empty">Chưa có đơn hàng. <a href="'.$url.'">Xóa bộ lọc</a></p>';
    foreach($rows as $o){
        if(!$admin&&!hash_equals($owner,$o['owner']))continue;
        $m=metaRow('order:'.$o['code']);
        $id='order-'.$o['id'];
        echo '<article class="order" id="'.$id.'"><div class="heading"><h2><a href="?p=orders&amp;code='.h($o['code']).'">'.h($o['code']).'</a> <span class="pill">'.h($m['closed']??$stages[$o['stage']]).'</span></h2><small>'.h(vietnamTime($o['created'])).'</small></div>';
        echo '<div class="items"><div><b>'.h($o['buyer']).'</b> · '.h($admin?$o['phone']:maskPhone($o['phone'])).'<br>'.h($admin?$o['address']:'Địa chỉ đã ẩn').'</div><div>';
        foreach(json_decode($o['items'],true) as $key=>[$title,$qty,$amount]){
            echo '<div class="order-line">';
            if(!$admin&&internalDisplayItem(['title'=>$title])){
                echo 'Mặt hàng đã ngừng hiển thị × '.$qty.' · '.money($amount).'</div>';
                continue;
            }
            photoThumb(orderLinePhoto($o,$m,$key,$title),'Ảnh món hàng');
            echo '<span>'.h(shopText($title,'Sản phẩm')).h(linePreferences($m['preferences'][$key]??[])).' × '.$qty.'</span>'.money($amount).'</div>';
        }
        echo '</div><div><b>Tổng '.money($o['total']).'</b></div></div>';
        if(!$code)echo '<a class="link-action" href="?p=orders&amp;code='.h($o['code']).'">Xem chi tiết đơn →</a>';
        if(isset($m['payment_method'])&&empty($m['closed'])&&$o['stage']<6)echo '<span class="payment-label">'.h(['full'=>'Trả đủ 100%','later'=>'Trả sau','deposit'=>'Đặt cọc '.$m['bill']['deposit'].'%'][$m['payment_method']]).'</span>';
        if(!empty($m['closed'])){
            $hint=$admin?(($m['stock_settled']??'')==='returned'?'Đã hoàn kho theo phiếu xuất.':'Không tự cộng tồn. Kiểm tra chứng từ nếu là đơn cũ.'):'Đơn đã dừng. Liên hệ shop nếu bạn cần hỗ trợ.';
        }elseif((int)$o['stage']===6){
            $hint='Đơn đã hoàn thành.';
        }elseif((int)$o['stage']===5){
            $hint=$admin?'Kiểm tra giao nhận trước khi hoàn thành. Không thể hủy đơn đã giao.':'Đã giao hàng. Liên hệ shop nếu cần hỗ trợ.';
        }elseif($admin){
            $hint=isset($m['bill'])&&empty($m['shipping_confirmed'])?'Kiểm tra phí hai chặng trong Xử lý đơn rồi chọn Xác nhận phí vận chuyển.':(isset($stages[$o['stage']+1])?'Kiểm tra đơn trước khi chuyển sang “'.$stages[$o['stage']+1].'”.':'Đã đến bước cuối. Xem nhật ký trong Xử lý đơn.');
        }else{
            $hint=['Kiểm tra mẫu, số lượng và tổng tiền. Báo shop nếu cần sửa.','Theo dõi xác nhận đặt hàng của shop.','Shop đã đặt hàng. Theo dõi khi kiện về kho.','Kiểm tra địa chỉ nhận hàng với shop trước khi giao.','Chuẩn bị nhận hàng và kiểm tra kiện khi giao.','Kiểm tra sản phẩm và liên hệ shop nếu có vấn đề.'][$o['stage']];
        }
        echo '<p class="step-hint"><strong>'.(!empty($m['closed'])?'Đã dừng':'Bước '.($o['stage']+1).'/'.count($stages)).'</strong> '.h($hint).'</p>';
        orderTools($o,$m);
        echo '<ol class="progress">';
        foreach($stages as $i=>$stage)echo '<li '.($i==(int)$o['stage']&&empty($m['closed'])?'aria-current="step" ':'').'class="'.($i<=$o['stage']?'done':'').'">'.h($stage).'</li>';
        echo '</ol>';
        if($admin&&$canOperate&&empty($m['closed'])&&$o['stage']<6){form('advance');hidden('revision',orderRevision($o,$m));hidden('id',$o['id']);hidden('stage',$o['stage']);echo '<button>'.$stages[$o['stage']+1].'</button></form>';}
        echo '</article>';
    }
    foreach([-1=>'← Trang trước',1=>'Trang sau →'] as $step=>$label){
        if($step===1?!$more:$page===1)continue;
        $params=http_build_query(['page'=>$page+$step,'stage'=>$stageFilter,'q'=>$q]);
        echo '<a class="btn" href="'.h($url.($admin?'?':'&').$params).'">'.$label.'</a> ';
    }
    echo '</section>';
}elseif($tab==='detail'){
    $p=sql('SELECT * FROM mz_products WHERE id=?',[(int)($_GET['id']??0)])->fetch();
    if(!available($p)||internalDisplayItem($p)){echo '<article class="empty"><h1>Sản phẩm không còn bán.</h1><a class="btn" href="/?p=shop#shop">Xem sản phẩm khác</a></article>';return;}
    $quoteMeta=[];
    if($bg=(int)queryText('bg')){
        $state=photoRequest($bg);
        if($state&&hash_equals($owner,$state[0]['owner'])&&(int)($state[2]['id']??0)===(int)$p['id']){
            $quoteMeta=$state[1];
        }else{
            $bg=0;
        }
    }
    $p['photo']=detailPhoto($p,$quoteMeta);
    echo '<div class="split detail'.(!$p['photo']?' no-photo':'').'">';
    echo '<div class="product-gallery">';
    if($p['photo'])echo '<button type="button" class="zoom-photo"><img src="'.imageAttr(productImage($p['photo'])).'" alt="'.h(productLabel($p)).'">Phóng to ảnh</button>';
    detailGallery($p['id'],$p['photo']);
    echo '</div>';
    echo '<div class="purchase"><a class="back-catalog" href="/?p=shop#shop">← Sản phẩm</a><h1>'.h(productLabel($p)).'</h1>';
    echo '<div class="price-panel"><h2>'.money(price($p,$settings)).'</h2>';
    if($bg)quoteUnitNote($p);
    else{
        promotionNote($p);
        priceNote($p);
    }
    echo '</div>';
    if($bg)bgSummary($quoteMeta,$p);
    if($quoteMeta)echo '<a class="link-action" href="/?p=links&amp;q=BG-'.$bg.'">BG-'.$bg.'</a>';
    if(!$bg){
        $category=catalogInfo($p)['department'];
        echo '<a class="category-back" href="/?dept='.$category.'#shop">'.h($departments[$category][0]).' →</a>';
        $description=productFacts($p)['description']??'';
        if($description!==''&&!preg_match('/chờ shop|mô phỏng|nội bộ|\p{sc=Han}|https?:/iu',$description))
            echo '<section class="item-description"><h2>Mô tả sản phẩm</h2><p>'.h($description).'</p></section>';
    }
    buyForm($p,true,$quoteMeta?$bg:0);
    if(empty($quoteMeta['bg_fees']))echo '<section class="buy-info"><h3>Giao hàng &amp; hỗ trợ</h3><p>Ship hai chặng · '.money($settings['china']+$settings['local_fee']).' / đơn</p>';
    else echo '<section class="buy-info">';
    if($quoteMeta)freightNote(productFacts($p),$quoteMeta);
    echo '<a href="/?p=chat">Hỏi shop về giao hàng và hoàn cọc →</a></section></div></div>';
}elseif($tab==='cart'){
    echo '<div class="heading cart-heading"><h1>Giỏ hàng</h1><a href="/?p=shop#shop">Tiếp tục mua →</a></div>';
    [$items,$total,$deposit,$quote,$photos,$bill,,$minimums,$alternates,$options,$cartProducts]=basket();
    $belowMinimum=false;
    if(!$items){
        echo '<article><h2>Giỏ hàng đang trống.</h2><a class="btn" href="/?p=shop#shop">Xem sản phẩm</a> <a class="link-action" href="/?p=links">Dán link</a></article>';
        return;
    }
    // Never present a payable total with an undisclosed line in an older cart.
    foreach($items as $key=>[$label]){
        if(!internalDisplayItem(['title'=>$label]))continue;
        echo '<article class="empty"><h2>Giỏ hàng cần cập nhật</h2><p>Một món không còn hiển thị. Bỏ món này để xem lại tổng tiền.</p>';
        form('remove');hidden('key',$key);echo '<button>Bỏ món</button></form></article>';
        return;
    }
    echo '<div class="checkout"><div>';
    foreach($items as $key=>[$label,$qty,$amount]){
        echo '<article class="cart-item"><div class="cart-info"><div class="thumb">';
        if($photos[$key])echo '<img'.imageFallback($alternates[$key]).' src="'.imageAttr($photos[$key]).'" alt="">';
        else productPlaceholder();
        echo '</div><div><strong>'.h($label).h(linePreferences($_SESSION['cart'][$key][5]??[])).'</strong><div>'.($qty>1?money(intdiv($amount,$qty)).' ':'').'× '.$qty.' · '.money($amount).'</div></div></div><div class="cart-edit">';
        $min=$minimums[$key];
        $cartLine=$_SESSION['cart'][$key];
        $max=min(999,availableUnits($cartLine[0],$cartLine[1],$key)??999);
        if($qty>$max){
            $belowMinimum=true;
            echo '<p role="alert">Không đủ tồn kho. Còn '.$max.' cho dòng này. Cập nhật giỏ hoặc bỏ món.</p>';
        }elseif(stockFor($cartLine[0]))echo '<small>Có thể chọn tối đa '.$max.' cho dòng này.</small>';
        if($amount>0){
            $cartProduct=$cartProducts[$key]??null;
            if($cartProduct)promotionNote($cartProduct);
        }
        if(!empty($_SESSION['cart'][$key][3]))echo '<small>BG-'.(int)$_SESSION['cart'][$key][3].'</small>';
        if($min>1)echo '<small>MOQ tối thiểu '.$min.' mỗi phân loại</small>';
        if($qty<$min){
            $belowMinimum=true;
            echo '<p role="alert">Tăng số lượng lên ít nhất '.$min.' trước khi chốt.</p>';
        }
        $line=$_SESSION['cart'][$key];
        if(!empty($line[0])&&$amount>0){
            $detail='/?p=detail&amp;id='.(int)$line[0].(!empty($line[3])?'&amp;bg='.(int)$line[3]:'');
            echo '<a class="link-action cart-detail" href="'.$detail.'">Xem lại sản phẩm →</a>';
        }
        form('quantity');hidden('key',$key);
        hidden('line_version',hash('sha256',serialize($line)));
        if(count($options[$key])>1){
            echo '<label>Phân loại<select name="variant">';
            foreach($options[$key] as $i=>$v)echo '<option data-cap="'.min(999,availableUnits($line[0],$v,$key)??999).'" value="'.h(skuValue($v)).'"'.($v===$line[1]?' selected':'').'>'.h(shopText($v,'Phân loại '.($i+1))).'</option>';
            echo '</select></label>';
        }
        echo '<label>Số lượng<input type="number" min="'.$min.'" max="'.$max.'" required name="quantity" value="'.(int)$qty.'"></label><button>Cập nhật giỏ</button></form>';
        form('remove');hidden('key',$key);echo '<button class="danger">Bỏ món</button></form></div></article>';
    }
    echo '<section class="receipt"><h2>Tổng '.money($total).'</h2>';billView($bill,$total);
    echo '</section></div><article id="delivery"><h2>Thông tin nhận hàng</h2>';
    $book=$user?metaRow('book:'.$owner):[];
    foreach($book as $slot=>$entry)echo '<a class="link-action" href="?p=cart&amp;slot='.(int)$slot.'">'.h($entry[0].' '.maskPhone($entry[1])).'</a>';
    $profile=$book[(int)queryText('slot')]??$_SESSION['profile']??[];
    form('checkout');hidden('quote',$quote);
    $fields=['name'=>['Họ tên','name',120],'phone'=>['Điện thoại','tel',24],'address'=>['Địa chỉ','street-address',500]];
    foreach(array_keys($fields) as $i=>$key){
        [$label,$autocomplete,$limit]=$fields[$key];
        $value=submitted($key,$profile[$i]??'');
        $issue=$deliveryErrors[$key]??'';
        echo '<label>'.$label.'<input required name="'.$key.'" autocomplete="'.$autocomplete.'" maxlength="'.$limit.'" type="'.($key==='phone'?'tel':'text').'" value="'.h($value).'"';
        if($issue)echo ' aria-invalid="true" aria-describedby="error-'.$key.'"';
        echo '></label>';
        if($issue)echo '<small class="field-error" id="error-'.$key.'">'.h($issue).'</small>';
        elseif($key==='phone')echo '<small>10 chữ số, bắt đầu bằng 0.</small>';
    }
    if(!empty($bill['flash_fen']))echo '<p class="promotion"><strong>Flash Sale</strong> Đã áp dụng cho '.count($bill['flash_fen']).' dòng sản phẩm.</p>';
    echo '<p class="checkout-total">Tổng đơn <strong>'.money($total).'</strong></p>';
    checkoutPlans($total,$deposit,$bill,$belowMinimum);
}else{
    $slots=array_values(array_filter($public['slides'],fn($row)=>$row['enabled']&&!internalDisplayItem(['title'=>$row['headline']])));
    $cover=array_shift($slots);
    $q=queryText('q');$sort=queryText('sort');
    $order=['asc'=>'fen ASC,','desc'=>'fen DESC,'][$sort]??'';
    $rows=sql('SELECT * FROM mz_products WHERE active=1 AND '.textMatch('title').' ORDER BY '.$order.'id DESC',[searchTerm($q)])->fetchAll();
    $rows=array_filter($rows,fn($item)=>!internalDisplayItem($item));
    $groups=[''=>'Tất cả','shop'=>'Tại shop','1688'=>'1688','taobao'=>'Taobao','tmall'=>'Tmall'];
    $group=queryText('group');
    if(!isset($groups[$group]))$group='';
    $browse=$q===''&&$group===''&&$sort===''&&$dept==='';
    if($order!=='')usort($rows,fn($a,$b)=>($sort==='asc'?1:-1)*(sellingFen($a)<=>sellingFen($b)));
    if($dept!=='')$rows=array_filter($rows,fn($item)=>catalogInfo($item)['department']===$dept);
    if($browse){
        echo '<section class="discover" data-revision="'.liveVersion().'">';
        $photos=[];
        foreach($rows as $item){
            $item['photo']=detailPhoto($item);
            if($item['photo'])$photos[]=$item;
            if(count($photos)===5)break;
        }
        if($cover){
            $heroSrc=bannerSource($cover['photo'],true);
            bannerFrame($heroSrc,$cover['photo']?'artwork':'');
            $seen=$heroSrc?[bannerKey($heroSrc)=>true]:[];
            foreach($slots as $i=>$slot){
                $src=bannerSource($slot['photo'],false);
                if(!$src||isset($seen[bannerKey($src)])){unset($slots[$i]);continue;}
                $seen[bannerKey($src)]=true;
                $slots[$i]['photo']=$src;
            }
        }elseif($photos){
            echo '<div class="showcase">';
            foreach($photos as $item)echo '<a href="/?p=detail&amp;id='.$item['id'].'"><img src="'.imageAttr(productImage($item['photo'])).'" alt="'.h($item['title']).'"></a>';
            echo '</div>';
        }
        echo '<div class="intro"><span class="shop-kicker">MOOZ · MUA HỘ THEO YÊU CẦU</span><h1>'.($cover&&$cover['headline']!=='MooZ'?h($cover['headline']):'Tìm món bạn thích').'</h1>';
        if($cover&&$cover['description'])echo '<p>'.h($cover['description']).'</p>';
        echo '<div class="hero-actions">';
        if($cover&&$cover['cta'])echo '<a class="btn" href="'.h(catalogTarget($cover['target'])).'">'.h($cover['cta']).'</a>';
        elseif($rows)echo '<a class="btn" href="#shop">Xem sản phẩm ↓</a>';
        echo '<a class="hero-link" href="#by-link">'.viewIcon('link').'Đặt theo link</a></div>';
        echo '</div></section>';
        $sections=$deals=[];
        foreach($rows as $item){
            $info=catalogInfo($item);
            if(count($deals)<4&&$info['flash'])$deals[]=$item;
            $sections[$info['department']][]=$item;
        }
        echo '<section class="home-sale"><h2><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M14 1 3 14h7l-1 9 12-14h-8z"/></svg>Flash Sale</h2>';
        if(!$deals)echo '<span>Chưa có chương trình đang diễn ra.</span>';
        foreach($deals as $deal)echo '<a href="/?p=detail&amp;id='.(int)$deal['id'].'"><span>'.h(productLabel($deal)).'</span><b>'.money(price($deal,$settings)).'</b></a>';
        echo '</section>';
        echo '<nav id="departments" aria-label="Danh mục ngành hàng"><a href="/?p=shop#shop">'.viewIcon('menu').'Tất cả</a>';
        foreach($departments as $id=>[$label,, $path]){
            if(!isset($sections[$id]))continue;
            echo '<a href="#dept-'.$id.'"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6"><path d="'.$path.'"/></svg>'.h($label).'</a>';
        }
        echo '</nav>';
    }
    if($browse&&$slots){
        echo '<div class="split banner-strip">';
        foreach($slots as $slot){
            echo '<a class="card" href="'.h(catalogTarget($slot['target'])).'"><img class="secondary-cover" src="'.imageAttr($slot['photo']).'" alt=""><h2>'.h($slot['headline']).'</h2><p>'.h($slot['description']).'</p><b>'.h($slot['cta']).'</b></a>';
        }
        echo '</div>';
    }
    echo '<div class="heading" id="shop"><h2>'.($q!==''?'Kết quả tìm kiếm':($dept!==''?h($departments[$dept][0]):($group!==''?h($groups[$group]):($browse?'Sản phẩm theo ngành hàng':'Sản phẩm')))).'</h2><form class="sort" action="/#shop">';
    hidden('q',$q);hidden('group',$group);
    echo '<select aria-label="Ngành hàng" name="dept"><option value="">Mọi ngành hàng</option>';
    foreach($departments as $id=>[$label])echo '<option value="'.$id.'" '.($dept===$id?'selected':'').'>'.h($label).'</option>';
    echo '</select><select name="sort" aria-label="Sắp xếp">';
    foreach([''=>'Mới nhất','asc'=>'Giá tăng dần','desc'=>'Giá giảm dần'] as $key=>$name)echo '<option value="'.$key.'" '.($sort===$key?'selected':'').'>'.$name.'</option>';
    echo '</select><button>Áp dụng</button></form></div>';
    echo '<nav class="tabs sources" aria-label="Lọc sản phẩm">';
    foreach($groups as $key=>$label){
        $link='/?'.http_build_query(['q'=>$q,'sort'=>$sort,'group'=>$key,'dept'=>$dept]).'#shop';
        $glyph=[''=>'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
            'shop'=>'M4 9v12h16V9 M2 9l3-6h14l3 6 M2 9q3 5 7 0 3 5 6 0 4 5 7 0 M9 21v-6h6v6',
            '1688'=>'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M8 5l9 4',
            'taobao'=>'M4 7h16l1 14H3L4 7Z M8 10V6a4 4 0 018 0v4',
            'tmall'=>'M3 6l5 3 4-6 4 6 5-3-2 12H5z M6 21h12'];
        echo '<a href="'.h($link).'" '.((string)$key===$group?'aria-current="page"':'').'><span aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'.$glyph[$key].'"/></svg></span>'.$label.'</a>';
    }
    echo '</nav><div class="grid catalog">';
    if($group!=='')$rows=array_filter($rows,function($p)use($group){
        if($group==='shop')return !$p['source'];
        $host=strtolower((string)parse_url($p['source'],PHP_URL_HOST));
        return str_ends_with('.'.$host,'.'.$group.'.com');
    });
    if($browse){
        foreach($departments as $id=>[$label]){
            if(!isset($sections[$id]))continue;
            echo '<h2 class="dept-title" id="dept-'.$id.'">'.h($label).' <small>'.count($sections[$id]).'</small><a href="/?dept='.$id.'#shop">Xem tất cả →</a></h2>';
            foreach($sections[$id] as $p)listing($p,0,true);
        }
    }else foreach($rows as $p)listing($p,0,true);
    if(!$rows&&!$browse)echo '<p class="catalog-empty">Không tìm thấy sản phẩm phù hợp.  <a href="/?p=shop#shop">Xem tất cả</a></p>';
    elseif(!$rows)echo '<p>Shop đang cập nhật sản phẩm. Bạn có thể gửi link để nhận báo giá.</p>';
    echo '</div>';
    echo '<nav class="perks" aria-label="Dịch vụ"><a href="/?p=orders">Theo dõi đơn</a><a href="/?p=chat">Hỗ trợ kiểm hàng</a><a href="/?p=links">Đặt theo link</a></nav>';
    echo '<section id="by-link" class="quote"><div><h2>Đặt theo link</h2><span>Shop kiểm tra và nhập giá thủ công sau khi nhận link.</span></div>';
    form('link');
    echo '<input type="url" name="url" aria-label="Link sản phẩm" placeholder="Dán link sản phẩm…" required><button>Gửi link →</button></form></section>
        <div class="grid facts">
        <article><small>Tỷ giá áp dụng</small><b>1 CNY = '.money($settings['rate']).'</b></article>
        <article><small>Phí dịch vụ</small><b>'.$settings['fee'].'% giá sản phẩm</b></article>
        <article><small>Đặt cọc</small><b>'.$settings['deposit'].'% tổng đơn</b>'.($settings['minimum']?'<small>Mua hộ tối thiểu '.money($settings['minimum']).'</small>':'').'</article></div>
';

    echo '<section class="steps"><span>01 · Gửi link và chọn mẫu</span><span>02 · Kiểm tra giá và chốt đơn</span><span>03 · Theo dõi và kiểm hàng</span></section>';
}
