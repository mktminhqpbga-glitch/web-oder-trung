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
foreach([
    'https://detail.1688.com/offer/16.html?spm=x'=>'1688:16',
    'https://m.1688.com/offer/16.html'=>'1688:16',
    'https://m.1688.com/offer/16.htm'=>'1688:16',
    'https://m.1688.com/offer/offer_detail.html?spm=x&amp;offerId=16'=>'1688:16',
    'https://m.1688.com/offer/offer_detail.htm?offerId=16&offerId=17'=>'',
    'https://item.taobao.com/item.htm?id=1&id=2'=>'',
    'https://item.taobao.com/item.htm?id=1&id%5B%5D=2'=>'',
    'https://item.taobao.com/item.htm?id=16&spm=x'=>'taobao:16',
    'https://detail.m.tmall.com/item.htm?id=16'=>'tmall:16',
    'https://detail.1688.com.example.org/offer/16.html'=>'',
    'https://m.1688.com/offer/16.html/other'=>'',
    'https://h5.m.taobao.com/awp/core/detail.htm?id[]=16'=>'',
    'https://item.taobao.com/item.htm?id=abc'=>''
] as $url=>$identity){
    if(listingIdentity($url)!==$identity)throw new RuntimeException('Wrong item identity');
}
if(!sampleBanner('TEST 02')||!sampleTitle('TEST/Balo')||!sampleTitle('TEST')||sampleTitle('Balo đi học')||!sampleBanner('TEST/Balo'))
    throw new RuntimeException('Unexpected sample classification');
echo "PASS thirteen item identity cases and five sample classifications\n";
foreach(['https://via.placeholder.com/150','https://placehold.co/300x200','https://picsum.photos/200','https://img.example.com/placeholder.webp'] as $image){
    if(mediaUrl($image))throw new RuntimeException('Sample image accepted');
}
echo "PASS four placeholder URL cases\n";
