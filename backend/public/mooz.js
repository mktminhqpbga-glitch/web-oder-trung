'use strict';

function gallery(product) {
  const urls = photoUrls(product);
  for (const sku of product.skus ?? []) {
    const image = safePic(sku?.image);
    if (image && !urls.includes(image)) urls.push(image);
  }
  if (!urls.length) return '<p class="muted">Chưa có ảnh từ nguồn.</p>';
  return '<div class="gallery"><button type="button" data-action="zoom" aria-label="Phóng to"><img src="' +
    enc(urls[0]) + '" referrerpolicy="no-referrer" alt="' + enc(productLabel(product)) + '"></button><div class="thumbs">' +
    urls.map((url,i) => '<button type="button" data-action="thumbnail"><img alt="Ảnh ' + (i+1) +
      '" referrerpolicy="no-referrer" src="' + enc(url) + '"></button>').join('') + '</div></div>';
}

function schedule(order) {
  const stage = ['pending','ordered','warehouse','shipping','delivered','completed'].indexOf(order.fulfillment_status);
  const events = [
    ['Đã đặt', true], ['Xác nhận cọc', order.plan === 'deposit' && order.due_vnd > 0 && !order.due_now_vnd && !order.refunded_amount_vnd],
    ['Shop đã đặt', stage >= 1], ['Hàng về kho', Boolean(order.warehouse_at)], ['Đang giao', stage >= 3], ['Đã giao', stage >= 4],
  ];
  if (order.plan !== 'deposit') events.splice(1,1);
  return '<ol class="timeline">' + events.map(([name,done]) => '<li class="' + (done ? 'done' : '') + '">' +
    (done ? '✓ ' : '○ ') + name + '</li>').join('') + '</ol>' +
    '<p>Trung Quốc → Việt Nam ' + money(order.china_shipping_vnd) + ' · Kho → khách ' + money(order.local_shipping_vnd) + '</p>' +
    (order.plan === 'deposit' ? '<p>Đặt cọc ' + money(order.due_vnd) + ' · Cần trả ngay ' + money(order.due_now_vnd) + '</p>' : '');
}

function planFields(cart) {
  return select('plan','Chọn mức thanh toán',[['full','Trả đủ'],['deposit','Đặt cọc ' + cart.deposit_percent + '%']],'full') +
    '<small>Cọc tối thiểu với đơn mua hộ ' + money(cart.minimum_deposit_vnd) + '. Cọc tối đa bằng tổng đơn.</small>' +
    '<output id="due">' + planText(cart,'full') + '</output>';
}
function planText(cart,plan) {
  const now = plan === 'deposit' ? cart.deposit_vnd : cart.total_vnd;
  return 'Cần trả ngay ' + money(now) + ' · Còn lại ' + money(cart.total_vnd - now);
}

async function settingsPanel() {
  const [ai,{rates}] = await Promise.all([api('ai'),api('shopInfo')]);
  return '<div class="panel stack"><h3>Giá và vận chuyển</h3>' +
    form('rates', fields(rates,[['exchange_rate','Tỷ giá áp dụng'],['service_fee_percent','Phí dịch vụ (%)'],
      ['deposit_percent','Cọc (%)'],['minimum_deposit_vnd','Cọc tối thiểu order hộ (₫)'],
      ['china_shipping_vnd','Trung Quốc → Việt Nam (₫)'],['local_shipping_vnd','Kho → khách (₫)']]
      .map(([key,title]) => [key,title,'number'])).replaceAll('type="number"', 'type="number" min="0" step="any" required') +
      submit('Lưu mức áp dụng')) + button('reference','Xem tỷ giá tham khảo') + '<output id="reference"></output></div>' +
    '<div class="panel stack"><h3>Cài đặt AI</h3><p>' + (ai.configured ? 'Đã cấu hình' : 'Chưa cấu hình') +
    ' · Thay đổi tại đây chỉ có hiệu lực tới khi khởi động lại.</p>' +
    form('ai',fields(ai,[['url','Địa chỉ API','url'],['model','Model']]) +
      '<label class="field">API key<input type="password" name="key" autocomplete="off" placeholder="' +
      (ai.configured ? '••••••••' : 'Chưa cấu hình') + '"></label>' +
      check('translate','Việt hóa nháp',ai.tasks.translate) + check('describe','Viết mô tả',ai.tasks.describe) +
      check('images','Đọc và dịch chữ trên ảnh',ai.tasks.images) + submit('Lưu AI')) +
    button('test-ai','Kiểm tra kết nối') + '</div>';
}

