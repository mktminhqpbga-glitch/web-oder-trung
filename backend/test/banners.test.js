import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import pg from 'pg';
import sharp from 'sharp';
import { adminId, browser, linkProof, startApp } from './helpers/api.js';
import { publicImageAddress, remoteBannerURL, storeBannerImage, verifyStoredBannerImage } from '../src/services/bannerMedia.js';
import { validateUpdateMigration } from '../src/services/systemUpdateMigrations.js';
import { withCommerce } from '../src/services/commerceStore.js';
import { claimBannerTopic, createBannerTopic, finishBannerTopic, getBannerTopic, retryBannerTopic } from '../src/services/bannerService.js';

async function waitTopic(admin,id,states=['ready','applied','failed']) {
  for (let i=0;i<160;i+=1) {
    const {topic}=await admin.get('/api/admin/banner-topics/'+id);
    if (states.includes(topic.status)) return topic;
    await delay(75);
  }
  assert.fail('Banner job did not finish: '+JSON.stringify(await admin.get('/api/admin/banner-topics/'+id)));
}
async function gateway(t) {
  const image=await sharp({create:{width:1536,height:1024,channels:3,background:'#ceb0a0'}}).png().toBuffer();
  const state={mode:'clear',calls:0,hold:null,started:null};
  const server=createServer(async (req,res)=>{
    let raw=''; for await (const chunk of req) raw+=chunk;
    const input=JSON.parse(raw); res.setHeader('Content-Type','application/json');
    if (req.url==='/images') {
      state.calls+=1; const mode=state.mode;
      assert.match(input.prompt,/NO TEXT, NO LETTERS/);
      assert.equal(req.headers.authorization,'Bearer image-fixture');
      state.started?.resolve();
      if (state.hold) await state.hold.promise;
      res.end(JSON.stringify({data:Array.from({length:input.n},()=>({b64_json:(mode==='bad'?Buffer.from('not an image'):image).toString('base64')}))}));
    } else {
      const content={readable:state.mode!=='unknown',text:state.mode==='contains'?'中文促销':''};
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}]}));
    }
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  t.after(()=>{
    state.hold?.resolve(); server.closeAllConnections();
    return new Promise(resolve=>server.close(resolve));
  });
  return {...state,state,base:'http://127.0.0.1:'+server.address().port};
}
const topicInput=(name,extra={})=>({request_id:randomUUID(),name,style:'Nền kem, ảnh minh họa sạch không chữ',placement:'hero',aspect_ratio:'3:2',image_count:1,...extra});

