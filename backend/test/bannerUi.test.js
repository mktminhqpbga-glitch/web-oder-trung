import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { adminId, linkProof, startApp } from './helpers/api.js';

for (const width of [1280,390]) test(`single-file Banner Admin, customer links and image fallback at ${width}px`,{
  skip:!process.env.BROWSER_EXECUTABLE&&'Set BROWSER_EXECUTABLE',timeout:90000,
},async t=>{
  const {base}=await startApp(t,'');
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const owner=await browser.newContext({baseURL:base,viewport:{width,height:900}}),customer=await browser.newContext({baseURL:base,viewport:{width,height:900}});
  const session=await (await owner.request.get('/api/session')).json();
  await owner.request.post('/api/session/link',{data:linkProof(session.link_challenge,undefined,adminId)});
  const operator=await owner.newPage(),page=await customer.newPage(),errors=[];
  for (const tab of [operator,page]) { tab.setDefaultTimeout(15000); tab.on('pageerror',error=>errors.push(error.message)); }
  await operator.goto('/#admin?tab=banners');
  await operator.getByRole('button',{name:'Tạo chủ đề banner mới',exact:true}).waitFor();
  async function createTheme(name,placement) {
    await operator.getByRole('button',{name:'Tạo chủ đề banner mới',exact:true}).click();
    const form=operator.locator('[data-form=new-banner-topic]');
    await form.locator('[name=name]').fill(name);
    await form.locator('[name=style]').fill('Nền ảnh sạch, không chữ');
    await form.locator('[name=placement]').selectOption(placement);
    assert.equal(await form.locator('[name=aspect_ratio]').inputValue(),placement==='hero'?'3:2':'4:1');
    await form.locator('[name=image_count]').fill('1');
    await form.locator('button[type=submit]').click();
    await operator.locator('dialog').waitFor({state:'hidden'});
    const card=operator.locator('article.panel').filter({has:operator.getByRole('heading',{name,exact:true})});
    await card.getByRole('button',{name:'Dùng ảnh này',exact:true}).waitFor();
    assert.match(await card.innerText(),/Đang dùng ảnh dự phòng/);
    assert.match(await card.innerText(),/Chưa thể quét chữ/);
    await card.getByRole('button',{name:'Dùng ảnh này',exact:true}).click();
  }
  await createTheme('Bộ sưu tập cuối tuần','hero');
  let form=operator.locator('[data-form=apply-banner-topic]');
  await form.locator('[name=title]').fill('Chọn cùng MooZ');
  await form.locator('[name=description]').fill('Chọn những món bạn yêu thích, kiểm tra giá rõ ràng và theo dõi đơn thuận tiện.');
  await form.locator('[name=cta_text]').fill('Xem bộ sưu tập');
  await form.locator('[name=action_type]').selectOption('category');
  await form.locator('[name=action_value]').fill('fashion');
  await form.locator('[name=reviewed]').check();
  await form.locator('button[type=submit]').click();
  await operator.locator('dialog').waitFor({state:'hidden'});
  await createTheme('Chủ đề quyền lợi','promo_strip');
  form=operator.locator('[data-form=apply-banner-topic]');
  await form.locator('[name=title]').fill('Quyền lợi khi nhận hàng');
  await form.locator('[name=cta_text]').fill('Xem cam kết');
  await form.locator('[name=action_type]').selectOption('guide');
  await form.locator('[name=reviewed]').check();
  await form.locator('button[type=submit]').click();
  await operator.locator('dialog').waitFor({state:'hidden'});
  const topics=await (await owner.request.get('/api/admin/banner-topics')).json();
  const hero=topics.topics.find(row=>row.name==='Bộ sưu tập cuối tuần');
  const extra=await owner.request.post('/api/admin/banner-topics/'+hero.id+'/apply',{data:{request_id:randomUUID(),image_index:0,reviewed:true,
    settings:{title:'Khám phá phụ kiện',sort_order:90,action_type:'catalog'}}});
  assert.equal(extra.status(),201);
  await page.goto('/#shop');
  await page.getByRole('heading',{name:'Chọn cùng MooZ',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Quyền lợi khi nhận hàng',exact:true}).waitFor();
  assert.equal(await page.locator('.banner-dots button').count(),2);
  await page.locator('.banner-dots button').nth(1).click();
  await page.getByRole('heading',{name:'Khám phá phụ kiện',exact:true}).waitFor();
  await page.locator('.banner-dots button').first().click();
  await page.getByRole('link',{name:'Xem bộ sưu tập',exact:true}).click();
  await page.waitForURL(/#shop\?category=fashion/);
  await page.waitForFunction(()=>document.querySelector('.chip[aria-pressed=true]')?.textContent==='Thời trang');
  await page.getByRole('button',{name:'Tất cả',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.product-card').length===4);
  await page.getByRole('link',{name:/^Xem cam kết/}).click();
  await page.waitForURL(/#guide/);
  await page.getByRole('heading',{name:'Cách thức đặt hàng & Cam kết uy tín',exact:true}).waitFor();
  await page.goto('/#shop');
  await page.locator('.custom-banner').waitFor();
  const before=await page.locator('.custom-banner').boundingBox();
  await page.route('**/media/banners/**',route=>route.abort());
  await page.reload();
  await page.locator('[data-fallback-used]').first().waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-banner-image]')].every(image=>image.hidden||(image.complete&&image.naturalWidth>0)));
  const after=await page.locator('.custom-banner').boundingBox();
  assert.ok(Math.abs(before.height-after.height)<2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if (process.env.BROWSER_ARTIFACT_DIR) {
    await mkdir(process.env.BROWSER_ARTIFACT_DIR,{recursive:true});
    await page.screenshot({path:`${process.env.BROWSER_ARTIFACT_DIR}/banner-customer-${width}.png`,fullPage:true});
    await operator.screenshot({path:`${process.env.BROWSER_ARTIFACT_DIR}/banner-admin-${width}.png`,fullPage:true});
  }
  await page.route('**/api/banners',route=>route.abort());
  await page.reload(); await page.locator('.product-card').first().waitFor();
  assert.equal(await page.locator('.custom-banner').count(),0);
  assert.equal(await page.locator('.product-card').count(),4);
  assert.match(await page.locator('.hero h1').innerText(),/Đặt hàng dễ dàng/);
  const bannerRows=await (await owner.request.get('/api/admin/banners')).json();
  const chosen=bannerRows.banners.find(row=>row.title==='Chọn cùng MooZ');
  await operator.goto('/#admin?tab=banners');
  const card=operator.locator('article.banner-card').filter({has:operator.getByRole('heading',{name:'Chọn cùng MooZ',exact:true})});
  await card.getByRole('button',{name:'Ẩn banner',exact:true}).click();
  await card.getByRole('button',{name:'Bật banner',exact:true}).waitFor();
  const current=await (await owner.request.get('/api/admin/banners')).json();
  assert.equal(current.banners.find(row=>row.id===chosen.id).status,'inactive');
  await card.getByRole('button',{name:'Xóa',exact:true}).click();
  await operator.locator('dialog').getByRole('button',{name:'Xóa banner',exact:true}).click();
  await operator.locator('dialog').waitFor({state:'hidden'});
  assert.ok(!(await (await owner.request.get('/api/banners')).json()).banners.some(row=>row.id===chosen.id));
  assert.deepEqual(errors,[]);
});