async function inboxPanel() {
  const {links} = await api('inbox');
  return '<section class="panel stack"><h3>Nhập từ extension hoặc nhập tay</h3>' +
    form('paste','<label class="field">JSON sản phẩm<textarea name="json" required rows="6" placeholder="Dán gói JSON từ 1688"></textarea></label>' +
      submit('Xếp hàng Việt hóa')) + '<h3>Link khách gửi</h3>' +
    links.map(link => '<div class="stack"><strong>' + enc(link.title_vi || 'Chờ lấy thông tin') +
      '</strong><small>' + enc(link.source_url) + '</small>' +
      (link.id ? button('admin-queue','Tạo nháp',link.id) : button('manual-link','Nhập tay',link.source_url)) + '</div>').join('') +
    '</section>';
}

function draftDetails(d) {
  return '<small>' + enc(d.source_url) + ' · ' + cny(d.price_cny) + '</small>' +
    '<p>' + enc(d.description_vi || d.description_cn) + '</p><small>' + enc(JSON.stringify(d.skus_vi_json ?? d.skus_json)) + '</small>' +
    '<div class="thumbs">' + (d.images_json ?? []).filter(safePic).map(url => '<img referrerpolicy="no-referrer" alt="Ảnh nguồn" src="' +
      enc(url) + '">').join('') + '</div>' + (d.image_cn_warnings_json ?? []).map(w => enc(w.translation || w.text)).join(' ') +
    (d.has_remaining_chinese ? '<b>Còn chữ Hán</b>' : '') +
    (d.draft_status === 'review' ?
      (d.product_id ? button('approve','Duyệt và giữ quyền hiển thị cũ',d.id) +
        button('publish-catalog','Duyệt và đưa lên danh mục công khai',d.id) :
        button('approve','Duyệt bản dịch và xuất bản',d.id)) : '');
}

async function inspectionPhoto(file) {
  if (!file?.size) throw new Error('Cần ảnh minh chứng khi báo thiếu, lỗi hoặc đổi hàng.');
  if (file.size > 1000000) throw new Error('Ảnh tối đa 1 MB.');
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}

function initMooz() {
  Object.assign(endpoints, {rates:'/admin/rates',ai:'/admin/ai',testAi:'/admin/ai/test',reference:'/admin/reference-rate',
    approve:'/drafts/:id/approve',inbox:'/admin/inbox'});
  Object.assign(actions, {
    'variant-add': (_,node) => {
      node.form.dataset.variantsChanged = '1';
      node.closest('.variant-editor').querySelector('.variant-list').insertAdjacentHTML('beforeend',variantRow());
    },
    'variant-remove': (_,node) => {
      node.form.dataset.variantsChanged = '1';
      node.closest('[data-variant]').remove();
    },
    hamburger: (_,node) => node.setAttribute('aria-expanded',String($('.menu').classList.toggle('expanded'))),
    detail: ({id}) => routeTo('detail',state.page === 'links' ? {id,from:'links'} : {id}),
    thumbnail: (_,node) => { node.closest('.gallery').querySelector('button img').src = node.querySelector('img').src; },
    zoom: (_,node) => {
      const image = node.querySelector('img');
      if (dialog.open) {
        image.classList.toggle('magnified');
        return;
      }
      showDialog(image.alt, '<img class="zoom" data-action="close" referrerpolicy="no-referrer" src="' + enc(image.src) + '">');
    },
    approve: async ({id}) => { await api('approve',{id,method:'POST'}); await render(); notify('Đã duyệt bản dịch.'); },
    'publish-catalog': async ({id}) => {
      if (!confirm('Đăng công khai thông tin và đường dẫn sản phẩm này?')) return;
      await api('approve',{id,method:'POST',data:{publish_catalog:true}});
      await render(); notify('Đã đăng sản phẩm.');
    },
    'manual-link': ({id}) => {
      const box = $('[name=json]');
      box.value = JSON.stringify({source_url:id,title_cn:'',price_cny:null,description_cn:'',skus:[],images:[]},null,2);
      box.focus();
    },
    'test-ai': async () => { await api('testAi',{method:'POST'}); notify('Kết nối AI thành công.'); },
    reference: async () => {
      const row = await api('reference');
      $('#reference').textContent = row.rate + ' VND/CNY · ' + row.source + ' · ' + date(row.updated) + ' · Chỉ tham khảo';
    },
    download: ({id},node) => {
      const link = document.createElement('a');
      const qr = node.closest('.label-qr').querySelector('canvas');
      if (!qr) throw new Error('Không thể tạo nhãn QR.');
      const label = document.createElement('canvas');
      label.width = 600;
      label.height = 700;
      const ctx = label.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0,0,600,700);
      ctx.fillStyle = 'black';
      ctx.textAlign = 'center';
      ctx.font = 'bold 32px Arial';
      ctx.fillText('MooZ · ' + id,300,60,560);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qr,20,80,560,560);
      ctx.font = '26px Arial';
      ctx.fillText('Kiểm hàng và bảo hành',300,660);
      link.href = label.toDataURL();
      link.download = 'MooZ-' + id + '.png';
      link.click();
    },
  });
  Object.assign(forms,{
    rates: async values => {
      await api('rates',{method:'PUT',data:Object.fromEntries(Object.entries(values).map(([k,v]) => [k,Number(v)]))});
      state.info = await api('shopInfo'); await render(); notify('Đã lưu giá và phí.');
    },
    ai: async ({url,model,key,translate,describe,images}) => {
      await api('ai',{method:'PUT',data:{url,model,key,tasks:{translate:!!translate,describe:!!describe,images:!!images}}});
      await render(); notify('Đã lưu cài đặt AI.');
    },
    paste: async ({json}) => {
      let parsed;
      try { parsed = JSON.parse(json); } catch { throw new Error('JSON không hợp lệ.'); }
      const result = await api('queue',{method:'POST',data:{force:true,items:Array.isArray(parsed) ? parsed : [parsed]}});
      await render(); notify('Đã xếp hàng ' + result.drafts.length + ' bản nháp.');
    },
  });
  document.addEventListener('input',event => {
    if (event.target.closest('.variant-editor')) event.target.form.dataset.variantsChanged = '1';
    if (event.target.name === 'quantity') showVariantPrice(event.target);
  });
  document.addEventListener('change',event => {
    if (event.target.name === 'sku_name') showVariantPrice(event.target);
    const field = event.target;
    if (field.name === 'plan') $('#due').textContent = planText(state.cart,field.value);
    if (field.name !== 'sku_name') return;
    const product = state.products.get(field.form.dataset.id);
    const skus = product.skus_vi_json?.length ? product.skus_vi_json : product.skus;
    const selected = skus?.find(s => (s?.name ?? s?.sku_name ?? s?.title) === field.value);
    const url = safePic(selected?.image);
    const image = field.closest('.product-view')?.querySelector('.gallery button img');
    if (url && image) image.src = url;
  });
  $('.menu').addEventListener('click',event => {
    if (event.target.closest('a')) {
      $('.menu').classList.remove('expanded');
      $('#hamburger').setAttribute('aria-expanded','false');
    }
  });
}