for (const [mode,database] of [['memory',''],['PostgreSQL',process.env.BANNER_TEST_DATABASE_URL]]) {
  test(`banner settings, AI jobs, review, auto-update races and failure boundaries (${mode})`,{
    skip:database===undefined?'Set BANNER_TEST_DATABASE_URL to a separate seeded database':false,timeout:90000,
  },async t=>{
    const media=await mkdtemp(join(tmpdir(),'mooz-banner-flow-'));
    const fallback=await startApp(t,database,{env:{BANNER_MEDIA_DIR:media}});
    const fallbackAdmin=browser(fallback.base);
    await fallbackAdmin.post('/api/session/link',linkProof((await fallbackAdmin.get('/api/session')).link_challenge,undefined,adminId));
    let fallbackImage;
    await t.test('missing image gateway produces an explicit draft-only fallback without blocking the request',async()=>{
      const input=topicInput('Chủ đề dự phòng',{image_count:2});
      const first=await fallbackAdmin.post('/api/admin/banner-topics',input,202);
      const replay=await fallbackAdmin.post('/api/admin/banner-topics',input);
      assert.equal(replay.replayed,true); assert.equal(replay.topic.id,first.topic.id);
      await fallbackAdmin.post('/api/admin/banner-topics',{...input,name:'Khác nội dung'},409);
      const ready=await waitTopic(fallbackAdmin,first.topic.id);
      assert.equal(ready.fallback_used,true); assert.equal(ready.status,'ready'); assert.equal(ready.images_json.length,2);
      assert.equal(ready.images_json[0].image_text_status,'needs_review');
      assert.equal(ready.images_json[0].fallback_reason,'AI_IMAGE_NOT_CONFIGURED');
      fallbackImage=ready.images_json[0].image_url;
      assert.ok(!(await fallbackAdmin.get('/api/banners')).banners.some(row=>row.image_url===fallbackImage));
    });
    await fallback.stop();
    const ai=await gateway(t);
    const app=await startApp(t,database,{env:{BANNER_MEDIA_DIR:media,AI_IMAGE_API_URL:ai.base+'/images',AI_IMAGE_API_KEY:'image-fixture',
      AI_API_URL:ai.base+'/vision',AI_API_KEY:'vision-fixture',AI_MODEL:'vision'}});
    t.after(()=>rm(media,{recursive:true,force:true}));
    const admin=browser(app.base,fallbackAdmin.cookie),guest=browser(app.base);
    let banner,clearTopic;
    const db=database?new pg.Client({connectionString:database}):null;
    if (db) { await db.connect(); t.after(()=>db.end()); }
    const ledger=async()=>db?JSON.stringify((await db.query(`SELECT
      (SELECT jsonb_agg(o ORDER BY id) FROM orders o) AS orders,
      (SELECT jsonb_agg(p ORDER BY id) FROM payments p) AS payments,
      (SELECT jsonb_agg(jsonb_build_object('id',id,'wallet',wallet_balance) ORDER BY id) FROM users) AS wallets`)).rows):null;
    const beforeLedger=await ledger();
    await t.test('Admin authorization, image review, safe actions, scheduling and strict per-banner settings',async()=>{
      const id=randomUUID();
      for (const path of ['/api/admin/banners','/api/admin/banner-topics','/api/admin/banner-topics/'+id]) await guest.get(path,403);
      await guest.post('/api/admin/banners',{title:'Không được'},403);
      await guest.post('/api/admin/banner-topics',topicInput('Không được'),403);
      await admin.post('/api/admin/banners',{title:'Không có ảnh',status:'active',reviewed:true},400);
      await admin.post('/api/admin/banners',{title:'x'.repeat(61)},400);
      await admin.post('/api/admin/banners',{title:'Khung sai',placement:'constructor'},400);
      await admin.post('/api/admin/banner-topics',{name:'Khung sai',placement:'toString',image_count:1},400);
      await admin.post('/api/admin/banners/reorder',{items:[null]},400);
      await admin.post('/api/admin/banners',{title:'中文标题'},400);
      await admin.post('/api/admin/banners',{title:'Không an toàn',action_type:'internal',action_value:'javascript:alert(1)'},400);
      await admin.post('/api/admin/banners',{title:'Không an toàn',action_type:'internal',action_value:'#admin'},400);
      await admin.post('/api/admin/banners',{title:'Sai thời gian',starts_at:'2026-12-01T00:00:00Z',ends_at:'2026-11-01T00:00:00Z'},400);
      await admin.post('/api/admin/banners',{title:'Không có ảnh',image_url:'/media/banners/'+'0'.repeat(64)+'.webp'},400);
      for (const url of ['http://img.alicdn.com/a.png','https://127.0.0.1/a.png','https://alicdn.com.evil.test/a.png']) {
        await admin.post('/api/admin/banners',{title:'URL bị chặn',image_url:url},400);
      }
      await admin.post('/api/admin/banners',{title:'Cần duyệt',image_url:fallbackImage,status:'active'},400);
      banner=(await admin.post('/api/admin/banners',{title:'MooZ thử nghiệm',label:'Khám phá',description:'Chữ HTML chuẩn',
        cta_text:'Xem danh mục',image_url:fallbackImage,status:'active',reviewed:true,allow_auto_update:true,
        action_type:'category',action_value:'fashion',sort_order:5},201)).banner;
      const publicRow=(await guest.get('/api/banners')).banners.find(row=>row.id===banner.id);
      await guest.get('/api/banners?placement=wrong',400);
      assert.ok((await guest.get('/api/banners?placement=hero')).banners.every(row=>row.placement==='hero'));
      assert.equal(publicRow.target,'#shop?category=fashion'); assert.equal(publicRow.source_image_url,undefined);
      const response=await fetch(app.base+publicRow.image_url);
      assert.equal(response.status,200); assert.match(response.headers.get('Content-Type'),/image\/webp/);
      assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
      const expired=(await admin.post('/api/admin/banners',{title:'Hết hạn',image_url:fallbackImage,status:'active',reviewed:true,
        starts_at:'2020-01-01T00:00:00Z',ends_at:'2020-02-01T00:00:00Z'},201)).banner;
      assert.ok(!(await guest.get('/api/banners')).banners.some(row=>row.id===expired.id));
      await admin.patch('/api/admin/banners/'+expired.id,{expected_version:expired.version,title:'Hết hạn vẫn chỉnh được'});
    });
    await t.test('generation is asynchronous; a reviewed variant applies once and leaves copy as HTML settings',async()=>{
      ai.state.mode='clear'; ai.state.hold=Promise.withResolvers(); ai.state.started=Promise.withResolvers();
      const queued=await admin.post('/api/admin/banner-topics',topicInput('Bộ ảnh mùa hè',{image_count:2}),202);
      await ai.state.started.promise;
      assert.equal((await admin.get('/api/admin/banner-topics/'+queued.topic.id)).topic.status,'processing');
      await guest.get('/api/cart');
      ai.state.hold.resolve(); ai.state.hold=null;
      clearTopic=await waitTopic(admin,queued.topic.id);
      assert.equal(clearTopic.images_json[0].image_text_status,'clear'); assert.equal(clearTopic.fallback_used,false);
      const payload={request_id:randomUUID(),image_index:0,reviewed:true,settings:{title:'Ưu đãi mùa hè',action_type:'guide',placement:'hero',sort_order:1}};
      await admin.post('/api/admin/banner-topics/'+clearTopic.id+'/apply',{...payload,reviewed:false},400);
      const applied=await admin.post('/api/admin/banner-topics/'+clearTopic.id+'/apply',payload,201);
      assert.equal(applied.banner.status,'active'); assert.equal(applied.banner.title,'Ưu đãi mùa hè');
      const replay=await admin.post('/api/admin/banner-topics/'+clearTopic.id+'/apply',payload);
      assert.equal(replay.replayed,true); assert.equal(replay.banner.id,applied.banner.id);
      await admin.post('/api/admin/banner-topics/'+clearTopic.id+'/apply',{...payload,image_index:1},409);
      assert.equal((await guest.get('/api/banners')).banners[0].id,applied.banner.id);
    });
    await t.test('only clean, uncropped AI images update an opted-in active banner; copy and action stay unchanged',async()=>{
      ai.state.mode='clear';
      const original={...banner};
      const queued=await admin.post('/api/admin/banner-topics',topicInput('Tự đổi ảnh',{auto_apply:true,target_banner_id:banner.id}),202);
      const result=await waitTopic(admin,queued.topic.id);
      assert.equal(result.status,'applied');
      banner=(await admin.get('/api/admin/banners')).banners.find(row=>row.id===banner.id);
      assert.equal(banner.version,original.version+1); assert.equal(banner.title,original.title);
      assert.equal(banner.description,original.description); assert.equal(banner.action_value,original.action_value);
      assert.equal(banner.image_url,result.images_json[0].image_url);
    });
    await t.test('detected writing and unreadable OCR both require review and cannot auto-publish',async()=>{
      for (const mode of ['contains','unknown']) {
        ai.state.mode=mode;
        const version=banner.version;
        const queued=await admin.post('/api/admin/banner-topics',topicInput('Kiểm tra chữ '+mode,{auto_apply:true,target_banner_id:banner.id}),202);
        const result=await waitTopic(admin,queued.topic.id);
        assert.equal(result.status,'ready'); assert.equal(result.last_error_code,'IMAGE_NEEDS_MANUAL_REVIEW');
        assert.equal(result.images_json[0].image_text_status,mode==='contains'?'contains_text':'needs_review');
        assert.equal((await admin.get('/api/admin/banners')).banners.find(row=>row.id===banner.id).version,version);
      }
    });
    await t.test('Admin changes during generation invalidate automatic replacement instead of overwriting settings',async()=>{
      ai.state.mode='clear'; ai.state.hold=Promise.withResolvers(); ai.state.started=Promise.withResolvers();
      const queued=await admin.post('/api/admin/banner-topics',topicInput('Đua với chỉnh sửa',{auto_apply:true,target_banner_id:banner.id}),202);
      await ai.state.started.promise;
      banner=(await admin.patch('/api/admin/banners/'+banner.id,{expected_version:banner.version,allow_auto_update:false,title:'Admin vừa sửa'})).banner;
      ai.state.hold.resolve(); ai.state.hold=null;
      const result=await waitTopic(admin,queued.topic.id);
      assert.equal(result.status,'ready'); assert.equal(result.last_error_code,'BANNER_CHANGED_OR_AUTO_DISABLED');
      const saved=(await admin.get('/api/admin/banners')).banners.find(row=>row.id===banner.id);
      assert.equal(saved.version,banner.version); assert.equal(saved.title,'Admin vừa sửa');
    });
    await t.test('invalid image retries stop after two attempts with a clear task error',async()=>{
      ai.state.mode='bad'; const calls=ai.state.calls;
      const queued=await admin.post('/api/admin/banner-topics',topicInput('Ảnh hỏng'),202);
      const retry=await waitTopic(admin,queued.topic.id,['retry_queued','failed']);
      assert.equal(retry.attempt_count,1); assert.equal(retry.status,'retry_queued');
      await admin.post('/api/admin/banner-topics/'+queued.topic.id+'/retry',{},202);
      const failed=await waitTopic(admin,queued.topic.id);
      assert.equal(failed.status,'failed'); assert.equal(failed.attempt_count,2);
      assert.equal(failed.last_error_code,'BANNER_MAX_ATTEMPTS_EXCEEDED'); assert.equal(ai.state.calls-calls,2);
      await admin.post('/api/admin/banner-topics/'+queued.topic.id+'/retry',{},409);
      await admin.post('/api/admin/banner-topics',topicInput('Quá số lượng',{image_count:5}),400);
    });
    await t.test('cropped promo images require manual review and custom-link banners follow the shop switch',async()=>{
      ai.state.mode='clear';
      const queued=await admin.post('/api/admin/banner-topics',topicInput('Dải quảng cáo',{placement:'promo_strip',aspect_ratio:'4:1'}),202);
      const ready=await waitTopic(admin,queued.topic.id);
      assert.equal(ready.images_json[0].crop_applied,true); assert.equal(ready.images_json[0].image_width,1536); assert.equal(ready.images_json[0].image_height,384);
      const payload={request_id:randomUUID(),image_index:0,reviewed:true,settings:{title:'Món mới theo link',placement:'promo_strip',action_type:'custom_link',allow_auto_update:true}};
      const promo=(await admin.post('/api/admin/banner-topics/'+ready.id+'/apply',payload,201)).banner;
      assert.ok((await guest.get('/api/banners')).banners.some(row=>row.id===promo.id));
      await admin.put('/api/admin/product-config',{customer_custom_link_enabled:false});
      assert.ok(!(await guest.get('/api/banners')).banners.some(row=>row.id===promo.id));
      await admin.put('/api/admin/product-config',{customer_custom_link_enabled:true});
      const auto=await admin.post('/api/admin/banner-topics',topicInput('Dải tự động',{placement:'promo_strip',aspect_ratio:'4:1',target_banner_id:promo.id,auto_apply:true}),202);
      const held=await waitTopic(admin,auto.topic.id);
      assert.equal(held.status,'ready'); assert.equal(held.last_error_code,'IMAGE_NEEDS_MANUAL_REVIEW');
      assert.equal((await admin.get('/api/admin/banners')).banners.find(row=>row.id===promo.id).version,promo.version);
    });
    await t.test('optimistic edits, atomic reorder and delete do not affect other banners or financial records',async()=>{
      const edits=await Promise.all([
        admin.request('/api/admin/banners/'+banner.id,{method:'PATCH',data:{expected_version:banner.version,label:'Một'},status:[200,409]}),
        admin.request('/api/admin/banners/'+banner.id,{method:'PATCH',data:{expected_version:banner.version,label:'Hai'},status:[200,409]}),
      ]);
      assert.deepEqual(edits.map(row=>row.status).sort(),[200,409]);
      banner=edits.find(row=>row.status===200).body.banner;
      const other=(await admin.get('/api/admin/banners')).banners.find(row=>row.id!==banner.id);
      const before=(await admin.get('/api/admin/banners')).banners;
      await admin.post('/api/admin/banners/reorder',{items:[{id:banner.id,expected_version:banner.version,sort_order:40},
        {id:other.id,expected_version:other.version+10,sort_order:50}]},409);
      assert.deepEqual((await admin.get('/api/admin/banners')).banners,before);
      const reordered=await admin.post('/api/admin/banners/reorder',{items:[{id:banner.id,expected_version:banner.version,sort_order:40},
        {id:other.id,expected_version:other.version,sort_order:50}]});
      banner=reordered.banners.find(row=>row.id===banner.id);
      await admin.request('/api/admin/banners/'+banner.id,{method:'DELETE',data:{expected_version:banner.version-1},status:409});
      await admin.request('/api/admin/banners/'+banner.id,{method:'DELETE',data:{expected_version:banner.version}});
      assert.ok(!(await guest.get('/api/banners')).banners.some(row=>row.id===banner.id));
      assert.equal(await ledger(),beforeLedger);
    });
  });
}

