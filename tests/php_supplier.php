<?php
// No shop data required. Run with php tests/php_supplier.php.
define('MOOZ_ROOT',dirname(__DIR__).'/infinity');
require MOOZ_ROOT.'/modules/supplier.php';
$cases=[
    ['Chiều cao tối thiểu 155cm',[],['description'=>'Chiều cao tối thiểu 155cm']],
    ['MOQ 2, Shop: Áo khoác, Ship nội địa: 3 CNY',[],['moq'=>'2','freight'=>'3 CNY','shop'=>'Áo khoác','description'=>'']],
    ['Vải mềm | MOQ: 3 cái | Shop nguồn: Sen | Ship nội địa: 0',[],['moq'=>'3','freight'=>'0','shop'=>'Sen','description'=>'Vải mềm']],
    ['Tối thiểu 4 chiếc',['moq'=>'7'],['moq'=>'7','description'=>'']],
    ['Số lượng tối thiểu 5 chiếc',[],['moq'=>'5','description'=>'']],
    ['起批量：6件 | 运费：2.50元 | 店铺：Sen',[],['moq'=>'6','freight'=>'2.50元','shop'=>'Sen','description'=>'']],
];
foreach($cases as [$text,$facts,$expected]){
    $result=splitSupplier($text,$facts);
    if($result!=$expected)throw new RuntimeException(json_encode($result,JSON_UNESCAPED_UNICODE));
}
if(!mediaUrl('https://cbu01.alicdn.com/img/a.jpg?x=1&y=2')||mediaUrl('https://detail.1688.com/offer/123.html')
    ||mediaUrl('https://user@example.com/a.jpg')||mediaUrl('javascript:alert(1)'))throw new RuntimeException('Media validation failed');
echo "PASS six supplier descriptions and four URL checks\n";