function variantEditor(product) {
  const rows = product.skus_vi_json?.length ? product.skus_vi_json : product.skus ?? [];
  return '<details class="variant-editor"><summary>Phân loại và giá theo số lượng</summary>' +
    '<p>Để trống giá để dùng giá chung. Bậc giá theo từng mẫu, ví dụ 5:28, 10:25 nghĩa là từ 5 món giá 28 CNY, từ 10 món giá 25 CNY.</p>' +
    '<div class="stack variant-list">' + rows.map(variantRow).join('') + '</div>' +
    button('variant-add','Thêm mẫu') + '</details>';
}

function variantRow(sku={}) {
  const original = typeof sku === 'string' ? {name:sku} : sku || {};
  const name = original.name ?? original.sku_name ?? original.title ?? '';
  const tiers = (original.tiers ?? []).map(t => t.min_quantity + ':' + t.price_cny).join(', ');
  return '<fieldset class="cols" data-variant="' + enc(JSON.stringify(original)) + '">' +
    '<label class="field">Tên mẫu<input data-key="name" maxlength="250" value="' + enc(name) + '"></label>' +
    '<label class="field">Giá CNY<input data-key="price" type="number" step=".01" min=".01" value="' + enc(original.price_cny ?? '') + '"></label>' +
    '<label class="field">Mua tối thiểu<input type="number" min="1" data-key="min" value="' + enc(original.min_quantity ?? '') + '"></label>' +
    '<label class="field">Bậc số lượng và giá<input data-key="tiers" value="' + enc(tiers) + '"></label>' +
    '<label class="field span">Ảnh mẫu (HTTPS AliCDN)<input data-key="image" type="url" value="' + enc(original.image ?? '') + '"></label>' +
    button('variant-remove','Xóa mẫu') + '</fieldset>';
}

function editedVariants(node) {
  return [...node.querySelectorAll('[data-variant]')].map(row => {
    const read = key => row.querySelector('[data-key="' + key + '"]').value.trim();
    const sku = JSON.parse(row.dataset.variant);
    sku.name = read('name');
    if (!sku.name) throw new Error('Hãy nhập tên cho từng mẫu.');
    if (read('image') && !safePic(read('image'))) throw new Error('Ảnh mẫu cần dùng HTTPS AliCDN.');
    for (const key of ['price_cny','min_quantity','image','tiers']) delete sku[key];
    if (read('image')) sku.image = read('image');
    if (read('price')) sku.price_cny = Number(read('price'));
    if (read('min')) sku.min_quantity = Number(read('min'));
    if (read('tiers')) sku.tiers = read('tiers').split(',').map(part => {
      const match = part.match(/^\s*(\d+)\s*:\s*(\d+(?:\.\d{1,2})?)\s*$/);
      if (!match) throw new Error('Mỗi bậc cần có dạng 5:28, 10:25.');
      return {min_quantity:Number(match[1]),price_cny:Number(match[2])};
    });
    return sku;
  });
}