test('raster validation rejects broken, tiny, wrong-ratio and vector files; imports reject SSRF addresses',async()=>{
  const good=await sharp({create:{width:900,height:600,channels:3,background:'#dbc7b4'}}).png().toBuffer();
  const stored=await storeBannerImage(good,'hero');
  assert.equal(stored.image_width,1536); assert.equal(stored.image_height,1024);
  await verifyStoredBannerImage(stored.image_url,'hero');
  for (const image of [Buffer.from('not an image'),good.subarray(0,80),Buffer.from('<svg><script>alert(1)</script></svg>')]) await assert.rejects(storeBannerImage(image,'hero'),{status:400});
  const square=await sharp({create:{width:900,height:900,channels:3,background:'white'}}).png().toBuffer();
  await assert.rejects(storeBannerImage(square,'hero'),{status:400});
  assert.equal((await storeBannerImage(square,'promo_strip',{allowCrop:true})).crop_applied,true);
  for (const address of ['127.0.0.1','10.1.2.3','169.254.169.254','::1','::ffff:127.0.0.1','fc00::1','2001:db8::1']) assert.equal(publicImageAddress(address),false,address);
  assert.equal(publicImageAddress('8.8.8.8'),true);
  for (const url of ['javascript:alert(1)','http://img.alicdn.com/a.png','https://evil.example/a.png','https://img.alicdn.com:444/a.png']) assert.throws(()=>remoteBannerURL(url),{status:400});
  validateUpdateMigration(await readFile(new URL('../../database/migrations/20261217_001_banners.sql',import.meta.url),'utf8'));
});

