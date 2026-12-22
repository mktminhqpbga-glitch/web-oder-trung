import { createHash, randomUUID } from 'node:crypto';
import { withCommerce } from './commerceStore.js';
import { requireAdmin } from './paymentConfigService.js';
import { HttpError } from './httpError.js';
import { requireUuid } from './orderService.js';
import { pagination } from './pagination.js';
import { bannerSlots, importBannerImage, verifyStoredBannerImage } from './bannerMedia.js';
import { config } from '../config/env.js';

const editable=['title','label','description','cta_text','placement','sort_order','status','action_type','action_value',
  'starts_at','ends_at','allow_auto_update','image_url','image_fit','image_focus','theme'];
const internalTargets=new Set(['#shop','#links','#guide','#cart','#orders','#chat','#info',
  '#info?topic=ordering','#info?topic=payment','#info?topic=warranty','#info?topic=contact']);
const stamp=(value)=>new Date(value).toISOString();
const sameVersion=(row,version)=>{
  if (!Number.isInteger(version)||version<1) throw new HttpError(400,'Cần expected_version của banner.');
  if (row.version!==version) throw new HttpError(409,'Banner đã được thay đổi. Hãy tải lại trước khi lưu.');
};
function object(input,allowed) {
  if (!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!allowed.includes(key))) throw new HttpError(400,'Cài đặt banner/chủ đề không đúng định dạng hoặc có trường không hợp lệ.');
}
function text(value,label,max,required=false) {
  if (typeof value!=='string'||value.trim().length>max||(required&&!value.trim())||/[<>\x00-\x1f\x7f\p{Script=Han}]/u.test(value)) throw new HttpError(400,label+' không hợp lệ, tối đa '+max+' ký tự và không dùng mã HTML/chữ Hán.');
  return value.trim();
}
const signature=(value)=>createHash('sha256').update(JSON.stringify(value,Object.keys(value).sort())).digest('hex');
function date(value) {
  if (value==null||value==='') return null;
  if (value instanceof Date) return stamp(value);
  if (typeof value!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value))) throw new HttpError(400,'Thời gian banner phải là ISO có múi giờ.');
  return stamp(value);
}
function normalized(input,current) {
  const row={...current,...Object.fromEntries(editable.filter(key=>Object.hasOwn(input,key)).map(key=>[key,input[key]]))};
  row.title=text(row.title,'Tiêu đề',60,true); row.label=text(row.label,'Nhãn',40);
  row.description=text(row.description,'Mô tả',160); row.cta_text=text(row.cta_text,'Nút bấm',32,true);
  if (typeof row.placement!=='string'||!Object.hasOwn(bannerSlots,row.placement)||!['draft','active','inactive'].includes(row.status)||
      !['catalog','category','custom_link','guide','internal'].includes(row.action_type)||
      !['cover','contain'].includes(row.image_fit)||!['center','left','right','top','bottom'].includes(row.image_focus)||
      !['cream','wine','dark'].includes(row.theme)||typeof row.allow_auto_update!=='boolean'||
      !Number.isInteger(row.sort_order)||row.sort_order<0||row.sort_order>9999) throw new HttpError(400,'Vị trí, trạng thái, thứ tự hoặc khung ảnh không hợp lệ.');
  if (typeof row.action_value!=='string'||row.action_value.length>160) throw new HttpError(400,'Liên kết banner không hợp lệ.');
  if (row.action_type==='internal') {
    row.action_value=row.action_value.replace(/^\/(?=#)/,'');
    if (!internalTargets.has(row.action_value)) throw new HttpError(400,'Chỉ dùng các đường dẫn nội bộ an toàn của cửa hàng.');
  } else if (row.action_type!=='category') row.action_value='';
  else if (!/^[a-z][a-z0-9_]{1,39}$/.test(row.action_value)) throw new HttpError(400,'Mã ngành hàng không hợp lệ.');
  row.starts_at=date(row.starts_at); row.ends_at=date(row.ends_at);
  if (row.starts_at&&row.ends_at&&row.ends_at<=row.starts_at) throw new HttpError(400,'Hạn kết thúc phải sau lúc bắt đầu.');
  return row;
}
function blankBanner(now) {
  return {id:randomUUID(),topic_id:null,title:'',label:'',description:'',cta_text:'Khám phá ngay',placement:'hero',sort_order:0,
    status:'draft',action_type:'catalog',action_value:'',starts_at:null,ends_at:null,allow_auto_update:false,image_url:null,
    source_image_url:null,image_width:null,image_height:null,image_text_status:'needs_review',image_fit:'cover',image_focus:'center',
    theme:'cream',reviewed_at:null,version:1,created_at:stamp(now),updated_at:stamp(now)};
}
async function admin(session,work,lock=true) {
  return withCommerce(async db=>{ await requireAdmin(db,session); if (lock) await db.lockBanners(); return work(db); });
}
async function actionAllowed(db,row) {
  if (row.action_type==='category'&&!(await db.getCategory(row.action_value))?.is_active) throw new HttpError(409,'Danh mục banner không còn được bật.');
  if ((row.action_type==='custom_link'||row.action_value==='#links')&&!(await db.getPaymentConfig()).customer_custom_link_enabled) throw new HttpError(409,'Tính năng tự dán link đang tắt.');
}
export function bannerTarget(row) {
  if (row.action_type==='internal'&&!internalTargets.has(row.action_value)) return '#shop';
  if (row.action_type==='category'&&!/^[a-z][a-z0-9_]{1,39}$/.test(row.action_value)) return '#shop';
  return {catalog:'#shop',category:'#shop?category='+encodeURIComponent(row.action_value),custom_link:'#links',guide:'#guide',internal:row.action_value}[row.action_type];
}
export async function customerBanners(query={}) {
  if (query.placement!==undefined&&(typeof query.placement!=='string'||!Object.hasOwn(bannerSlots,query.placement))) throw new HttpError(400,'Vị trí banner không hợp lệ.');
  try {
    return await withCommerce(async db=>{
      const now=await db.bannerNow(), rows=await db.listBanners(), selected=[], counts={hero:0,promo_strip:0};
      for (const row of rows) {
        if (query.placement&&row.placement!==query.placement) continue;
        if (row.status!=='active'||(row.starts_at&&new Date(row.starts_at)>now)||(row.ends_at&&new Date(row.ends_at)<=now)) continue;
        try { await actionAllowed(db,row); } catch { continue; }
        if (!bannerSlots[row.placement]||counts[row.placement]>=(row.placement==='hero'?3:6)) continue;
        counts[row.placement]+=1;
        const {id,title,label,description,cta_text,placement,sort_order,image_url,image_width,image_height,image_fit,image_focus,theme}=row;
        selected.push({id,title,label,description,cta_text,placement,sort_order,image_url,image_width,image_height,image_fit,image_focus,theme,target:bannerTarget(row)});
      }
      return {banners:selected,fallback_used:query.placement?!selected.length:!counts.hero,server_time:now};
    });
  } catch { return {banners:[],fallback_used:true,server_time:new Date()}; }
}
export function adminBanners(session) {
  return admin(session,async db=>({banners:await db.listBanners(),slots:bannerSlots,
    generation_configured:Boolean(config.imageApiUrl&&config.imageApiKey),persistent_media_configured:Boolean(config.bannerMediaDir)}),false);
}
export async function saveBanner(session,id,input) {
  object(input,[...editable,'expected_version','reviewed']);
  if (Object.hasOwn(input,'reviewed')&&typeof input.reviewed!=='boolean') throw new HttpError(400,'reviewed phải là boolean.');
  const prepared=await admin(session,async db=>{
    const old=id?await db.getBanner(requireUuid(id,'banner_id')):null;
    if (id&&!old) throw new HttpError(404,'Không tìm thấy banner.');
    if (old) sameVersion(old,input.expected_version);
    const row=normalized(input,old||blankBanner(await db.bannerNow()));
    return {old,row};
  },false);
  const {old,row}=prepared;
  if (row.image_url&&(row.image_url!==old?.image_url||row.placement!==old?.placement)) {
    const image=await importBannerImage(row.image_url,row.placement);
    Object.assign(row,{image_url:image.image_url,image_width:image.image_width,image_height:image.image_height,
      image_text_status:image.image_text_status,source_image_url:image.source_image_url,reviewed_at:null});
  } else if (!row.image_url) Object.assign(row,{image_url:null,image_width:null,image_height:null,source_image_url:null,reviewed_at:null});
  if (input.reviewed) row.reviewed_at=stamp(new Date());
  if (row.status==='active') {
    if (!row.image_url||!row.reviewed_at) throw new HttpError(400,'Cần ảnh hợp lệ và xác nhận đã duyệt ảnh/chữ trước khi bật banner.');
    await verifyStoredBannerImage(row.image_url,row.placement);
  }
  return admin(session,async db=>{
    if (old) { const current=await db.getBanner(old.id); if (!current) throw new HttpError(404,'Banner đã bị xóa.'); sameVersion(current,input.expected_version); }
    else if ((await db.listBanners()).length>=100) throw new HttpError(409,'Tối đa 100 banner. Hãy xóa banner không dùng.');
    if (row.status==='active') await actionAllowed(db,row);
    row.version=old?old.version+1:1; row.updated_at=stamp(await db.bannerNow());
    return {banner:await db.saveBanner(row,!old)};
  });
}
export function deleteBanner(session,id,input) {
  object(input,['expected_version']);
  return admin(session,async db=>{
    const row=await db.getBanner(requireUuid(id,'banner_id'));
    if (!row) throw new HttpError(404,'Không tìm thấy banner.');
    sameVersion(row,input.expected_version);
    return db.deleteBanner(id);
  });
}
export function reorderBanners(session,input) {
  object(input,['items']);
  if (!Array.isArray(input.items)||!input.items.length||input.items.length>100||
      input.items.some(row=>!row||typeof row!=='object'||Array.isArray(row))||
      new Set(input.items.map(row=>row.id)).size!==input.items.length) throw new HttpError(400,'Danh sách sắp xếp cần 1–100 banner khác nhau.');
  return admin(session,async db=>{
    const rows=[];
    for (const item of input.items) {
      object(item,['id','expected_version','sort_order']);
      const row=await db.getBanner(requireUuid(item.id,'banner_id'));
      if (!row) throw new HttpError(404,'Không tìm thấy banner.');
      sameVersion(row,item.expected_version);
      if (!Number.isInteger(item.sort_order)||item.sort_order<0||item.sort_order>9999) throw new HttpError(400,'Thứ tự không hợp lệ.');
      rows.push(await db.saveBanner({...row,sort_order:item.sort_order,version:row.version+1,updated_at:stamp(await db.bannerNow())}));
    }
    return {banners:rows};
  });
}

export function createBannerTopic(session,input) {
  object(input,['request_id','name','style','placement','aspect_ratio','image_count','target_banner_id','auto_apply']);
  const name=text(input.name,'Tên chủ đề',80,true),style=text(input.style??'','Phong cách',240),placement=input.placement??'hero';
    if (typeof placement!=='string'||!Object.hasOwn(bannerSlots,placement)||input.aspect_ratio!==bannerSlots[placement].ratio||!Number.isInteger(input.image_count)||input.image_count<1||input.image_count>4||
      (input.auto_apply!==undefined&&typeof input.auto_apply!=='boolean')) throw new HttpError(400,'Chọn đúng tỷ lệ khung, số ảnh 1–4 và công tắc tự cập nhật.');
  const request_id=input.request_id?requireUuid(input.request_id,'request_id'):randomUUID();
  const targetId=input.target_banner_id?requireUuid(input.target_banner_id,'target_banner_id'):null;
  return admin(session,async db=>{
    const existing=await db.topicByRequest(request_id);
    if (existing) {
      if (existing.name!==name||existing.style!==style||existing.placement!==placement||existing.image_count!==input.image_count||existing.target_banner_id!==targetId||existing.auto_apply!==Boolean(input.auto_apply)) throw new HttpError(409,'Mã tạo chủ đề đã được dùng cho dữ liệu khác.');
      return {topic:existing,replayed:true};
    }
    const now=await db.bannerNow(), counts=await db.bannerQueueCounts(now);
    if (counts.pending>=10||counts.daily>=20) throw new HttpError(429,'Tối đa 10 tác vụ đang chờ và 20 chủ đề trong 24 giờ.');
    const target=targetId?await db.getBanner(targetId):null;
    if (targetId&&!target) throw new HttpError(404,'Banner đích không tồn tại.');
    if (input.auto_apply&&(!target||!target.allow_auto_update||target.placement!==placement||target.status!=='active')) throw new HttpError(409,'Chỉ tự đổi ảnh cho banner đang bật và đã cho phép tự cập nhật, đúng vị trí.');
    const topic={id:randomUUID(),request_id,name,style,placement,aspect_ratio:input.aspect_ratio,image_count:input.image_count,status:'queued',
      attempt_count:0,max_attempts:2,target_banner_id:targetId,target_banner_version:target?.version??null,auto_apply:Boolean(input.auto_apply),
      images_json:[],applications_json:[],fallback_used:false,last_error:null,last_error_code:null,lease_token:null,lease_expires_at:null,
      next_attempt_at:stamp(now),created_by:session.userId,created_at:stamp(now),updated_at:stamp(now)};
    return {topic:await db.saveBannerTopic(topic,true),replayed:false};
  });
}
export function listBannerTopics(session,query) {
  const offset=pagination(query.offset,'offset',0);
  return admin(session,async db=>{
    const rows=await db.listBannerTopics(offset);
    return {topics:rows.slice(0,50),has_more:rows.length>50};
  },false);
}
export function getBannerTopic(session,id) {
  return admin(session,async db=>{
    const topic=await db.getBannerTopic(requireUuid(id,'topic_id'));
    if (!topic) throw new HttpError(404,'Không tìm thấy chủ đề banner.'); return {topic};
  },false);
}
export function retryBannerTopic(session,id) {
  return admin(session,async db=>{
    const row=await db.getBannerTopic(requireUuid(id,'topic_id'));
    if (!row) throw new HttpError(404,'Không tìm thấy chủ đề banner.');
    if (row.attempt_count>=row.max_attempts) throw new HttpError(409,'BANNER_MAX_ATTEMPTS_EXCEEDED: Chủ đề đã hết 2 lần thử.');
    if (!['failed','retry_queued'].includes(row.status)) throw new HttpError(409,'Tác vụ chưa ở trạng thái có thể thử lại.');
    return {topic:await db.saveBannerTopic({...row,status:'queued',next_attempt_at:stamp(await db.bannerNow()),updated_at:stamp(await db.bannerNow())})};
  });
}

export async function applyBannerTopic(session,id,input) {
  object(input,['request_id','image_index','banner_id','expected_version','settings','reviewed']);
  const requestId=requireUuid(input.request_id,'request_id');
  if (!Number.isInteger(input.image_index)||input.image_index<0||input.image_index>3||input.reviewed!==true) throw new HttpError(400,'Chọn ảnh và xác nhận đã duyệt ảnh/chữ trước khi áp dụng.');
  object(input.settings??{},editable.filter(key=>key!=='image_url'));
  const {topic}=await getBannerTopic(session,id), image=topic.images_json[input.image_index];
  if (!['ready','applied'].includes(topic.status)||!image?.image_url) throw new HttpError(409,'Bộ ảnh chưa sẵn sàng để áp dụng.');
  await verifyStoredBannerImage(image.image_url,topic.placement);
  const digest=signature({image_index:input.image_index,banner_id:input.banner_id??null,expected_version:input.expected_version??null,
    settings:JSON.stringify(Object.entries(input.settings??{}).sort()),reviewed:true});
  return admin(session,async db=>{
    const current=await db.getBannerTopic(id);
    const previous=current.applications_json.find(row=>row.request_id===requestId);
    if (previous) {
      if (previous.digest!==digest) throw new HttpError(409,'Mã áp dụng đã được dùng cho dữ liệu khác.');
      const banner=await db.getBanner(previous.banner_id);
      if (!banner) throw new HttpError(404,'Banner của lần áp dụng trước đã bị xóa.'); return {banner,topic:current,replayed:true};
    }
    if (current.applications_json.length>=100) throw new HttpError(409,'Chủ đề đã đạt giới hạn 100 lần áp dụng.');
    const old=input.banner_id?await db.getBanner(requireUuid(input.banner_id,'banner_id')):null;
    if (input.banner_id&&!old) throw new HttpError(404,'Không tìm thấy banner đích.');
    if (old) sameVersion(old,input.expected_version);
    else if ((await db.listBanners()).length>=100) throw new HttpError(409,'Tối đa 100 banner.');
    const now=await db.bannerNow();
    const row=normalized(input.settings??{},old||{...blankBanner(now),title:topic.name.slice(0,60),placement:topic.placement,status:'active'});
    if (row.placement!==topic.placement) throw new HttpError(400,'Ảnh phải được dùng đúng khung của chủ đề.');
    if (row.status==='active') await actionAllowed(db,row);
    Object.assign(row,{topic_id:topic.id,image_url:image.image_url,image_width:image.image_width,image_height:image.image_height,
      image_text_status:image.image_text_status,source_image_url:image.source_image_url??null,reviewed_at:stamp(now),
      version:old?old.version+1:1,updated_at:stamp(now)});
    const banner=await db.saveBanner(row,!old);
    const updated=await db.saveBannerTopic({...current,status:'applied',updated_at:stamp(now),applications_json:[...current.applications_json,
      {request_id:requestId,digest,banner_id:banner.id,image_index:input.image_index,applied_at:stamp(now)}].slice(-100)});
    return {banner,topic:updated,replayed:false};
  });
}

export function claimBannerTopic() {
  return withCommerce(async db=>{
    await db.lockBanners(); const now=await db.bannerNow(), row=await db.claimableBannerTopic(now);
    if (!row) return null;
    if (row.attempt_count>=row.max_attempts) {
      await db.saveBannerTopic({...row,status:'failed',lease_token:null,lease_expires_at:null,updated_at:stamp(now),
        last_error:'Tác vụ đã hết 2 lần thử.',last_error_code:'BANNER_MAX_ATTEMPTS_EXCEEDED'}); return null;
    }
    return db.saveBannerTopic({...row,status:'processing',attempt_count:row.attempt_count+1,lease_token:randomUUID(),
      lease_expires_at:stamp(now.getTime()+300000),updated_at:stamp(now)});
  });
}
export function finishBannerTopic(job,result,error) {
  return withCommerce(async db=>{
    await db.lockBanners(); const row=await db.getBannerTopic(job.id),now=await db.bannerNow();
    if (!row||row.status!=='processing'||row.lease_token!==job.lease_token) return;
    if (error) {
      const exhausted=row.attempt_count>=row.max_attempts;
      return db.saveBannerTopic({...row,status:exhausted?'failed':'retry_queued',lease_token:null,lease_expires_at:null,
        next_attempt_at:stamp(now.getTime()+30000),updated_at:stamp(now),last_error:error.message,
        last_error_code:exhausted?'BANNER_MAX_ATTEMPTS_EXCEEDED':'BANNER_GENERATION_FAILED'});
    }
    let autoApplied=false,reason=null;
    if (row.auto_apply) {
      const target=await db.getBanner(row.target_banner_id),image=result.images.find(image=>image.image_text_status==='clear'&&!image.crop_applied);
      if (!target||target.version!==row.target_banner_version||!target.allow_auto_update||target.status!=='active'||target.placement!==row.placement) reason='BANNER_CHANGED_OR_AUTO_DISABLED';
      else if (result.fallback_used||!image) reason='IMAGE_NEEDS_MANUAL_REVIEW';
      else {
        try { await actionAllowed(db,target); } catch { reason='ACTION_DISABLED'; }
        if (!reason) {
          await db.saveBanner({...target,topic_id:row.id,image_url:image.image_url,image_width:image.image_width,image_height:image.image_height,
            source_image_url:image.source_image_url??null,image_text_status:'clear',reviewed_at:stamp(now),version:target.version+1,updated_at:stamp(now)});
          autoApplied=true;
        }
      }
    }
    const explanations={BANNER_CHANGED_OR_AUTO_DISABLED:'Banner đã được sửa/ẩn/xóa hoặc tắt tự cập nhật; bộ ảnh được giữ chờ duyệt.',
      IMAGE_NEEDS_MANUAL_REVIEW:'Ảnh dự phòng, có chữ/chưa quét được hoặc đã cắt khung; cần Admin duyệt thủ công.',
      ACTION_DISABLED:'Danh mục hoặc chức năng đích đang tắt; chưa tự thay ảnh.'};
    return db.saveBannerTopic({...row,status:autoApplied?'applied':'ready',images_json:result.images,fallback_used:result.fallback_used,
      last_error:explanations[reason]??null,last_error_code:reason,lease_token:null,lease_expires_at:null,updated_at:stamp(now)});
  });
}