function priceRange(product, field, format) {
  const rows = (product.variant_prices ?? []).flatMap(row => [row, ...row.tiers]);
  if (!rows.length) return format(product[field]);
  const amounts = rows.map(row => Number(row[field]));
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return low === high ? format(low) : format(low) + ' – ' + format(high);
}

function showVariantPrice(control) {
  const form = control.form;
  if (form?.dataset.form !== 'add-cart') return;
  const product = state.products.get(form.dataset.id);
  const selected = product.variant_prices.find(row => row.name === form.elements.sku_name.value);
  const quantity = form.elements.quantity;
  const min = selected?.min_quantity ?? 1;
  quantity.min = min;
  if (control.name === 'sku_name' && Number(quantity.value) < min) quantity.value = min;
  const price = selected?.tiers.findLast(row => row.min_quantity <= Number(quantity.value)) ?? selected ?? product;
  const view = form.closest('.product-view');
  view.querySelector('[data-unit-price]').textContent = selected ? money(price.total_vnd) : priceRange(product, 'total_vnd', money);
  view.querySelector('[data-cny]').textContent = selected ? cny(price.price_cny) : priceRange(product, 'price_cny', cny);
  view.querySelector('[data-fee]').textContent = selected ? money(price.service_fee_vnd) : priceRange(product, 'service_fee_vnd', money);
  view.querySelector('[data-tiers]').textContent = selected ?
    ['Tối thiểu ' + min + ' món', ...selected.tiers.map(row => 'Từ ' + row.min_quantity + ' món ' + money(row.total_vnd) + '/món')].join(' · ') : '';
}

async function adminUpdates() {
  const data = await api('updates');
  return '<section class="panel stack"><h2>Tải cập nhật</h2><p>' + enc(data.repo) + ' · Nhánh ' +
    enc(data.branch) + '</p><p>Bản đang chạy <b>' + enc(data.current?.slice(0,12) || 'Chưa có mã phiên bản') +
    '</b></p><p class="muted">' + (data.enabled ? 'Render đã bật cập nhật. Sao lưu cơ sở dữ liệu trước khi đổi bản.' :
    'Chế độ tải ZIP. Chưa bật cài trực tiếp trên hosting.') + '</p>' +
    '<div>' + button('checkUpdates','Kiểm tra phiên bản','','',true) +
    '</div><div id="update-result" class="stack" aria-live="polite"></div></section>';
}

async function checkUpdates() {
  const box = document.querySelector('#update-result');
  box.textContent = 'Đang kiểm tra…';
  try {
    const data = await api('checkUpdates');
    const same = data.latest === data.current;
    let html = '<h3>' + (same ? 'Đang dùng bản mới nhất' : 'Bản trên GitHub') + ' · ' +
      enc(data.latest.slice(0,12)) + '</h3><p>' + enc(data.message) +
      '</p><div class="row"><a class="btn" href="' + enc(data.download) + '" rel="noreferrer">Tải mã nguồn ZIP</a>';
    if (data.ready && !same) html += button('installUpdate','Cài bản mới',data.latest,data.current,true);
    if (data.ready && data.previous) html += button('rollbackUpdate','Quay lại ' + data.previous.slice(0,12),data.previous,data.current);
    html += '</div>';
    if (data.enabled && !data.ready) html += '<p>Hosting đang xử lý hoặc bản đang chạy chưa khớp. Kiểm tra lại sau.</p>';
    if (data.history.length) html += '<h3>Lịch sử Render</h3>' + data.history.slice(0,6).map(row =>
      '<div class="list-row"><b>' + enc(row.commit?.slice(0,12)) + '</b> ' + enc(row.status) + ' · ' + enc(row.created) + '</div>').join('');
    box.innerHTML = html;
  } catch (error) { box.textContent = error.message; }
}

async function installUpdate({id,sub}, rollback) {
  const box = document.querySelector('#update-result');
  if (!confirm((rollback ? 'Quay lại ' : 'Cài bản ') + id.slice(0,12) +
      '? Web có thể khởi động lại. Thao tác này không khôi phục dữ liệu. Chỉ tiếp tục khi đã sao lưu và kiểm tra tương thích.')) return;
  box.textContent = 'Đang gửi yêu cầu…';
  try {
    const task = await api('updates',{method:'POST',data:{action:rollback ? 'rollback' : 'install',from:sub,target:id}});
    box.textContent = 'Render đã nhận yêu cầu ' + task.id + '. Kiểm tra lại sau vài phút và tải lại trang để xác nhận bản đang chạy.';
  } catch (error) { box.textContent = error.message; }
}
