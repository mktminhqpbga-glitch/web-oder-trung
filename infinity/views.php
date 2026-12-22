<?php
if(!isset($db))exit;
if($admin&&$manager){
    echo '<nav><a href="/admin/">Đơn hàng</a><a href="/admin/?p=products">Sản phẩm</a><a href="/admin/?p=links">Link khách</a><a href="/admin/?p=banners">Banner</a><a href="/admin/?p=settings">Cấu hình</a><a href="/admin/?p=chat">Chat</a><a href="/admin/updates/">Cập nhật</a></nav>';
}elseif(!$admin){
    echo '<nav><a href="/#shop">Sản phẩm</a><a href="/?p=links">Dán link</a><a href="/?p=cart">Giỏ hàng ('.array_sum(array_column($_SESSION['cart']??[],2)).')</a><a href="/?p=orders">Đơn hàng</a><a href="/?p=chat">Hỗ trợ</a>';
    if(!$user)echo '<a href="/?p=login">Tài khoản</a>';
    echo '</nav>';
}
if($user){form('logout');echo '<button>Đăng xuất</button></form>';}
echo '</header><main>';notice($error);
if(($admin&&!$manager)||(!$admin&&$tab==='login')){
    if($user){echo '<p>Phiên này không có quyền truy cập. Hãy đăng xuất trước.</p>';return;}
    echo '<section class="small"><h1>'.($admin?'Quản trị MooZ':'Tài khoản').'</h1>';
    form('login');authFields();echo '<button>Đăng nhập</button></form>';
    if(!$admin){
        echo '<details><summary>Tạo tài khoản</summary>';form('register');authFields();echo '<button>Đăng ký</button></form></details>';
    }
    echo '</section>';return;
}
if($admin&&$updates){
    echo '<h1>Cập nhật website</h1><article><h2>MooZ PHP · 1.4.0</h2><p>Cập nhật thủ công. Sao lưu dữ liệu (gồm mz-json-*.php nếu dùng JSON) và config.php trước. Tải gói PHP rồi giải nén vào htdocs, giữ nguyên config.php.</p><a class="btn" href="https://github.com/mktminhqpbga-glitch/web-oder-trung/raw/refs/heads/mooz-updates/MooZ-InfinityFree.zip">Tải gói PHP từ GitHub</a></article>';
}elseif($admin&&$tab==='banners'){
    echo '<h1>Banner trang chủ</h1><p>Banner đầu tiên thay ảnh bìa. Hai vị trí tiếp theo nằm trước danh sách sản phẩm.</p><div class="grid">';
    $slots=banners();
    foreach([1,2,3] as $id){
        $slot=$slots[$id]??[];
        echo '<article><h2>Vị trí '.$id.'</h2>';
        form('banner');hidden('slot',$id);
        field('headline','Tiêu đề',$slot['headline']??'','text',false);
        field('image','URL ảnh HTTPS',$slot['photo']??'','url',false);
        echo '<label><input type="checkbox" name="enabled" '.(!empty($slot['enabled'])?'checked':'').'> Hiển thị</label><button>Lưu banner</button></form></article>';
    }
    echo '</div>';
}elseif($admin&&$tab==='settings'){
    echo '<h1>Cấu hình</h1>';form('settings');
    foreach(['rate'=>'Tỷ giá CNY / VND','fee'=>'Phí dịch vụ (%)','deposit'=>'Cọc (%)','minimum'=>'Cọc tối thiểu hàng có link (₫)','china'=>'Trung Quốc → Việt Nam (₫)','local_fee'=>'Kho → khách (₫)'] as $k=>$label)field($k,$label,$settings[$k],'number');
    echo '<button>Lưu cấu hình</button></form>';
}elseif($admin&&$tab==='products'){
    $p=sql('SELECT * FROM mz_products WHERE id=?',[(int)($_GET['id']??0)])->fetch();
    echo '<h1>Sản phẩm</h1><div class="split"><article>';
    form('save');hidden('id',$p['id']??0);field('title','Tên sản phẩm',$p['title']??'');
    field('price','Giá CNY (ví dụ 20.50)',$p?$p['fen']/100:'');
    field('photo','URL ảnh HTTPS',$p['photo']??'','url',false);
    field('source','Link gốc',$p['source']??(is_string($_GET['url']??null)?$_GET['url']:''),'url',false);
    field('variants','Mẫu, cách nhau bằng dấu phẩy',$p['variants']??'','text',false);
    echo '<label>Mô tả<textarea name="description">'.h($p['description']??'').'</textarea></label><label><input type="checkbox" name="reviewed"> Đã kiểm tra nguồn, mẫu và giá (bắt buộc khi đăng sản phẩm có link)</label><label><input type="checkbox" name="active" '.(($p['active']??1)?'checked':'').'> Đăng bán</label><button>Lưu sản phẩm</button></form></article><div><a href="/admin/?p=products">+ Thêm mới</a>';
    foreach(sql('SELECT * FROM mz_products ORDER BY id DESC') as $row)echo '<article><a href="/admin/?p=products&amp;id='.$row['id'].'">'.h($row['title']).' · '.money(price($row,$settings)).' · '.($row['active']?'Đang bán':'Nháp').' →</a></article>';
    echo '</div></div>';
}elseif($tab==='links'){
    echo '<h1>'.($admin?'Link khách gửi':'Đặt theo link').'</h1>';
    if(!$admin){
        echo '<p>Gửi link 1688, Taobao hoặc Tmall. Shop kiểm tra và nhập giá thủ công. Trở lại đây để chọn mẫu sau khi shop duyệt.</p>';
        form('link');field('url','Link sản phẩm','','url');echo '<button>Gửi link</button></form>';
    }
    foreach(sql('SELECT * FROM mz_links '.($admin?'':'WHERE owner=?').' ORDER BY id DESC LIMIT 100',$admin?[]:[$owner]) as $r){
        echo '<article><a rel="noreferrer" target="_blank" href="'.h($r['url']).'">'.h($r['url']).'</a> ';
        $p=sql('SELECT * FROM mz_products WHERE '.(usingSqlite()?'':'BINARY ').'source=? AND active=1 LIMIT 1',[$r['url']])->fetch();
        if($p)listing($p);
        elseif($admin)echo '<a class="btn" href="/admin/?p=products&amp;url='.rawurlencode($r['url']).'">Nhập tay</a>';
        else echo ' · Chờ báo giá';
        echo '</article>';
    }
}elseif($tab==='chat'){
    echo '<h1>Chat hỗ trợ</h1>';
    if(!$admin){form('message');field('body','Tin nhắn');echo '<button>Gửi</button></form>';}
    echo '<a href="?p=chat">Làm mới</a>';
    foreach(sql('SELECT * FROM mz_messages '.($admin?'':'WHERE owner=?').' ORDER BY id DESC LIMIT 100',$admin?[]:[$owner]) as $m){
        echo '<article><small>'.($m['staff']?'Shop':'Khách').' · '.h($m['created']).'</small><p>'.h($m['body']).'</p>';
        if($admin&&!$m['staff']){form('message');hidden('owner',$m['owner']);field('body','Trả lời');echo '<button>Gửi</button></form>';}
        echo '</article>';
    }
}elseif($admin||$tab==='orders'){
    echo '<h1>Đơn hàng</h1>';
    $rows=sql('SELECT * FROM mz_orders '.($admin?'':'WHERE owner=?').' ORDER BY id DESC LIMIT 100',$admin?[]:[$owner])->fetchAll();
    if($admin){
        $counts=sql('SELECT stage,COUNT(*) AS n FROM mz_orders GROUP BY stage')->fetchAll(PDO::FETCH_KEY_PAIR);
        echo '<div class="grid">';
        foreach($stages as $i=>$stage)echo '<a class="card" href="/admin/?stage='.$i.'">'.$stage.' · '.($counts[$i]??0).'</a>';
        echo '</div><a href="/admin/">Tất cả đơn</a>';
        if(isset($_GET['stage'])&&is_string($_GET['stage'])&&isset($stages[$_GET['stage']])){
            $rows=sql('SELECT * FROM mz_orders WHERE stage=? ORDER BY id DESC LIMIT 100',[$_GET['stage']])->fetchAll();
        }
    }
    if(!$rows)echo '<p>Chưa có đơn hàng.</p>';
    foreach($rows as $o){
        echo '<article><h2>'.h($o['code']).' · '.$stages[$o['stage']].'</h2><small>'.h($o['created']).'</small><p>'.h($o['buyer'].' · '.$o['phone'].' · '.$o['address']).'</p>';
        foreach(json_decode($o['items'],true) as [$title,$q,$amount])echo '<p>'.h($title).' × '.$q.' · '.money($amount).'</p>';
        echo '<b>Tổng '.money($o['total']).'</b> · Trả sau · Mức dự kiến đợt đầu '.money($o['due']).'<p>';
        foreach($stages as $i=>$stage)echo ($i<=$o['stage']?'✓ ':'○ ').$stage.' ';
        echo '</p>';
        if($admin&&$o['stage']<5){form('advance');hidden('id',$o['id']);hidden('stage',$o['stage']);echo '<button>'.$stages[$o['stage']+1].'</button></form>';}
        echo '</article>';
    }
}elseif($tab==='detail'){
    $p=sql('SELECT * FROM mz_products WHERE active=1 AND id=?',[(int)($_GET['id']??0)])->fetch();
    if(!$p){echo 'Sản phẩm không còn bán.';return;}
    echo '<div class="split">';
    if($p['photo'])echo '<img src="'.h($p['photo']).'" alt="">';
    echo '<div><h1>'.h($p['title']).'</h1><h2>'.money(price($p,$settings)).'</h2><p>'.h($p['description']).'</p>';
    if($p['source'])echo '<a target="_blank" rel="noreferrer" href="'.h($p['source']).'">Xem link gốc</a>';
    form('add');hidden('id',$p['id']);
    echo '<label>Phân loại<select name="variant">';
    foreach(variants($p) as $v)echo '<option value="'.h($v).'">'.h($v?:'Tiêu chuẩn').'</option>';
    echo '</select></label>';field('qty','Số lượng',1,'number');
    echo '<button>Thêm vào giỏ</button><a href="/?p=cart">Xem giỏ hàng →</a></form></div></div>';
}elseif($tab==='cart'){
    echo '<h1>Giỏ hàng</h1>';
    [$items,$total,$deposit,$quote]=basket();
    if(!$items){echo 'Giỏ hàng đang trống.';return;}
    foreach($items as $key=>[$label,$qty,$amount]){
        echo '<article>'.h($label).' × '.$qty.' · '.money($amount);
        form('quantity');hidden('key',$key);field('quantity','Số lượng',$qty,'number');echo '<button>Cập nhật số lượng</button></form>';
        form('remove');hidden('key',$key);echo '<button>Bỏ món</button></form></article>';
    }
    echo '<p>Trung Quốc → Việt Nam '.money($settings['china']).' · Kho → khách '.money($settings['local_fee']).'</p><h2>Tổng '.money($total).'</h2>';
    form('checkout');hidden('quote',$quote);
    foreach(['name'=>'Họ tên','phone'=>'Điện thoại','address'=>'Địa chỉ'] as $k=>$label)field($k,$label,$_SESSION['profile'][array_search($k,['name','phone','address'])]??'');
    echo '<label>Trả sau · Shop liên hệ xác nhận<select name="plan"><option value="full">Trả đủ '.money($total).'</option><option value="deposit">Cọc '.money($deposit).' · Còn '.money($total-$deposit).'</option></select></label><button>Chốt đơn</button></form>';
}else{
    $slots=array_filter(banners(),fn($row)=>$row['enabled']);
    $cover=$slots[1]??null;
    echo '<div class="split hero"><div><small>1688 · TAOBAO · TMALL</small><h1>'.($cover?h($cover['headline']):'Đặt hàng dễ dàng <span>từ Trung Quốc.</span>').'</h1><a class="btn" href="#shop">Mua sắm ngay →</a> <a href="/?p=links">Dán link order</a></div><img src="'.h(($cover['photo']??'')?:'/hero.webp').'" alt="" ></div><div class="grid"><article>01 &nbsp; 1 CNY = '.money($settings['rate']).'</article><article>02 &nbsp; Phí dịch vụ '.$settings['fee'].'%</article><article>03 &nbsp; <a href="/?p=chat">Hỗ trợ kiểm hàng</a></article></div>';
    unset($slots[1]);
    if($slots){
        echo '<div class="split">';
        foreach($slots as $slot){
            echo '<a class="card" href="#shop">';
            if($slot['photo'])echo '<img src="'.h($slot['photo']).'" alt="">';
            echo '<h2>'.h($slot['headline']).'</h2></a>';
        }
        echo '</div>';
    }
    echo '<h2 id="shop">Sản phẩm</h2><div class="grid">';
    $rows=sql('SELECT * FROM mz_products WHERE active=1 ORDER BY id DESC')->fetchAll();
    foreach($rows as $p)listing($p);
    if(!$rows)echo '<p>Shop đang cập nhật sản phẩm. Bạn có thể gửi link để nhận báo giá.</p>';
    echo '</div>';
}