test('job leases reject late results and cannot acquire a third attempt',async()=>{
  const session={userId:adminId,cookieSessionId:randomUUID()};
  const {topic}=await createBannerTopic(session,topicInput('Kiểm tra lease'));
  const first=await claimBannerTopic(); assert.equal(first.id,topic.id);
  await withCommerce(async db=>{
    await db.lockBanners(); const row=await db.getBannerTopic(topic.id);
    await db.saveBannerTopic({...row,lease_expires_at:new Date(Date.now()-1000).toISOString()});
  });
  const second=await claimBannerTopic(); assert.equal(second.attempt_count,2); assert.notEqual(second.lease_token,first.lease_token);
  await finishBannerTopic(first,{images:[],fallback_used:true});
  assert.equal((await getBannerTopic(session,topic.id)).topic.status,'processing');
  await finishBannerTopic(second,null,new Error('fixture failed'));
  const result=(await getBannerTopic(session,topic.id)).topic;
  assert.equal(result.status,'failed'); assert.equal(result.last_error_code,'BANNER_MAX_ATTEMPTS_EXCEEDED');
  await assert.rejects(retryBannerTopic(session,topic.id),{status:409});
  assert.equal(await claimBannerTopic(),null);
});

test('queue capacity remains bounded under simultaneous create requests', {timeout:30000},async t=>{
  const ai=await gateway(t); ai.state.hold=Promise.withResolvers(); ai.state.started=Promise.withResolvers();
  const media=await mkdtemp(join(tmpdir(),'mooz-banner-limit-'));
  const app=await startApp(t,'',{env:{BANNER_MEDIA_DIR:media,AI_IMAGE_API_URL:ai.base+'/images',AI_IMAGE_API_KEY:'image-fixture'}});
  t.after(()=>rm(media,{recursive:true,force:true}));
  const admin=browser(app.base);
  await admin.post('/api/session/link',linkProof((await admin.get('/api/session')).link_challenge,undefined,adminId));
  await admin.post('/api/admin/banner-topics',topicInput('Giữ tác vụ đầu'),202); await ai.state.started.promise;
  for (let i=0;i<8;i+=1) await admin.post('/api/admin/banner-topics',topicInput('Tác vụ '+i),202);
  const responses=await Promise.all([0,1,2].map(i=>admin.request('/api/admin/banner-topics',{method:'POST',status:[202,429],data:topicInput('Đồng thời '+i)})));
  assert.deepEqual(responses.map(row=>row.status).sort(),[202,429,429]);
  assert.equal((await admin.get('/api/admin/banner-topics')).topics.filter(row=>['queued','processing','retry_queued'].includes(row.status)).length,10);
});
