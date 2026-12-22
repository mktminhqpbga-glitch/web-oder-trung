// Only the active tab's visible product DOM. No cookies, storage, requests or page scripts.
function extractProduct() {
  if (location.hostname !== 'detail.1688.com' || !/^\/offer\/\d+\.html$/.test(location.pathname)) {
    return {error:'Mở trang chi tiết sản phẩm trên detail.1688.com.'};
  }
  const text = el => (el?.innerText || el?.content || '').trim();
  const all = selector => [...document.querySelectorAll(selector)];
  function image(el) {
    const value = el?.dataset.src || el?.dataset.lazyload || el?.currentSrc || el?.src;
    if (!value) return null;
    const url = URL.parse(value, location.href);
    if (!url || !/(^|\.)alicdn\.com$/.test(url.hostname) || !/^https?:$/.test(url.protocol) ||
        url.username || url.password || url.port) return null;
    url.protocol = 'https:';
    return url.href;
  }
  const title = text(document.querySelector('h1,.title-text,[class*="offer-title"],meta[property="og:title"]'));
  const prices = text(document.querySelector('[itemprop="price"],.price-text,.price-value,[class*="priceText"]'))
    .replaceAll(',', '').match(/\d+(?:\.\d+)?/g);
  const price = prices?.length === 1 && Number(prices[0]) > 0 ? Number(prices[0]) : null;
  const images = [...new Set(all('[class*="gallery"] img,[class*="detail"] img,.mod-img img,[class*="preview"] img')
    .map(image).filter(Boolean))].slice(0,20);
  const skus = all('[data-sku-id],.sku-item,.prop-item,[class*="skuItem"]').map(el => {
    const img = el.querySelector('img');
    return {name: el.title || text(el) || img?.alt, image:image(img)};
  }).filter(s => s.name).slice(0,100);
  const specs = all('.attributes tr,.attribute-item,[class*="attributeItem"]').map(text).filter(Boolean);
  return {source_url:location.origin + location.pathname,title_cn:title,price_cny:price,images,skus,specs,
    description_cn:text(document.querySelector('.detail-description,[itemprop="description"]'))};
}
