<?php
if(!isset($db))exit;
if($admin&&$manager){
    echo '<strong>Kênh người bán</strong><nav aria-label="Quản lý">';
    $section=$updates?'updates':(in_array($tab,['links','products','chat','settings','banners'])?$tab:'orders');
    $menu=[
        'orders'=>['Đơn hàng','M4 5h16v16H4z M8 3h8v5H8z M8 12h8 M8 16h5'],
        'links'=>['Link khách','M9 15l6-6 M10 6l2-2a6 6 0 018 8l-3 3 M14 18l-2 2a6 6 0 01-8-8l3-3'],
        'products'=>['Sản phẩm','M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10'],
        'chat'=>['Chat','M3 4h18v13H9l-6 4z M8 9h8 M8 13h4'],
        'banners'=>['Banner','M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h1'],
        'settings'=>['Cấu hình','M3 6h4m4 0h10 M3 18h10m4 0h4 M7 4h4v4H7z M13 16h4v4h-4z'],
        'updates'=>['Cập nhật','M4 11a8 8 0 0114-4l2 2 M20 4v5h-5 M20 13a8 8 0 01-14 4l-2-2 M4 20v-5h5']
    ];
    foreach($menu as $key=>[$title,$path]){
        $dest=$key==='orders'?'':($key==='updates'?'updates/':'?p='.$key);
        echo '<a href="/admin/'.$dest.'" '.($key===$section?'aria-current="page"':'').'><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="'.$path.'"/></svg>'.$title.'</a>';
    }
    echo '</nav><a href="/">Xem cửa hàng →</a>';
}elseif(!$admin){
    echo '<button class="toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navigation" hidden>☰</button>
        <nav id="navigation" aria-label="Cửa hàng">';
    $current=$tab==='detail'?'shop':$tab;
    $links=['shop'=>'Sản phẩm','links'=>'Dán link','orders'=>'Đơn hàng','chat'=>'Hỗ trợ'];
    if(!$user)$links['login']='Tài khoản';
    foreach($links as $key=>$label){
        $href=$key==='shop'?'/#shop':'/?p='.$key;
        echo '<a href="'.$href.'"'.($current===$key?' aria-current="page"':'').'>'.$label.'</a>';
    }
    echo '</nav><a class="bag"'.($current==='cart'?' aria-current="page"':'').' aria-live="polite" href="/?p=cart">Giỏ hàng (<b>'.array_sum(array_column($_SESSION['cart']??[],2)).'</b>)</a>';
}
if($user){form('logout');echo '<button>Đăng xuất</button></form>';}
echo '</header><main><script defer src="'.MOOZ_ASSETS.'/verify.js"></script>';notice($error);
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
    renderUpdater($release);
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
    if(submitted('action')==='save'){
        $p=$p?:[];
        foreach(['title','photo','source','description','variants'] as $key)$p[$key]=submitted($key);
        $p['active']=isset($_POST['active']);
    }
    echo '<h1>Sản phẩm</h1><div class="split"><article>';
    form('save');hidden('id',$p['id']??0);field('title','Tên sản phẩm',$p['title']??'');
    field('price','Giá CNY (ví dụ 20.50)',submitted('price',isset($p['fen'])?(string)($p['fen']/100):''));
    field('photo','URL ảnh HTTPS',$p['photo']??'','url',false);
    field('source','Link gốc',$p['source']??(is_string($_GET['url']??null)?$_GET['url']:''),'url',false);
    field('variants','Mẫu, cách nhau bằng dấu phẩy',$p['variants']??'','text',false);
    echo '<label>Mô tả<textarea name="description">'.h($p['description']??'').'</textarea></label><label><input type="checkbox" name="reviewed"> Đã kiểm tra nguồn, mẫu và giá (bắt buộc khi đăng sản phẩm có link)</label><label><input type="checkbox" name="active" '.(($p['active']??1)?'checked':'').'> Đăng bán</label><button>Lưu sản phẩm</button></form></article><div><a href="/admin/?p=products">+ Thêm mới</a>';
    $q=queryText('q');$status=queryText('status');
    echo '<form class="search"><input type="hidden" name="p" value="products"><input type="search" name="q" value="'.h($q).'" aria-label="Tên cần tìm" placeholder="Tên sản phẩm"><select name="status" aria-label="Trạng thái">';
    foreach([''=>'Tất cả','1'=>'Đang bán','0'=>'Nháp'] as $k=>$t)echo '<option value="'.$k.'" '.((string)$k===$status?'selected':'').'>'.$t.'</option>';
    echo '</select><button>Tìm</button></form>';
    $condition=in_array($status,['0','1'],true)?' AND active='.(int)$status:'';
    $matches=sql('SELECT * FROM mz_products WHERE '.textMatch('title').$condition.' ORDER BY id DESC',[searchTerm($q)])->fetchAll();
    echo '<p>'.count($matches).' sản phẩm</p>';
    foreach($matches as $row)echo '<article><a href="/admin/?p=products&amp;id='.$row['id'].'">'.h($row['title']).' · '.money(price($row,$settings)).' · '.($row['active']?'Đang bán':'Nháp').' →</a></article>';
    echo '</div></div>';
}elseif($tab==='links'){
    echo '<h1>'.($admin?'Link khách gửi':'Đặt theo link').'</h1>';
    if(!$admin){
        echo '<section class="quote request-form"><div><h2>Gửi yêu cầu mới</h2><span>Shop kiểm tra giá và mẫu từ 1688, Taobao hoặc Tmall.</span></div>';
        form('link');field('url','Link sản phẩm',submitted('url'),'url');echo '<button>Gửi link</button></form></section>';
    }
    $where='WHERE owner=?';
    if($admin){
        $where=queryText('pending')==='1'?'WHERE '.waitingCondition():'';
        echo '<a href="/admin/?p=links">Tất cả</a> · <a href="/admin/?p=links&amp;pending=1">Chờ báo giá</a>';
    }
    $page=max(1,min(100000,(int)queryText('page')));
    $links=sql('SELECT MAX(id) AS latest,MAX(url) AS url,COUNT(DISTINCT owner) AS clients FROM mz_links '.$where.' GROUP BY '.linkGroup().' ORDER BY latest DESC LIMIT 21 OFFSET '.(($page-1)*20),$admin?[]:[$owner])->fetchAll();
    $more=count($links)>20;
    if($more)array_pop($links);
    if(!$links)echo '<p>Chưa có link nào.</p>';
    if(!$admin)echo '<div class="heading quotes"><h2>Báo giá của bạn</h2>'.($links?'<a class="link-action" href="/?p=links&amp;page='.$page.'">Kiểm tra báo giá</a>':'').'</div>';
    foreach($links as $r){
        echo '<article class="request" id="quote-'.(int)$r['latest'].'" aria-live="polite"><a rel="noreferrer" target="_blank" href="'.h($r['url']).'">'.h($r['url']).'</a> ';
        $p=sql('SELECT * FROM mz_products WHERE '.(usingSqlite()?'':'BINARY ').'source=? '.($admin?'':'AND active=1').' ORDER BY active DESC,id DESC LIMIT 1',[$r['url']])->fetch();
        echo $p&&$p['active']?'<span class="pill quoted">Đã báo giá</span>':'<span class="pill waiting">Chờ báo giá</span>';
        if($admin)echo '<span>'.(int)$r['clients'].' khách</span>';
        if($admin&&$p){
            echo '<a class="btn" href="/admin/?p=products&amp;id='.$p['id'].'">'.($p['active']?'Xem báo giá':'Tiếp tục nháp').'</a>';
        }elseif($p){
            echo '<a class="btn" href="/?p=detail&amp;id='.$p['id'].'">Xem sản phẩm →</a>';
            listing($p);
        }
        elseif($admin)echo '<a class="btn" href="/admin/?p=products&amp;url='.rawurlencode($r['url']).'">Nhập tay</a>';
        echo '</article>';
    }
    $base=($admin?'/admin/':'/').'?p=links'.($admin&&$where?'&amp;pending=1':'').'&amp;page=';
    if($page>1)echo '<a class="btn" href="'.$base.($page-1).'">Trang trước</a> ';
    if($more)echo '<a class="btn" href="'.$base.($page+1).'">Trang sau</a>';
}elseif($tab==='chat'){
    echo '<h1>Chat hỗ trợ</h1>';
    if(!$admin){form('message');field('body','Tin nhắn');echo '<button>Gửi</button></form>';}
    echo '<a href="?p=chat">Làm mới</a>';
    foreach(sql('SELECT * FROM mz_messages '.($admin?'':'WHERE owner=?').' ORDER BY id DESC LIMIT 100',$admin?[]:[$owner]) as $m){
        echo '<article><small>'.($m['staff']?'Shop':'Khách').' · '.h(vietnamTime($m['created'])).'</small><p>'.h($m['body']).'</p>';
        if($admin&&!$m['staff']){form('message');hidden('owner',$m['owner']);field('body','Trả lời');echo '<button>Gửi</button></form>';}
        echo '</article>';
    }
}elseif($admin||$tab==='orders'){
    $q=queryText('q');
    $stageFilter=queryText('stage');
    $pending=waitingCondition();
    if($admin){
        $counts=sql('SELECT stage,COUNT(*) AS n FROM mz_orders GROUP BY stage')->fetchAll(PDO::FETCH_KEY_PAIR);
        $amount=(int)sql('SELECT SUM(total) FROM mz_orders')->fetchColumn();
        $waiting=sql("SELECT COUNT(DISTINCT ".linkGroup().") FROM mz_links WHERE $pending")->fetchColumn();
        echo '<div class="heading"><h1>Quản lý đơn hàng</h1><a class="btn" href="/admin/?p=products">+ Thêm sản phẩm</a></div>';
        echo '<div class="metrics">';
        foreach([
            ['/admin/','Giá trị đơn đã đặt',moneyText($amount??0),'Tất cả '.array_sum($counts).' đơn'],
            ['/admin/?stage=0','Chờ xác nhận',$counts[0]??0,'Xử lý đơn'],
            ['/admin/?p=links&pending=1','Link chờ báo giá',$waiting,'Kiểm tra nguồn'],
            ['/admin/?stage=3','Hàng về kho',$counts[3]??0,'Chuẩn bị giao']
        ] as [$href,$caption,$num,$hint]){
            echo '<a href="'.h($href).'">'.h($caption).'<strong>'.h($num).'</strong><span>'.h($hint).' →</span></a>';
        }
        echo '</div>';
    }else echo '<h1>Đơn hàng</h1>';
    $url=$admin?'/admin/':'/?p=orders';
    $filter=[];$args=[];
    if(!$admin){$filter[]='owner=?';$args[]=$owner;}
    if(isset($stages[$stageFilter])){$filter[]='stage=?';$args[]=$stageFilter;}
    else $stageFilter='';
    echo '<section class="desk"><nav class="tabs">';
    foreach([''=>'Tất cả']+$stages as $i=>$label){
        $params=array_filter(['q'=>$q,'stage'=>(string)$i],fn($x)=>$x!=='');
        $href=$url.($admin?'?':'&').http_build_query($params);
        echo '<a '.((string)$i===$stageFilter?'aria-current="page"':'').' href="'.h($href).'">'.h($label).($admin?' <b>'.($i===''?array_sum($counts):($counts[$i]??0)).'</b>':'').'</a>';
    }
    echo '</nav><form class="search" method="get">';
    if(!$admin)hidden('p','orders');
    if($stageFilter!=='')hidden('stage',$stageFilter);
    echo '<input type="search" aria-label="Tìm đơn" name="q" placeholder="Mã đơn, tên, SĐT" value="'.h($q).'"><button>Tìm đơn</button></form>';
    if($q!==''){
        $filter[]='(instr(lower(code),lower(?))>0 OR '.textMatch('buyer').' OR instr(phone,?)>0)';
        array_push($args,$q,searchTerm($q),$q);
    }
    $page=max(1,min(100000,(int)queryText('page')));
    $rows=sql('SELECT * FROM mz_orders '.($filter?'WHERE '.implode(' AND ',$filter):'').' ORDER BY id DESC LIMIT 21 OFFSET '.(($page-1)*20),$args)->fetchAll();
    $more=count($rows)>20;
    if($more)array_pop($rows);
    if(!$rows)echo '<p class="empty">Chưa có đơn hàng. <a href="'.$url.'">Xóa bộ lọc</a></p>';
    foreach($rows as $o){
        $id='order-'.$o['id'];
        echo '<article class="order" id="'.$id.'"><div class="heading"><h2><a href="#'.$id.'">'.h($o['code']).'</a> <span class="pill">'.h($stages[$o['stage']]).'</span></h2><small>'.h(vietnamTime($o['created'])).'</small></div>';
        echo '<div class="items"><div><b>'.h($o['buyer']).'</b> · '.h($o['phone']).'<br>'.h($o['address']).'</div><div>';
        foreach(json_decode($o['items'],true) as [$title,$qty,$amount])echo '<div>'.h($title).' × '.$qty.' · '.money($amount).'</div>';
        echo '</div><div><b>Tổng '.money($o['total']).'</b><br>Trả sau · Đợt đầu dự kiến '.money($o['due']).'</div></div>';
        echo '<ol class="progress">';
        foreach($stages as $i=>$stage)echo '<li class="'.($i<=$o['stage']?'done':'').'">'.h($stage).'</li>';
        echo '</ol>';
        if($admin&&$o['stage']<5){form('advance');hidden('id',$o['id']);hidden('stage',$o['stage']);echo '<button>'.$stages[$o['stage']+1].'</button></form>';}
        echo '</article>';
    }
    foreach([-1=>'← Trang trước',1=>'Trang sau →'] as $step=>$label){
        if($step===1?!$more:$page===1)continue;
        $params=http_build_query(['page'=>$page+$step,'stage'=>$stageFilter,'q'=>$q]);
        echo '<a class="btn" href="'.h($url.($admin?'?':'&').$params).'">'.$label.'</a> ';
    }
    echo '</section>';
}elseif($tab==='detail'){
    $p=sql('SELECT * FROM mz_products WHERE active=1 AND id=?',[(int)($_GET['id']??0)])->fetch();
    if(!$p){echo 'Sản phẩm không còn bán.';return;}
    echo '<div class="split detail'.(!$p['photo']?' no-photo':'').'">';
    if($p['photo'])echo '<a target="_blank" rel="noreferrer" href="'.h($p['photo']).'"><img src="'.h($p['photo']).'" alt="'.h($p['title']).'">Phóng to ảnh ↗</a>';
    else productPlaceholder();
    echo '<div><h1>'.h($p['title']).'</h1><h2>'.money(price($p,$settings)).'</h2><p>'.h($p['description']).'</p>';
    if($p['source'])echo '<a target="_blank" rel="noreferrer" href="'.h($p['source']).'">Xem link gốc</a>';
    buyForm($p);
    echo '</div></div>';
}elseif($tab==='cart'){
    echo '<h1>Giỏ hàng</h1>';
    [$items,$total,$deposit,$quote,$photos]=basket();
    if(!$items){
        echo '<article><h2>Giỏ hàng đang trống.</h2><a class="btn" href="/#shop">Xem sản phẩm</a> <a class="link-action" href="/?p=links">Dán link</a></article>';
        return;
    }
    echo '<div class="checkout"><div>';
    foreach($items as $key=>[$label,$qty,$amount]){
        echo '<article class="cart-item"><div class="cart-info"><div class="thumb">';
        if($photos[$key])echo '<img src="'.h($photos[$key]).'" alt="">';
        else productPlaceholder();
        echo '</div><div><strong>'.h($label).'</strong><div>× '.$qty.' · '.money($amount).'</div></div></div><div class="cart-edit">';
        form('quantity');hidden('key',$key);
        echo '<label>Số lượng<input type="number" min="1" max="999" required name="quantity" value="'.(int)$qty.'"></label><button>Cập nhật số lượng</button></form>';
        form('remove');hidden('key',$key);echo '<button>Bỏ món</button></form></div></article>';
    }
    echo '<p>Trung Quốc → Việt Nam '.money($settings['china']).' · Kho → khách '.money($settings['local_fee']).'</p><h2>Tổng '.money($total).'</h2>';
    echo '</div><article><h2>Thông tin nhận hàng</h2>';
    form('checkout');hidden('quote',$quote);
    foreach(['name'=>'Họ tên','phone'=>'Điện thoại','address'=>'Địa chỉ'] as $k=>$label)field($k,$label,submitted($k,$_SESSION['profile'][array_search($k,['name','phone','address'])]??''),$k==='phone'?'tel':'text');
    echo '<label>Trả sau · Shop liên hệ xác nhận<select name="plan"><option value="full">Trả đủ sau khi shop liên hệ</option><option value="deposit" '.(submitted("plan")==="deposit"?"selected":"").'>Đặt cọc sau khi shop liên hệ</option></select></label>
        <p data-plan="full">Trả đủ '.money($total).'</p><p data-plan="deposit">Cọc '.money($deposit).' · Còn '.money($total-$deposit).'</p>
        <button>Chốt đơn</button></form></article></div>';
}else{
    $slots=array_filter(banners(),fn($row)=>$row['enabled']);
    $cover=$slots[1]??null;
    $q=queryText('q');$sort=queryText('sort');
    $order=['asc'=>'fen ASC,','desc'=>'fen DESC,'][$sort]??'';
    $rows=sql('SELECT * FROM mz_products WHERE active=1 AND '.textMatch('title').' ORDER BY '.$order.'id DESC',[searchTerm($q)])->fetchAll();
    $groups=[''=>'Tất cả','shop'=>'Tại shop','1688'=>'1688','taobao'=>'Taobao','tmall'=>'Tmall'];
    $group=queryText('group');
    if(!isset($groups[$group]))$group='';
    echo '<section class="discover">';
    $photos=array_slice(array_filter($rows,fn($item)=>$item['photo']),0,5);
    if($cover||!$photos){
        echo '<div class="cover-frame"><img class="cover" fetchpriority="high" src="'.h(($cover['photo']??'')?:MOOZ_ASSETS.'/hero.webp').'" alt=""><span>Đang tải ảnh…</span></div>';
    }else{
        echo '<div class="showcase">';
        foreach($photos as $item)echo '<a href="/?p=detail&amp;id='.$item['id'].'"><img src="'.h($item['photo']).'" alt="'.h($item['title']).'"></a>';
        echo '</div>';
    }
    echo '<h1>'.($cover?h($cover['headline']):'<span class="logo">MooZ</span>').'</h1>
        <form class="search finder" action="/#shop">
        <input type="search" name="q" placeholder="Hôm nay bạn muốn tìm gì?" aria-label="Tìm sản phẩm" value="'.h($q).'">';
    hidden('group',$group);
    hidden('sort',$sort);
    echo '<button aria-label="Tìm"><span>→</span></button></form><nav class="tabs sources">';
    foreach($groups as $key=>$label){
        $link='/?'.http_build_query(['q'=>$q,'sort'=>$sort,'group'=>$key]).'#shop';
        echo '<a href="'.h($link).'" '.((string)$key===$group?'aria-current="page"':'').'>'.$label.'</a>';
    }
    echo '</nav></section><section class="quote"><div><h2>Đặt theo link</h2><span>Gửi sản phẩm từ 1688, Taobao hoặc Tmall để nhận báo giá.</span></div>';
    form('link');
    echo '<input type="url" name="url" aria-label="Link sản phẩm" placeholder="Dán link sản phẩm…" required><button>Gửi link →</button></form></section>
        <div class="grid facts">
        <article><small>01 · Tỷ giá áp dụng</small><b>1 CNY = '.money($settings['rate']).'</b></article>
        <article><small>02 · Phí dịch vụ</small><b>'.$settings['fee'].'% giá sản phẩm</b></article>
        <article><small>03 · Đặt cọc</small><b>'.$settings['deposit'].'% tổng đơn</b>'.($settings['minimum']?'<small>Mua hộ tối thiểu '.money($settings['minimum']).'</small>':'').'</article></div>
        <a class="inspection link-action" href="/?p=chat">Hỗ trợ kiểm hàng →</a>';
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
    echo '<div class="heading" id="shop"><h2>Sản phẩm</h2><form class="sort" action="/#shop">';
    hidden('q',$q);hidden('group',$group);
    echo '<select name="sort" aria-label="Sắp xếp">';
    foreach([''=>'Mới nhất','asc'=>'Giá tăng dần','desc'=>'Giá giảm dần'] as $key=>$name)echo '<option value="'.$key.'" '.($sort===$key?'selected':'').'>'.$name.'</option>';
    echo '</select><button>Áp dụng</button></form></div><div class="grid catalog">';
    if($group!=='')$rows=array_filter($rows,function($p)use($group){
        if($group==='shop')return !$p['source'];
        $host=strtolower((string)parse_url($p['source'],PHP_URL_HOST));
        return str_ends_with('.'.$host,'.'.$group.'.com');
    });
    foreach($rows as $p)listing($p);
    if(!$rows&&($q!==''||$group!==''))echo '<p>Không tìm thấy sản phẩm. <a href="/#shop">Xem tất cả</a></p>';
    elseif(!$rows)echo '<p>Shop đang cập nhật sản phẩm. Bạn có thể gửi link để nhận báo giá.</p>';
    echo '</div>';
}
