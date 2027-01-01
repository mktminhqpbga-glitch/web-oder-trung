<?php
if(!defined('MOOZ_ROOT'))exit;

// Defaults are virtual. Reading an older store never creates or rewrites metadata.
function departmentRows($lock=false){
    $rows=metaRow('departments:v1',$lock);
    foreach(baseDepartments() as $id=>[$name]){
        $rows[$id]??=['name'=>$name,'icon'=>$id,'rank'=>count($rows)*10,'visible'=>true];
    }
    uasort($rows,fn($a,$b)=>$a['rank']<=>$b['rank']);
    return $rows;
}
function departments($all=false){
    $base=baseDepartments();
    $result=[];
    foreach(departmentRows() as $id=>$row){
        if(!empty($row['deleted'])||(!$all&&!$row['visible']))continue;
        $result[$id]=[$row['name'],$base[$id][1]??'',$base[$row['icon']][2]];
    }
    return $result;
}
function saveDepartment(){
    global $db;
    $db->beginTransaction();
    if(usingSqlite())sql('UPDATE mz_settings SET id=id WHERE id=1');
    else sql('SELECT id FROM mz_settings WHERE id=1 FOR UPDATE');
    $rows=departmentRows(true);
    check(hash_equals(hash('sha256',serialize($rows)),val('revision')),'Danh mục đã thay đổi. Tải lại trước khi sửa.');
    $id=val('dept_id');
    check($id===''||isset($rows[$id])&&empty($rows[$id]['deleted']),'Ngành không tồn tại.');
    if(isset($_POST['archive'])){
        check($id!==''&&$id!=='other'&&isset($_POST['confirm_archive']),'Đánh dấu xác nhận trước khi xóa ngành.');
        $rows[$id]['deleted']=true;
        $message='Đã xóa ngành. Sản phẩm và đơn hàng được giữ nguyên.';
    }else{
        $name=val('dept_name');
        check(preg_match('/^.{1,40}$/uD',$name)&&shopText($name)===$name,'Nhập tên ngành từ 1 đến 40 ký tự.');
        foreach($rows as $key=>$row)if($key!==$id&&empty($row['deleted']))
            check(searchKey($name)!==searchKey($row['name']),'Tên ngành đã được dùng.');
        $icon=val('icon');
        check(isset(baseDepartments()[$icon]),'Chọn biểu tượng có sẵn.');
        check(preg_match('/^[0-9]{1,4}$/D',val('rank')),'Thứ tự cần là số từ 0 đến 9999.');
        $rank=(int)val('rank');
        $visible=$id==='other'||isset($_POST['visible']);
        if($id==='')$id='d'.bin2hex(random_bytes(6));
        $rows[$id]=compact('name','icon','rank','visible');
        $message='Đã lưu ngành '.$name.'.';
    }
    putMeta('departments:v1',$rows);
    logAdmin($message.' · '.$id);
    commitShop();
    $_SESSION['message']=$message;
    go('/admin/?p=products&manage=departments');
}
function departmentEditor(){
    $rows=departmentRows();
    $id=queryText('edit');
    if(!isset($rows[$id])||!empty($rows[$id]['deleted']))$id='';
    $row=$rows[$id]??['name'=>'','icon'=>'other','rank'=>50,'visible'=>true];
    $url='/admin/?p=products&amp;manage=departments';
    echo '<div class="heading"><h1>Ngành hàng</h1><a class="btn" href="/admin/?p=products">Quản lý sản phẩm</a></div>
      <div class="split department-admin"><article><h2>'.($id?'Sửa ngành':'Thêm ngành').'</h2>';
    form('department');
    hidden('dept_id',$id);
    hidden('revision',submitted('revision',hash('sha256',serialize($rows))));
    field('dept_name','Tên ngành',submitted('dept_name',$row['name']));
    field('rank','Thứ tự · số nhỏ đứng trước',submitted('rank',(string)$row['rank']),'number');
    echo '<label>Biểu tượng<select name="icon">';
    foreach(baseDepartments() as $key=>[$title])echo '<option value="'.$key.'" '.(submitted('icon',$row['icon'])===$key?'selected':'').'>'.h($title).'</option>';
    echo '</select></label>';
    if($id!=='other'){
        $visible=isset($_POST['action'])?isset($_POST['visible']):$row['visible'];
        echo '<label><input type="checkbox" name="visible" '.($visible?'checked':'').'> Hiển thị ngành</label>';
    }
    echo '<button>Lưu ngành</button><a class="link-action" href="'.$url.'">Tạo ngành mới</a>';
    if($id&&$id!=='other')echo '<hr><p>Ẩn hoặc xóa chỉ chuyển cách hiển thị sản phẩm về nhóm dự phòng. Bật lại ngành đã ẩn để khôi phục.</p><label><input type="checkbox" name="confirm_archive"> Xác nhận xóa ngành này</label><button name="archive" value="1" class="danger" formnovalidate>Xóa ngành</button>';
    echo '</form></article><article><h2>Danh sách ngành</h2>';
    foreach($rows as $key=>$item){
        if(!empty($item['deleted']))continue;
        echo '<a class="dept-row" href="'.$url.'&amp;edit='.$key.'"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="'.baseDepartments()[$item['icon']][2].'"/></svg><span>'.h($item['name']).'<small>Thứ tự '.$item['rank'].' · '.($key==='other'?'Dự phòng':($item['visible']?'Đang hiện':'Đã ẩn')).'</small></span>Sửa</a>';
    }
    echo '</article></div>';
}

