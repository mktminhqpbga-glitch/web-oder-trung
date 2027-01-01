<?php
if(!defined('MOOZ_ROOT'))exit;

// Match checkout's lock order. Acquire the writer before reading the order or SKU map.
function stockWriter(){
    global $db;
    check($db->inTransaction());
    if(usingSqlite())sql('UPDATE mz_settings SET id=id WHERE id=1');
    else sql('SELECT id FROM mz_settings WHERE id=1 FOR UPDATE')->fetch();
}
function stockEvent($id,$sku,$key,$before,$after,$reason,$code='',$previous='',$reconciled=null){
    global $db,$manager,$user;
    check($db->inTransaction());
    $seq=(metaRow('movement-count',true)['n']??0)+1;
    $event=compact('id','sku','key','before','after','reason','code','previous');
    if($reconciled!==null)$event['reconciled_from']=$reconciled;
    $event['time']=vietnamTime(gmdate('Y-m-d H:i:s'));
    $event['actor']=$manager?$user['login']:'Khách đặt hàng';
    // Insert-only events. A duplicate sequence aborts the entire business transaction.
    sql('INSERT INTO mz_meta(k,body) VALUES(?,?)',['movement:'.sprintf('%016d',$seq),json_encode($event,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)]);
    putMeta('movement-count',['n'=>$seq]);
}
function stockMap($id,$stock){
    $map=metaRow('sku:'.$id,true);
    foreach($stock as $key=>$balance){
        if(isset($map[$key]))continue;
        $sku=bin2hex(random_bytes(12));
        $map[$key]=['uid'=>$sku,'pending'=>0];
        stockEvent($id,$sku,$key,0,$balance,'Số dư đầu kỳ · kho cũ');
    }
    return $map;
}
function adjustBalances($id,$stock,$next){
    $map=stockMap($id,$stock);
    $reason=val('stock_reason',500);
    foreach($stock as $key=>$n){
        if(isset($next[$key]))continue;
        check(!$next,'Để đổi tên mẫu, dùng Đổi tên trong Kho hàng. Không xóa mẫu đang theo dõi.');
        check(!$map[$key]['pending'],'Còn đơn có thể hoàn kho. Chưa thể bỏ theo dõi.');
        stockEvent($id,$map[$key]['uid'],$key,$n,0,'Ngừng theo dõi · '.($reason?:'Admin xác nhận'));
        unset($map[$key]);
    }
    foreach($next as $key=>$n){
        if(($stock[$key]??null)===$n)continue;
        $map[$key]??=['uid'=>bin2hex(random_bytes(12)),'pending'=>0];
        $type=isset($stock[$key])?'Điều chỉnh thủ công':'Nhập tồn ban đầu';
        stockEvent($id,$map[$key]['uid'],$key,$stock[$key]??0,$n,$type.($reason!==''?' · '.$reason:''));
    }
    putMeta('sku:'.$id,$map);
    putMeta('stock:'.$id,$next);
}
function settleOrderStock(&$m,$code,$return){
    // Display titles and old cart keys cannot prove a deduction.
    if(empty($m['stock_out']))return;
    check(!isset($m['stock_settled']),'Đơn đã đối soát kho.');
    foreach($m['stock_out'] as $id=>$lines){
        $stock=metaRow('stock:'.$id,true);
        $map=metaRow('sku:'.$id,true);
        foreach($lines as $sku=>$qty){
            $key=null;
            foreach($map as $k=>$row)if($row['uid']===$sku){$key=$k;break;}
            check($key!==null&&isset($stock[$key])&&$qty>0&&$map[$key]['pending']>=$qty,'Không khớp mã mẫu đã xuất. Đơn giữ nguyên, cần đối soát kho.');
            $map[$key]['pending']-=$qty;
            if($return){
                $old=$stock[$key];
                $stock[$key]+=$qty;
                stockEvent($id,$sku,$key,$old,$stock[$key],'Hoàn kho khi dừng đơn',$code);
            }
        }
        if($return)putMeta('stock:'.$id,$stock);
        putMeta('sku:'.$id,$map);
    }
    $m['stock_settled']=$return?'returned':'delivered';
}
function renameStockVariant(){
    global $db;
    $id=num('product_id',1);
    $db->beginTransaction();
    stockWriter();
    $p=sql('SELECT * FROM mz_products WHERE id=?'.(usingSqlite()?'':' FOR UPDATE'),[$id])->fetch();
    check($p,'Không tìm thấy sản phẩm.');
    $stock=metaRow('stock:'.$id,true);
    $old=val('from_key',510);
    $name=val('new_variant',500);
    check($name!==''&&!preg_match('/[,\r\n]/',$name)&&shopText($name)===$name&&!internalDisplayItem(['title'=>$name]),'Nhập tên mẫu hợp lệ, không dùng dấu phẩy.');
    $new=stockKey($name);
    $choices=variants($p);
    $pos=array_search(substr($old,2),$choices,true);
    check($pos!==false&&isset($stock[$old]),'Mẫu đã thay đổi. Tải lại bảng kho.');
    foreach($choices as $i=>$v)check($i===$pos||searchKey($v)!==searchKey($name),'Tên mẫu đã tồn tại.');
    check(!isset($stock[$new]),'Tên mẫu đã tồn tại.');
    $choices[$pos]=$name;
    $raw=implode(',',$choices);
    check(strlen($raw)<=500,'Tổng tên các mẫu quá dài.');
    $map=stockMap($id,$stock);
    $stock[$new]=$stock[$old];
    $map[$new]=$map[$old];
    unset($stock[$old],$map[$old]);
    sql('UPDATE mz_products SET variants=? WHERE id=?',[$raw,$id]);
    putMeta('stock:'.$id,$stock);
    putMeta('sku:'.$id,$map);
    stockEvent($id,$map[$new]['uid'],$new,$stock[$new],$stock[$new],'Đổi tên mẫu','',$old);
    logAdmin('Đổi tên mẫu #'.$id.' · '.substr($old,2).' → '.$name);
    commitShop();
    $_SESSION['message']='Đã đổi tên mẫu. Số tồn và mã kho được giữ nguyên.';
    go('/admin/?p=products&manage=stock&item='.$id);
}
function variantName($key){
    return $key==='v:'?'Tiêu chuẩn':substr($key,2);
}
function warehousePage(){
    global $rootAdmin;
    $url='/admin/?p=products&amp;manage=stock';
    $item=(int)queryText('item');
    $cutoff=5;
    $rows=[];$low=0;$empty=0;
    foreach(sql("SELECT k,body FROM mz_meta WHERE k LIKE 'stock:%'") as $r){
        $id=(int)substr($r['k'],6);
        $stock=json_decode($r['body'],true,32,JSON_THROW_ON_ERROR);
        if(!$stock)continue;
        $title=sql('SELECT title FROM mz_products WHERE id=?',[$id])->fetchColumn();
        foreach($stock as $key=>$qty){
            if(!$qty)$empty++;
            elseif($qty<=$cutoff)$low++;
            $rows[]=[$qty,$id,$title,$key];
        }
    }
    sort($rows);
    echo '<div class="heading"><h1>Kho hàng</h1><a class="btn" href="/admin/?p=reconcile">Đối soát</a>'.($rootAdmin?'<a class="btn" href="/admin/?p=products">Sản phẩm</a>':'').'</div>
      <nav class="stock-tabs"><a href="'.$url.'">Tất cả · '.count($rows).'</a><a href="'.$url.'&amp;level=zero">Hết hàng · '.$empty.'</a><a href="'.$url.'&amp;level=low">Sắp hết (1–'.$cutoff.') · '.$low.'</a><a href="#movements">Nhật ký ↓</a></nav>';
    if($rootAdmin&&$item&&($balance=stockFor($item))){
        echo '<article class="stock-rename"><h2>Đổi tên mẫu · #'.$item.'</h2><p>Đơn cũ giữ tên lúc đặt. Tồn kho và các lần hoàn tiếp theo theo cùng mã mẫu.</p>';
        form('rename_stock');hidden('product_id',$item);
        echo '<label>Mẫu hiện tại<select name="from_key">';
        foreach($balance as $key=>$qty)echo '<option value="'.h($key).'" '.(submitted('from_key')===$key?'selected':'').'>'.h(variantName($key)).' · '.$qty.'</option>';
        echo '</select></label>';
        field('new_variant','Tên mới',submitted('new_variant'));
        echo '<button>Đổi tên mẫu</button></form></article>';
    }
    echo '<article class="stock-list"><h2>Số dư theo mẫu</h2>';
    $shown=0;
    foreach($rows as [$qty,$id,$title,$key]){
        if($item&&$item!==$id)continue;
        $level=queryText('level');
        if(($level==='zero'&&$qty)||($level==='low'&&(!$qty||$qty>$cutoff)))continue;
        $state=!$qty?'Hết hàng':($qty<=$cutoff?'Sắp hết':'Còn hàng');
        echo '<div class="balance-row"><div><strong>#'.$id.' · '.h($title).'</strong><small>'.h(variantName($key)).'</small></div><b>'.$state.' · '.$qty.'</b><a href="'.$url.'&amp;item='.$id.'">Tên &amp; lịch sử</a>'.($rootAdmin?'<a href="/admin/?p=products&amp;id='.$id.'#stock-input">Điều chỉnh</a>':'').'</div>';
        $shown++;
    }
    if(!$shown)echo '<p>Không có mẫu phù hợp.</p>';
    echo '</article><article class="stock-list" id="movements"><h2>Nhật ký kho</h2><p>Giờ Việt Nam · Số trước → số sau</p>';
    $where="k LIKE 'movement:%'";
    $args=[];
    if($item){$where.=" AND CAST(json_extract(body,'$.id') AS SIGNED)=CAST(? AS SIGNED)";$args[]=(int)$item;}
    $page=max(1,min(100000,(int)queryText('page')));
    $events=sql("SELECT body FROM mz_meta WHERE $where ORDER BY k DESC LIMIT 31 OFFSET ".(($page-1)*30),$args)->fetchAll(PDO::FETCH_COLUMN);
    $more=count($events)>30;
    if($more)array_pop($events);
    if(!$events)echo '<p>Chưa ghi nhận biến động.</p>';
    foreach($events as $body){
        $e=json_decode($body,true,32,JSON_THROW_ON_ERROR);
        $label=($e['previous']!==''?variantName($e['previous']).' → ':'').variantName($e['key']);
        echo '<div class="movement-row"><div><strong>#'.(int)$e['id'].' · '.h($label).'</strong><small>Mã mẫu '.h(substr($e['sku'],0,10)).'</small></div><b>'.$e['before'].' → '.$e['after'].'</b><div>'.h($e['reason']);
        if($e['code'])echo ' <a href="/admin/?p=orders&amp;code='.h($e['code']).'">'.h($e['code']).'</a>';
        echo '</div><small>'.h($e['time']).' · '.h($e['actor']).'</small></div>';
    }
    foreach([-1=>'Trang trước',1=>'Trang sau'] as $step=>$label)
        if($step<0?$page>1:$more)echo '<a class="btn" href="'.$url.'&amp;item='.$item.'&amp;page='.($page+$step).'#movements">'.$label.'</a>';
    echo '</article>';
}
