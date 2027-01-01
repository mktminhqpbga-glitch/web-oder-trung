<?php
if(!defined('MOOZ_ROOT'))exit;

function stockAudit(){
    $issues=[];$last=[];$broken=[];$expected=[];$actual=[];$pending=[];$catalog=[];$maps=[];$balances=[];
    $seq=0;
    foreach(sql("SELECT k,body FROM mz_meta WHERE k LIKE 'movement:%' ORDER BY k") as $r){
        $e=json_decode($r['body'],true,32,JSON_THROW_ON_ERROR);
        $id=$e['id'];$uid=$e['sku'];$ref=$id.'/'.$uid;
        $seq++;
        if($r['k']!=='movement:'.sprintf('%016d',$seq))$broken['*']=true;
        $prior=$last[$ref]??0;
        if(($e['reconciled_from']??$e['before'])!==$prior||$e['after']<0){
            $issues[]=['Đứt chuỗi nhật ký','#'.$id.' · '.variantName($e['key'])];
            $broken[$ref]=true;
        }
        $last[$ref]=$e['after'];
        if($e['code']!==''){
            $side=$e['after']>$e['before']?'in':'out';
            $actual[$e['code']][$ref][$side][] = abs($e['after']-$e['before']);
        }
    }
    if(isset($broken['*'])||$seq!==(metaRow('movement-count')['n']??0)){
        $issues[]=['Thiếu dòng nhật ký','Kiểm tra số thứ tự và bản lưu gần nhất.'];
        $broken['*']=true;
    }
    foreach(sql('SELECT id,variants FROM mz_products') as $p)$catalog[$p['id']]=array_map('stockKey',variants($p));
    foreach(sql("SELECT k,body FROM mz_meta WHERE k LIKE 'stock:%' OR k LIKE 'sku:%'") as $r){
        [$prefix,$id]=explode(':',$r['k'],2);
        $data=json_decode($r['body'],true,32,JSON_THROW_ON_ERROR);
        if($prefix==='sku')$maps[$id]=$data;else $balances[$id]=$data;
    }
    foreach(sql('SELECT code,stage FROM mz_orders') as $order){
        $code=$order['code'];$m=metaRow('order:'.$code);
        if(!isset($m['stock_out'])){
            $issues[]=['Đơn cũ thiếu chứng từ xuất',$code.(!empty($m['closed'])?' · Đã dừng, chưa xác minh hoàn kho.':' · Kiểm tra phiếu kho trước khi điều chỉnh.')];
            continue;
        }
        $closed=!empty($m['closed']);
        foreach($m['stock_out'] as $id=>$lines)foreach($lines as $uid=>$qty){
            $ref=$id.'/'.$uid;
            $expected[$code][$ref]['out']=[$qty];
            if($closed){
                $expected[$code][$ref]['in']=[$qty];
                if(($m['stock_settled']??'')!=='returned'||($actual[$code][$ref]['in']??[])!==[$qty]){
                    $issues[]=['Đơn đã hủy chưa hoàn đúng',$code.' · #'.$id.' · '.$qty.' chiếc'];
                    $broken[$ref]=true;
                }
            }else{
                $delivered=$order['stage']>=5;
                if(!$delivered)$pending[$ref]=($pending[$ref]??0)+$qty;
                if(($m['stock_settled']??null)!==($delivered?'delivered':null)){
                    $issues[]=['Trạng thái kho khác trạng thái đơn',$code.' · #'.$id];
                    $broken[$ref]=true;
                }
            }
        }
    }
    foreach($expected+$actual as $code=>$_){
        foreach(($expected[$code]??[])+($actual[$code]??[]) as $ref=>$lines){
            if(($actual[$code][$ref]??[])!==($expected[$code][$ref]??[])){
                $issues[]=['Sai chứng từ xuất hoặc hoàn',$code.' · Mã mẫu '.substr($ref,-10)];
                $broken[$ref]=true;
            }
        }
    }
    $seen=[];$drift=[];
    foreach($balances+$maps as $id=>$_){
        $stock=$balances[$id]??[];$map=$maps[$id]??[];
        foreach($stock+$map as $k=>$unused){
            $label='#'.$id.' · '.variantName($k);
            $uid=$map[$k]['uid']??'';
            $ref=$id.'/'.$uid;
            if(!isset($stock[$k])||!in_array($k,$catalog[$id]??[],true)){
                $issues[]=['Tồn hoặc mẫu mồ côi',$label];
                $broken[$ref]=true;continue;
            }
            $n=$stock[$k];
            if(!is_int($n)||$n<0){
                $issues[]=['Tồn âm hoặc sai định dạng',$label];$broken[$ref]=true;
            }
            if(!$uid||!isset($last[$ref])){
                $issues[]=['Thiếu số dư đầu kỳ',$label.' · Đối chiếu tồn cũ.'];continue;
            }
            if(isset($seen[$ref])||($map[$k]['pending']??null)!==($pending[$ref]??0)){
                $issues[]=['Mã mẫu hoặc lượng chờ hoàn không khớp',$label];$broken[$ref]=true;
            }
            $seen[$ref]=true;
            if($last[$ref]!==$n)$drift[]=[$ref,$label,$id,$k,$uid,$n,$last[$ref]];
        }
    }
    foreach($last+$pending as $ref=>$n)if(!isset($seen[$ref])&&($n||!empty($pending[$ref])))
        $issues[]=['Nhật ký mồ côi','Mã mẫu '.substr($ref,-10)];
    foreach($drift as [$ref,$label,$id,$k,$uid,$n,$target]){
        $fix=isset($broken['*'])||isset($broken[$ref])?null:compact('id','k','uid','n','target');
        $issues[]=['Lệch số dư',$label.' · Tồn '.(int)$n.' · Nhật ký '.$target,$fix];
    }
    return $issues;
}
function repairBalance(){
    global $db;
    check(isset($_POST['confirm_fix']),'Cần xác nhận số thực kiểm và nhật ký.');
    $db->beginTransaction();stockWriter();
    foreach(stockAudit() as $issue){
        $fix=$issue[2]??null;
        if(!$fix||!hash_equals(hash('sha256',serialize($fix)),val('fix')))continue;
        ['id'=>$id,'k'=>$k,'uid'=>$uid,'n'=>$n,'target'=>$target]=$fix;
        $stock=metaRow('stock:'.$id,true);
        check(($stock[$k]??null)===$n,'Số dư đã thay đổi.');
        $stock[$k]=$target;
        putMeta('stock:'.$id,$stock);
        stockEvent($id,$uid,$k,$n,$target,'Đối soát theo kiểm đếm đã xác nhận','','',$target);
        logAdmin('Đối soát kho #'.$id.' · '.$n.' → '.$target);
        commitShop();
        $_SESSION['message']='Đã cập nhật số dư và ghi nhật ký.';
        go('/admin/?p=reconcile');
    }
    check(false,'Đề xuất đã thay đổi hoặc không đủ chứng từ. Kiểm tra lại.');
}
function reconcilePage(){
    global $rootAdmin,$db;
    $db->beginTransaction();
    try{$issues=stockAudit();}
    catch(Throwable $e){$issues=[['Không thể đối soát','Kiểm tra cấu trúc dữ liệu và bản sao gần nhất.']];}
    finally{$db->rollBack();}
    echo '<div class="heading"><h1>Đối soát kho</h1><a class="btn" href="/admin/?p=products&amp;manage=stock">Kho hàng</a></div>
      <article class="review-stock"><h2>'.count($issues).' mục cần kiểm tra</h2>
      <p>So sánh tồn, nhật ký và đơn. Với chứng từ thiếu hoặc số liệu chưa rõ, kiểm tra phiếu gốc trước khi xử lý.</p>';
    foreach($issues as $issue){
        [$title,$detail]=$issue;
        echo '<section><div><strong>'.h($title).'</strong><p>'.h($detail).'</p></div>';
        if($rootAdmin&&!empty($issue[2])){
            form('reconcile_stock');hidden('fix',hash('sha256',serialize($issue[2])));
            echo '<label><input type="checkbox" required name="confirm_fix"> Đã kiểm đếm và xác nhận khớp nhật ký</label><button>Cập nhật tồn về '.(int)$issue[2]['target'].'</button></form>';
        }
        echo '</section>';
    }
    echo '</article>';
}