// Asia/Ho_Chi_Minh is the canonical IANA name for Asia/Saigon.
function saleLocal($stamp){
    return (new DateTimeImmutable('@'.$stamp))->setTimezone(new DateTimeZone('Asia/Ho_Chi_Minh'))->format('Y-m-d\TH:i');
}
function saleTimestamp($value){
    $dt=DateTimeImmutable::createFromFormat('!Y-m-d\TH:i',$value,new DateTimeZone('Asia/Ho_Chi_Minh'));
    check($dt&&$dt->format('Y-m-d\TH:i')===$value,'Nhập đủ ngày giờ hợp lệ theo giờ Việt Nam.');
    return $dt->getTimestamp();
}
function saleState($data,$now){
    if(!isset($data['start'],$data['end'],$data['sale_fen']))return '';
    return $now<$data['start']?'Sắp diễn ra':($now<$data['end']?'Đang diễn ra':'Đã kết thúc');
}
function applySchedule($data,$regular,$now){
    $data['state']=saleState($data,$now);
    if($data['state']!==''){
        $data['flash']=$data['state']==='Đang diễn ra';
        if($data['flash'])$data['original_fen']=$regular;
        $data['boundary']=$now<$data['start']?$data['start']:($now<$data['end']?$data['end']:0);
    }
    $data['unit_fen']=($data['state']==='Đang diễn ra')?$data['sale_fen']:$regular;
    return $data;
}
function saleFields($base){
    $start=saleTimestamp(val('sale_start'));
    $end=saleTimestamp(val('sale_end'));
    check($end>$start,'Giờ kết thúc phải sau giờ bắt đầu.');
    $value=str_replace(',','.',val('sale_price'));
    check(preg_match('/^[0-9]{1,6}(\.[0-9]{1,2})?$/D',$value),'Nhập giá Flash Sale theo CNY.');
    $sale_fen=(int)round((float)$value*100);
    check($sale_fen>0&&$sale_fen<$base,'Giá Flash Sale phải lớn hơn 0 và thấp hơn giá bán thường.');
    return compact('start','end','sale_fen');
}
function sellingFen($p){
    if(!isset($p['id']))return (int)$p['fen'];
    $data=catalogInfo($p);
    return $data['unit_fen'];
}
function stockKey($variant){return 'v:'.$variant;}
function stockText($stock){
    $lines=[];
    foreach($stock as $key=>$n)$lines[]=substr($key,2).' = '.$n;
    return implode("\n",$lines);
}
function saveStock($id,$raw){
    $stock=metaRow('stock:'.$id,true);
    $choices=variants(['variants'=>$raw]);
    if(!isset($_POST['stock_text'])){
        if($stock)foreach($choices as $v)check(isset($stock[stockKey($v)]),'Cập nhật tồn cho mẫu mới.');
        return false;
    }
    check(hash_equals(hash('sha256',serialize($stock)),val('stock_rev')),'Tồn kho vừa thay đổi. Tải lại sản phẩm trước khi lưu.');
    $next=[];
    $text=val('stock_text',12000);
    if($text!==''){
        foreach(preg_split('/\R/u',$text) as $line){
            if(trim($line)==='')continue;
            check(preg_match('/^(.*)=\s*([0-9]{1,7})\s*$/uD',$line,$m),'Mỗi dòng tồn cần có dạng Tên mẫu = số lượng.');
            $v=trim($m[1]);
            $key=stockKey($v);
            check(in_array($v,$choices,true)&&!isset($next[$key]),'Tên mẫu tồn không khớp hoặc bị trùng.');
            $next[$key]=(int)$m[2];
        }
        check(count($next)===count($choices),'Nhập tồn cho tất cả phân loại, kể cả mẫu đã hết.');
    }else check(!$stock||isset($_POST['untrack']),'Xác nhận bỏ theo dõi tồn trước khi xóa bảng tồn.');
    if($next===$stock)return false;
    adjustBalances($id,$stock,$next);
    return true;
}
function stockFor($id){
    static $cache=[];
    return $cache[$id]??=metaRow('stock:'.$id);
}
function availableUnits($id,$variant,$skip=null){
    $stock=stockFor($id);
    if(!$stock)return null;
    $count=$stock[stockKey($variant)]??0;
    foreach($_SESSION['cart']??[] as $key=>$line)
        if($skip!==$key&&(int)$line[0]===(int)$id&&$line[1]===$variant)$count-=$line[2];
    return max(0,$count);
}
function requireStock($id,$variant,$qty,$skip=null){
    $remaining=availableUnits($id,$variant,$skip);
    check($remaining===null||$qty<=$remaining,'Vượt tồn kho. Có thể chọn tối đa '.$remaining.' cho mẫu này.');
}
// Called only after basket(true) locks products and verifies the displayed quote.
function deductStock($code){
    global $db;
    check($db->inTransaction());
    $need=[];$out=[];
    foreach($_SESSION['cart'] as [$id,$v,$qty]){
        $key=stockKey($v);
        $need[$id][$key]=($need[$id][$key]??0)+$qty;
    }
    foreach($need as $id=>$lines){
        $stock=metaRow('stock:'.$id,true);
        if(!$stock)continue;
        $map=stockMap($id,$stock);
        foreach($lines as $key=>$qty){
            check(($stock[$key]??0)>=$qty,'Tồn kho đã thay đổi. Kiểm tra số lượng trong giỏ.');
            $old=$stock[$key];
            $stock[$key]-=$qty;
            $sku=$map[$key]['uid'];
            $map[$key]['pending']+=$qty;
            $out[$id][$sku]=$qty;
            stockEvent($id,$sku,$key,$old,$stock[$key],'Xuất theo đơn',$code);
        }
        putMeta('sku:'.$id,$map);
        putMeta('stock:'.$id,$stock);
    }
    return $out;
}
